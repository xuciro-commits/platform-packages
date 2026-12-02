#!/usr/bin/env bash
set -euo pipefail
pin=$(tr -d '[:space:]' < platform.lock)
out=${1:?usage: scripts/install-pkg.sh <pkg path>}

verify_sum() {
  local dir=$1 file=$2
  (
    cd "$dir"
    grep -F "  $file" SHA256SUMS | if command -v sha256sum >/dev/null; then sha256sum -c -; else shasum -a 256 -c -; fi
  ) >/dev/null
}

if [[ $pin =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  case "$(uname -s)/$(uname -m)" in
    Darwin/arm64) asset=pkg-darwin-arm64 ;;
    Darwin/x86_64) asset=pkg-darwin-amd64 ;;
    Linux/aarch64|Linux/arm64) asset=pkg-linux-arm64 ;;
    Linux/x86_64) asset=pkg-linux-amd64 ;;
    *) echo "Unsupported pkg platform" >&2; exit 1 ;;
  esac
  cache_root="${PLATFORM_PKG_CACHE_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/platform-packages}/pkg"
  slot="$cache_root/$pin"
  if [[ -f "$slot/$asset" && -f "$slot/SHA256SUMS" ]] && verify_sum "$slot" "$asset" 2>/dev/null; then
    find "$cache_root" -mindepth 1 -maxdepth 1 ! -name "$pin" -exec rm -rf {} + 2>/dev/null || true
    install -m 0755 "$slot/$asset" "$out"
    echo "pkg from cached platform release $pin"
    exit 0
  fi
  scratch=$(mktemp -d)
  trap 'rm -rf "$scratch"' EXIT
  (cd "$scratch" && gh release download "$pin" --repo xuciro-commits/platform --pattern "$asset" --pattern SHA256SUMS)
  verify_sum "$scratch" "$asset"
  install -m 0755 "$scratch/$asset" "$out"
  if mkdir -p "$cache_root" 2>/dev/null; then
    find "$cache_root" -mindepth 1 -maxdepth 1 ! -name "$pin" -exec rm -rf {} + 2>/dev/null || true
    stage=$(mktemp -d "$cache_root/.tmp.XXXXXX")
    cp -f "$scratch/$asset" "$scratch/SHA256SUMS" "$stage/"
    rm -rf "$slot"
    mv "$stage" "$slot"
  fi
  echo "pkg from platform release $pin"
elif [[ $pin =~ ^[0-9a-f]{40}$ ]]; then
  test -d .platform/capabilities/server || { echo "platform commit $pin is not checked out at .platform" >&2; exit 1; }
  (cd .platform/capabilities/server && go build -trimpath -o "$out" ./cmd/pkg)
  echo "pkg built from platform commit $pin"
else
  echo "platform.lock must hold a platform release such as v0.2.6 or a full 40-character platform commit, not \"$pin\"" >&2
  exit 1
fi
