// Command pingtick is the minimal end-to-end check for the orchestrator:
// it reads the tavern_ping state over RPC, signs a HouseTick call with the
// house key from the local gnokey keybase, and reads the state again.
//
//	TAVERN_HOUSE_PASSWORD=... go run ./cmd/pingtick            # Onyx
//	go run ./cmd/pingtick -network local                        # gnodev
//	go run ./cmd/pingtick -read-only                            # no tx
package main

import (
	"bufio"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/gnolang/gno/gno.land/pkg/gnoclient"
	"github.com/gnolang/gno/gno.land/pkg/sdk/vm"
	rpcclient "github.com/gnolang/gno/tm2/pkg/bft/rpc/client"
	"github.com/gnolang/gno/tm2/pkg/crypto/keys"
	"golang.org/x/term"
)

const defaultPkgPath = "gno.land/r/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/tavern_ping"

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}

func run() error {
	home, _ := os.UserHomeDir()
	var (
		network  = flag.String("network", "onyx", "onyx | local")
		pkgPath  = flag.String("pkg", defaultPkgPath, "realm package path")
		keyName  = flag.String("key", "tavern-21-house", "gnokey key name of the house")
		keyHome  = flag.String("home", filepath.Join(home, ".config", "gno"), "gnokey home directory")
		readOnly = flag.Bool("read-only", false, "only read the state, send no transaction")
	)
	flag.Parse()

	remote, chainID, err := networkConfig(*network)
	if err != nil {
		return err
	}

	rpc, err := rpcclient.NewHTTPClient(remote)
	if err != nil {
		return fmt.Errorf("rpc client: %w", err)
	}
	client := gnoclient.Client{RPCClient: rpc}

	before, err := readState(&client, *pkgPath)
	if err != nil {
		return err
	}
	fmt.Println("before:", before)
	if *readOnly {
		return nil
	}

	kb, err := keys.NewKeyBaseFromDir(*keyHome)
	if err != nil {
		return fmt.Errorf("open keybase: %w", err)
	}
	info, err := kb.GetByNameOrAddress(*keyName)
	if err != nil {
		return fmt.Errorf("key %q: %w", *keyName, err)
	}
	password, err := housePassword()
	if err != nil {
		return err
	}
	client.Signer = gnoclient.SignerFromKeybase{
		Keybase:  kb,
		Account:  *keyName,
		Password: password,
		ChainID:  chainID,
	}

	// Gas price on Onyx is 1ugnot per 1000 gas: 5M gas => 5000ugnot.
	res, err := client.Call(gnoclient.BaseTxCfg{
		GasFee:    "5000ugnot",
		GasWanted: 5_000_000,
	}, vm.MsgCall{
		Caller:  info.GetAddress(),
		PkgPath: *pkgPath,
		Func:    "HouseTick",
	})
	if err != nil {
		return fmt.Errorf("HouseTick: %w", err)
	}
	fmt.Printf("HouseTick ok: height=%d gasUsed=%d result=%s\n",
		res.Height, res.DeliverTx.GasUsed, strings.TrimSpace(string(res.DeliverTx.Data)))

	after, err := readState(&client, *pkgPath)
	if err != nil {
		return err
	}
	fmt.Println("after: ", after)
	return nil
}

// readState returns the realm's StateJSON(). vm/qeval prints a string
// result as `("<go-quoted>" string)`, so the quotes are removed here.
func readState(client *gnoclient.Client, pkgPath string) (string, error) {
	out, _, err := client.QEval(pkgPath, "StateJSON()")
	if err != nil {
		return "", fmt.Errorf("read state: %w", err)
	}
	quoted, ok := strings.CutPrefix(strings.TrimSpace(out), "(")
	if ok {
		quoted, ok = strings.CutSuffix(quoted, " string)")
	}
	if !ok {
		return "", fmt.Errorf("unexpected qeval output: %s", out)
	}
	return strconv.Unquote(quoted)
}

func networkConfig(name string) (remote, chainID string, err error) {
	switch name {
	case "onyx":
		return "https://rpc.onyx.testnets.gno.land:443", "onyx-1", nil
	case "local":
		return "127.0.0.1:26657", "dev", nil
	}
	return "", "", fmt.Errorf("unknown network %q (onyx|local)", name)
}

// housePassword reads the key password from TAVERN_HOUSE_PASSWORD, or asks
// for it on the terminal without echo.
func housePassword() (string, error) {
	if p, ok := os.LookupEnv("TAVERN_HOUSE_PASSWORD"); ok {
		return p, nil
	}
	fmt.Fprint(os.Stderr, "house key password: ")
	if term.IsTerminal(int(os.Stdin.Fd())) {
		b, err := term.ReadPassword(int(os.Stdin.Fd()))
		fmt.Fprintln(os.Stderr)
		return string(b), err
	}
	line, err := bufio.NewReader(os.Stdin).ReadString('\n')
	return strings.TrimRight(line, "\r\n"), err
}
