package fairness

import (
	"encoding/hex"
	"encoding/json"
	"math"
	"os"
	"reflect"
	"testing"
)

func TestSharedVectorsFile(t *testing.T) {
	raw, err := os.ReadFile("../../testdata/fairness_vectors.json")
	if err != nil {
		t.Fatalf("read vectors (run go run ./cmd/genvectors): %v", err)
	}
	var file []Vector
	if err := json.Unmarshal(raw, &file); err != nil {
		t.Fatal(err)
	}
	want, err := GenerateVectors()
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(file, want) {
		t.Fatal("testdata/fairness_vectors.json is stale: run go run ./cmd/genvectors")
	}
	for i, v := range file {
		seed, _ := hex.DecodeString(v.Seed)
		c, _ := hex.DecodeString(v.Commit)
		var commit [32]byte
		copy(commit[:], c)
		if !VerifyCommit(seed, commit) {
			t.Fatalf("vector %d: commit does not verify", i)
		}
	}
}

func TestVerifyCommitRejects(t *testing.T) {
	seed := make([]byte, SeedSize)
	c := Commit(seed)
	if VerifyCommit(seed[:31], c) || VerifyCommit(append(seed, 0), c) {
		t.Fatal("wrong-length seed accepted")
	}
	seed2 := make([]byte, SeedSize)
	seed2[0] = 1
	if VerifyCommit(seed2, c) {
		t.Fatal("wrong seed accepted")
	}
}

func TestRoundSeed(t *testing.T) {
	master := make([]byte, 32)
	a, _ := RoundSeed(master, 1)
	b, _ := RoundSeed(master, 1)
	c, _ := RoundSeed(master, 2)
	if len(a) != SeedSize || !reflect.DeepEqual(a, b) || reflect.DeepEqual(a, c) {
		t.Fatal("RoundSeed must be deterministic, 32 bytes and differ per round")
	}
	if _, err := RoundSeed(master[:31], 1); err == nil {
		t.Fatal("short master accepted")
	}
}

// TestRouletteUniformity runs 1,000,000 spins and checks the distribution
// with a chi-square test (36 degrees of freedom), plus the expected RTP of
// a straight-up bet (36/37 ≈ 97.3%).
func TestRouletteUniformity(t *testing.T) {
	if testing.Short() {
		t.Skip("long test")
	}
	const spins = 1_000_000
	seed := make([]byte, SeedSize)
	var counts [37]int
	for i := 0; i < spins; i++ {
		n, err := Derive(seed, uint64(i), "g1player", "client", 37)
		if err != nil {
			t.Fatal(err)
		}
		counts[n]++
	}
	expected := float64(spins) / 37
	chi2 := 0.0
	for _, c := range counts {
		d := float64(c) - expected
		chi2 += d * d / expected
	}
	// Critical value for df=36 at p=0.001 is 67.99.
	if chi2 > 67.99 {
		t.Fatalf("chi-square %.2f too high: distribution not uniform (%v)", chi2, counts)
	}
	rtp := float64(counts[17]) * 36 / spins
	if math.Abs(rtp-36.0/37) > 0.02 {
		t.Fatalf("straight-up RTP %.4f, want ≈ %.4f", rtp, 36.0/37)
	}
	t.Logf("chi-square=%.2f (df=36), straight-up RTP on 17=%.4f", chi2, rtp)
}
