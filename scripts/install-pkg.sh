#!/usr/bin/env bash
set -euo pipefail
pin=$(tr -d '[:space:]' < platform.lock)
out=${1:?usage: scripts/install-pkg.sh <pkg path>}
if [[ $pin =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  case "$(uname -s)/$(uname -m)" in
    Darwin/arm64) asset=pkg-darwin-arm64 ;;
    Darwin/x86_64) asset=pkg-darwin-amd64 ;;
    Linux/aarch64|Linux/arm64) asset=pkg-linux-arm64 ;;
    Linux/x86_64) asset=pkg-linux-amd64 ;;
    *) echo "Unsupported pkg platform" >&2; exit 1 ;;
  esac
  scratch=$(mktemp -d)
  trap 'rm -rf "$scratch"' EXIT
  (cd "$scratch" && gh release download "$pin" --repo xuciro-commits/platform --pattern "$asset" --pattern SHA256SUMS)
  (cd "$scratch" && grep -F "  $asset" SHA256SUMS | if command -v sha256sum >/dev/null; then sha256sum -c -; else shasum -a 256 -c -; fi)
  install -m 0755 "$scratch/$asset" "$out"
  echo "pkg from platform release $pin"
elif [[ $pin =~ ^[0-9a-f]{40}$ ]]; then
  test -d .platform/capabilities/server || { echo "platform commit $pin is not checked out at .platform" >&2; exit 1; }
  (cd .platform/capabilities/server && go build -trimpath -o "$out" ./cmd/pkg)
  echo "pkg built from platform commit $pin"
else
  echo "platform.lock must hold a platform release such as v0.2.6 or a full 40-character platform commit, not \"$pin\"" >&2
  exit 1
fi
