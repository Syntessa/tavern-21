// Command croupier runs the Tavern Royale house orchestrator.
//
//	croupier init-secret                 # once: create the master secret (back it up!)
//	croupier run [flags]                 # keep the table turning
//
// Secrets never go in flags: the key password comes from
// TAVERN_HOUSE_PASSWORD (or a terminal prompt) and the master secret from a
// 0600 file. Alerts are written to the log, tagged ALERT.
package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"log/slog"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"golang.org/x/term"

	"tavern21/orchestrator/internal/croupier"
)

const defaultPkgPath = "gno.land/r/g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje/tavern/v1"

func main() {
	if len(os.Args) < 2 {
		usage()
	}
	var err error
	switch os.Args[1] {
	case "init-secret":
		err = initSecret(os.Args[2:])
	case "run":
		err = run(os.Args[2:])
	default:
		usage()
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}

func usage() {
	fmt.Fprintln(os.Stderr, "usage: croupier init-secret [-secret-file path] | croupier run [flags]")
	os.Exit(2)
}

func defaultSecretFile() string {
	home, _ := os.UserHomeDir()
	return filepath.Join(home, ".config", "tavern", "master.secret")
}

func initSecret(args []string) error {
	fsFlags := flag.NewFlagSet("init-secret", flag.ExitOnError)
	path := fsFlags.String("secret-file", defaultSecretFile(), "where to write the master secret")
	fsFlags.Parse(args)

	if _, err := os.Stat(*path); err == nil {
		return fmt.Errorf("%s already exists: refusing to overwrite (it opens every committed round)", *path)
	}
	secret := make([]byte, 32)
	if _, err := rand.Read(secret); err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(*path), 0o700); err != nil {
		return err
	}
	if err := os.WriteFile(*path, []byte(hex.EncodeToString(secret)+"\n"), 0o600); err != nil {
		return err
	}
	fmt.Printf("master secret written to %s (mode 0600).\nBack it up somewhere safe and offline: without it the croupier cannot reveal committed rounds.\n", *path)
	return nil
}

func readSecret(path string) ([]byte, error) {
	info, err := os.Stat(path)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, fmt.Errorf("%s not found: run `croupier init-secret` first", path)
	}
	if err != nil {
		return nil, err
	}
	if info.Mode().Perm()&0o077 != 0 {
		return nil, fmt.Errorf("%s is readable by others (mode %v): chmod 600 it", path, info.Mode().Perm())
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	secret, err := hex.DecodeString(strings.TrimSpace(string(raw)))
	if err != nil || len(secret) < 32 {
		return nil, fmt.Errorf("%s must contain at least 32 bytes in hex", path)
	}
	return secret, nil
}

func run(args []string) error {
	home, _ := os.UserHomeDir()
	fsFlags := flag.NewFlagSet("run", flag.ExitOnError)
	var (
		network    = fsFlags.String("network", "onyx", "onyx | local")
		remote     = fsFlags.String("remote", "", "RPC URL (overrides -network)")
		chainID    = fsFlags.String("chain-id", "", "chain ID (overrides -network)")
		pkgPath    = fsFlags.String("pkg", defaultPkgPath, "realm package path")
		keyName    = fsFlags.String("key", "tavern-21-house", "gnokey key name of the house")
		keyHome    = fsFlags.String("home", filepath.Join(home, ".config", "gno"), "gnokey home directory")
		secretFile = fsFlags.String("secret-file", defaultSecretFile(), "master secret file")
		poll       = fsFlags.Duration("poll", 2*time.Second, "state polling interval")
		maxDeposit = fsFlags.String("max-deposit", "10000000ugnot", "storage deposit cap per transaction")
		once       = fsFlags.Bool("once", false, "run a single tick and exit")
	)
	fsFlags.Parse(args)

	log := slog.New(slog.NewTextHandler(os.Stdout, nil))

	r, c, err := networkConfig(*network)
	if err != nil {
		return err
	}
	if *remote != "" {
		r = *remote
	}
	if *chainID != "" {
		c = *chainID
	}

	secret, err := readSecret(*secretFile)
	if err != nil {
		return err
	}
	password, err := housePassword()
	if err != nil {
		return err
	}
	chain, err := croupier.NewGnoChain(croupier.GnoChainConfig{
		Remote: r, ChainID: c, PkgPath: *pkgPath,
		KeyHome: *keyHome, KeyName: *keyName, Password: password,
		MaxDeposit: *maxDeposit,
	})
	if err != nil {
		return err
	}
	log.Info("connected", "remote", r, "chain", c, "pkg", *pkgPath, "house", chain.HouseAddress())

	alerter := croupier.LogAlerter{Log: log}

	cfg := croupier.DefaultConfig()
	cfg.Realm = *pkgPath
	cfg.PollInterval = *poll
	cr, err := croupier.New(cfg, chain, secret, alerter, log)
	if err != nil {
		return err
	}
	if *once {
		return cr.Tick()
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	alerter.Alert("start", "croupier started on "+c)
	return cr.Run(ctx)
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
