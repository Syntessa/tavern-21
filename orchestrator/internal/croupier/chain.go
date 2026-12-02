package croupier

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"

	"github.com/gnolang/gno/gno.land/pkg/gnoclient"
	"github.com/gnolang/gno/gno.land/pkg/sdk/vm"
	rpcclient "github.com/gnolang/gno/tm2/pkg/bft/rpc/client"
	"github.com/gnolang/gno/tm2/pkg/crypto"
	"github.com/gnolang/gno/tm2/pkg/crypto/keys"
	"github.com/gnolang/gno/tm2/pkg/std"
)

// Chain is what the croupier needs from the blockchain. GnoChain is the
// real implementation; tests use a fake.
type Chain interface {
	State() (State, error)
	Call(fn string, args ...string) (TxResult, error)
	HouseBalance() (int64, error) // ugnot
}

type TxResult struct {
	Height  int64
	GasUsed int64
	Fee     int64 // ugnot paid as gas fee
}

// GnoChain talks to a Gno node with gnoclient and signs as the house.
type GnoChain struct {
	client     gnoclient.Client
	house      crypto.Address
	pkgPath    string
	maxDeposit std.Coins
}

type GnoChainConfig struct {
	Remote     string // RPC URL
	ChainID    string
	PkgPath    string // realm path
	KeyHome    string // gnokey home directory
	KeyName    string
	Password   string
	MaxDeposit string // storage deposit cap per tx, e.g. "10000000ugnot"
}

func NewGnoChain(cfg GnoChainConfig) (*GnoChain, error) {
	rpc, err := rpcclient.NewHTTPClient(cfg.Remote)
	if err != nil {
		return nil, fmt.Errorf("rpc client: %w", err)
	}
	kb, err := keys.NewKeyBaseFromDir(cfg.KeyHome)
	if err != nil {
		return nil, fmt.Errorf("open keybase: %w", err)
	}
	info, err := kb.GetByNameOrAddress(cfg.KeyName)
	if err != nil {
		return nil, fmt.Errorf("key %q: %w", cfg.KeyName, err)
	}
	signer := gnoclient.SignerFromKeybase{Keybase: kb, Account: cfg.KeyName, Password: cfg.Password, ChainID: cfg.ChainID}
	if err := signer.Validate(); err != nil {
		return nil, fmt.Errorf("signer (wrong password?): %w", err)
	}
	dep, err := std.ParseCoins(cfg.MaxDeposit)
	if err != nil {
		return nil, fmt.Errorf("max deposit: %w", err)
	}
	return &GnoChain{
		client:     gnoclient.Client{Signer: signer, RPCClient: rpc},
		house:      info.GetAddress(),
		pkgPath:    cfg.PkgPath,
		maxDeposit: dep,
	}, nil
}

func (c *GnoChain) HouseAddress() string { return c.house.String() }

// State reads both tables in one query (CroupierJSON). A realm deployed
// before blackjack only has StateJSON: then the blackjack part is nil.
func (c *GnoChain) State() (State, error) {
	out, _, err := c.client.QEval(c.pkgPath, "CroupierJSON()")
	if err == nil {
		return ParseCroupier(out)
	}
	if !strings.Contains(err.Error(), "CroupierJSON") {
		return State{}, fmt.Errorf("query state: %w", err)
	}
	out, _, err = c.client.QEval(c.pkgPath, "StateJSON()")
	if err != nil {
		return State{}, fmt.Errorf("query state: %w", err)
	}
	return ParseState(out)
}

func (c *GnoChain) HouseBalance() (int64, error) {
	coins, _, err := c.client.QueryBalance(c.house)
	if err != nil {
		return 0, err
	}
	return coins.AmountOf("ugnot"), nil
}

// Call simulates the transaction to measure its gas, then broadcasts it
// with gas wanted = used + 25% and the matching fee at the current price.
// The fee is a flat amount paid in full, so sizing it matters: the house
// sends one transaction per round.
func (c *GnoChain) Call(fn string, args ...string) (TxResult, error) {
	msg := vm.MsgCall{
		Caller:     c.house,
		PkgPath:    c.pkgPath,
		Func:       fn,
		Args:       args,
		MaxDeposit: c.maxDeposit,
	}
	num, seq, err := c.account()
	if err != nil {
		return TxResult{}, err
	}

	// 1. Simulate with a generous limit.
	const simGas = 50_000_000
	probe, err := c.signed(msg, simGas, c.feeFor(simGas, 1, 1000), num, seq)
	if err != nil {
		return TxResult{}, err
	}
	sim, err := c.client.Simulate(probe)
	if err != nil {
		return TxResult{}, fmt.Errorf("simulate %s: %w", fn, err)
	}

	// 2. Broadcast sized to the measured gas.
	price, perGas := c.gasPrice()
	wanted := sim.GasUsed + sim.GasUsed/4 + 100_000
	fee := c.feeFor(wanted, price, perGas)
	tx, err := c.signed(msg, wanted, fee, num, seq)
	if err != nil {
		return TxResult{}, err
	}
	res, err := c.client.BroadcastTxCommit(tx)
	if err != nil {
		return TxResult{}, fmt.Errorf("broadcast %s: %w", fn, err)
	}
	return TxResult{Height: res.Height, GasUsed: res.DeliverTx.GasUsed, Fee: fee}, nil
}

func (c *GnoChain) account() (num, seq uint64, err error) {
	acc, _, err := c.client.QueryAccount(c.house)
	if err != nil {
		return 0, 0, fmt.Errorf("query house account: %w", err)
	}
	return acc.AccountNumber, acc.Sequence, nil
}

func (c *GnoChain) signed(msg vm.MsgCall, gasWanted, fee int64, num, seq uint64) (*std.Tx, error) {
	tx, err := gnoclient.NewCallTx(gnoclient.BaseTxCfg{
		GasFee:         strconv.FormatInt(fee, 10) + "ugnot",
		GasWanted:      gasWanted,
		AccountNumber:  num,
		SequenceNumber: seq,
	}, msg)
	if err != nil {
		return nil, err
	}
	// SignTx queries the account when num or seq is 0 (a fresh account).
	return c.client.SignTx(*tx, num, seq)
}

// feeFor returns ceil(gas / perGas) * price, plus 10% margin, in ugnot.
func (c *GnoChain) feeFor(gas, price, perGas int64) int64 {
	fee := (gas*price + perGas - 1) / perGas
	return fee + fee/10 + 1
}

// gasPrice reads the chain's current minimum gas price ("price" ugnot per
// "gas" units). It falls back to Onyx's default of 1ugnot per 1000 gas.
func (c *GnoChain) gasPrice() (price, perGas int64) {
	res, err := c.client.Query(gnoclient.QueryCfg{Path: "auth/gasprice"})
	if err != nil || res.Response.Error != nil {
		return 1, 1000
	}
	var gp struct {
		Gas   string `json:"gas"`
		Price string `json:"price"`
	}
	if json.Unmarshal(res.Response.Data, &gp) != nil {
		return 1, 1000
	}
	g, err1 := strconv.ParseInt(gp.Gas, 10, 64)
	p, err2 := strconv.ParseInt(strings.TrimSuffix(gp.Price, "ugnot"), 10, 64)
	if err1 != nil || err2 != nil || g <= 0 || p <= 0 {
		return 1, 1000
	}
	return p, g
}
