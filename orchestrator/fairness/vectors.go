package fairness

import (
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
)

// Vector is one shared test vector. The same file is checked by the Gno
// package tests, the Go tests and (later) the web verifier.
type Vector struct {
	Seed       string `json:"seed"`   // hex, 32 bytes
	Commit     string `json:"commit"` // hex sha256(seed)
	RoundID    uint64 `json:"roundId"`
	Player     string `json:"player"`
	ClientSeed string `json:"clientSeed"`
	Hash       string `json:"hash"`     // hex DeriveHash
	Roulette   uint64 `json:"roulette"` // Derive(..., 37)
	Card       uint64 `json:"card"`     // Derive(..., 52)
}

// GenerateVectors builds deterministic vectors covering edge cases: empty
// and long client seeds, non-ASCII text, round 0 and the max round ID.
func GenerateVectors() ([]Vector, error) {
	players := []string{
		"g10vml6stzfd36aggmqwaz7w5sy3j998f8kmtdje",
		"g1alz3lklv9fl9d5334jnsjzpcv0hetsdkyv3dct",
		"g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5",
	}
	clientSeeds := []string{"", "hola", "7f3a9c01e2b4d5f6", "caña ñandú 🎲", "a,b:c|d\"e"}
	rounds := []uint64{0, 1, 42, 1 << 32, ^uint64(0)}

	var out []Vector
	for i := 0; i < 20; i++ {
		// Deterministic pseudo-random seed per vector.
		seedArr := sha256.Sum256(binary.BigEndian.AppendUint64([]byte("tavern-vector"), uint64(i)))
		seed := seedArr[:]
		v := Vector{
			Seed:       hex.EncodeToString(seed),
			RoundID:    rounds[i%len(rounds)],
			Player:     players[i%len(players)],
			ClientSeed: clientSeeds[i%len(clientSeeds)],
		}
		c := Commit(seed)
		v.Commit = hex.EncodeToString(c[:])
		h, err := DeriveHash(seed, v.RoundID, v.Player, v.ClientSeed)
		if err != nil {
			return nil, fmt.Errorf("vector %d: %w", i, err)
		}
		v.Hash = hex.EncodeToString(h[:])
		if v.Roulette, err = Derive(seed, v.RoundID, v.Player, v.ClientSeed, 37); err != nil {
			return nil, err
		}
		if v.Card, err = Derive(seed, v.RoundID, v.Player, v.ClientSeed, 52); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, nil
}
