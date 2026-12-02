#!/usr/bin/env bash
# Deploys a Gno package or realm with gnokey (asks for the key password).
#
#   scripts/deploy.sh realm/tavern_ping            # Onyx testnet
#   NETWORK=local scripts/deploy.sh realm/tavern_ping
#
# The package path is read from the package's gnomod.toml.
set -euo pipefail

PKGDIR="${1:?usage: scripts/deploy.sh <package-dir>}"
KEY="${KEY:-tavern-21-house}"
NETWORK="${NETWORK:-onyx}"

case "$NETWORK" in
  onyx)  REMOTE="https://rpc.onyx.testnets.gno.land:443"; CHAINID="onyx-1" ;;
  local) REMOTE="127.0.0.1:26657";                        CHAINID="dev" ;;
  *) echo "unknown NETWORK: $NETWORK (onyx|local)" >&2; exit 1 ;;
esac

PKGPATH="$(sed -n 's/^module *= *"\(.*\)"/\1/p' "$PKGDIR/gnomod.toml")"
[ -n "$PKGPATH" ] || { echo "no module in $PKGDIR/gnomod.toml" >&2; exit 1; }

# Gas price on Onyx is 1ugnot per 1000 gas: 100M gas => 100000ugnot (0.1 GNOT); tavern used 59M.
# The storage deposit for the package code is locked on top (100ugnot/byte).
echo "Deploying $PKGPATH to $NETWORK ($CHAINID) with key $KEY"
gnokey maketx addpkg \
  -pkgdir "$PKGDIR" \
  -pkgpath "$PKGPATH" \
  -gas-fee 105000ugnot \
  -gas-wanted 105000000 \
  -max-deposit 50000000ugnot \
  -broadcast \
  -chainid "$CHAINID" \
  -remote "$REMOTE" \
  "$KEY"
