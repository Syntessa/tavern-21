// Package fairness is the Go mirror of gno.land/p/<house>/fairness. Both
// must derive exactly the same values; testdata/fairness_vectors.json (at
// the repository root) is checked by the tests of both implementations.
package fairness

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/binary"
	"errors"
	"fmt"
)

const (
	SeedSize     = 32
	MaxPlayerLen = 255
)

// Commit returns sha256(seed).
func Commit(seed []byte) [32]byte { return sha256.Sum256(seed) }

// VerifyCommit reports whether seed is SeedSize bytes and hashes to commit.
func VerifyCommit(seed []byte, commit [32]byte) bool {
	if len(seed) != SeedSize {
		return false
	}
	c := Commit(seed)
	return hmac.Equal(c[:], commit[:])
}

// DeriveHash returns sha256(seed || be64(roundID) || len(player) || player || clientSeed).
func DeriveHash(seed []byte, roundID uint64, player, clientSeed string) ([32]byte, error) {
	if len(seed) != SeedSize {
		return [32]byte{}, errors.New("fairness: seed must be 32 bytes")
	}
	if len(player) > MaxPlayerLen {
		return [32]byte{}, errors.New("fairness: player too long")
	}
	buf := make([]byte, 0, SeedSize+8+1+len(player)+len(clientSeed))
	buf = append(buf, seed...)
	buf = binary.BigEndian.AppendUint64(buf, roundID)
	buf = append(buf, byte(len(player)))
	buf = append(buf, player...)
	buf = append(buf, clientSeed...)
	return sha256.Sum256(buf), nil
}

// Derive returns the outcome in [0, modulus).
func Derive(seed []byte, roundID uint64, player, clientSeed string, modulus uint64) (uint64, error) {
	if modulus == 0 {
		return 0, errors.New("fairness: modulus must be positive")
	}
	h, err := DeriveHash(seed, roundID, player, clientSeed)
	if err != nil {
		return 0, err
	}
	return binary.BigEndian.Uint64(h[:8]) % modulus, nil
}

// RoundSeed derives the house seed of a round from the master secret:
//
//	S_r = HMAC-SHA256(master, "tavern-round" || len(domain) || domain || be64(roundID))
//
// domain identifies one deployment of the realm (its package path and the
// height it was deployed at, see Domain), so the same master secret never
// produces the same seed twice, even if a redeployment restarts round IDs.
// The house only needs to keep the master secret to reveal any round.
func RoundSeed(master []byte, domain string, roundID uint64) ([]byte, error) {
	if len(master) < 32 {
		return nil, fmt.Errorf("fairness: master secret must be at least 32 bytes, got %d", len(master))
	}
	if domain == "" || len(domain) > 255 {
		return nil, errors.New("fairness: domain must be 1..255 bytes")
	}
	mac := hmac.New(sha256.New, master)
	mac.Write([]byte("tavern-round"))
	mac.Write([]byte{byte(len(domain))})
	mac.Write([]byte(domain))
	mac.Write(binary.BigEndian.AppendUint64(nil, roundID))
	return mac.Sum(nil), nil
}

// Domain identifies one deployment of the realm: "<pkgPath>@<epoch>".
func Domain(pkgPath string, epoch int64) string {
	return fmt.Sprintf("%s@%d", pkgPath, epoch)
}

// ChainSeed derives the top link s_N of a blackjack chain:
// HMAC-SHA256(master, "tavern-bj-chain" || len(domain) || domain || be64(chainID)).
func ChainSeed(master []byte, domain string, chainID uint64) ([]byte, error) {
	if len(master) < 32 {
		return nil, fmt.Errorf("fairness: master secret must be at least 32 bytes, got %d", len(master))
	}
	if domain == "" || len(domain) > 255 {
		return nil, errors.New("fairness: domain must be 1..255 bytes")
	}
	mac := hmac.New(sha256.New, master)
	mac.Write([]byte("tavern-bj-chain"))
	mac.Write([]byte{byte(len(domain))})
	mac.Write([]byte(domain))
	mac.Write(binary.BigEndian.AppendUint64(nil, chainID))
	return mac.Sum(nil), nil
}

// BuildChain returns s_0..s_n with s_n = top and s_{k-1} = sha256(s_k).
// s_0 is the anchor the house commits to; s_1, s_2… are revealed in order.
func BuildChain(top []byte, n int) [][]byte {
	out := make([][]byte, n+1)
	out[n] = append([]byte{}, top...)
	for k := n; k > 0; k-- {
		h := sha256.Sum256(out[k])
		out[k-1] = h[:]
	}
	return out
}
