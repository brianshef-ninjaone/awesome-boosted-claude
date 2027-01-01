#!/usr/bin/env bash
# Awesome Boosted Claude bootstrap for macOS and Linux.
#
#   curl -fsSL https://raw.githubusercontent.com/brianshef-ninjaone/awesome-boosted-claude/main/install.sh | bash
#   curl -fsSL .../install.sh | bash -s -- --yes --teams research,design
#
# Installs what is missing (Claude Code, git, Node, uv), then hands off to install.mjs,
# which reads manifest.json. Every install asks first unless you pass --yes.
set -euo pipefail

REPO="${ABC_REPO:-brianshef-ninjaone/awesome-boosted-claude}"
HOME_DIR="${ABC_HOME:-$HOME/.awesome-boosted-claude}"
NODE_MIN="22.23.4"
ASSUME_YES="${ABC_YES:-}"
TARGET="claude"
PREV=""
for a in "$@"; do
  [ "$a" = "--yes" ] && ASSUME_YES=1
  [ "$PREV" = "--target" ] && TARGET="$a"
  PREV="$a"
done

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
note() { printf '  %s\n' "$*"; }
die() { printf '\033[31mError:\033[0m %s\n' "$*" >&2; exit 1; }

confirm() {
  [ -n "$ASSUME_YES" ] && return 0
  if [ ! -r /dev/tty ]; then die "Cannot ask for confirmation without a terminal. Re-run with --yes."; fi
  printf '  %s [y/N] ' "$1" >/dev/tty
  read -r reply </dev/tty
  case "$reply" in y | Y | yes | YES) return 0 ;; *) return 1 ;; esac
}

have() { command -v "$1" >/dev/null 2>&1; }
os="$(uname -s)"
case "$os" in Darwin | Linux) ;; *) die "Unsupported OS: $os. On Windows use install.ps1." ;; esac

export PATH="$HOME/.local/bin:$PATH"

version_ge() { [ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" = "$2" ]; }

node_ok() {
  have node || return 1
  version_ge "$(node --version | sed 's/^v//')" "$NODE_MIN"
}

say "Awesome Boosted Claude"
note "This will check for git, Node ${NODE_MIN}+, uv, and Claude Code (or the Antigravity CLI with --target), install what is missing, then"
note "install the plugins, MCP servers, and tools listed in manifest.json."

# --- git ---
if ! have git; then
  say "git is missing"
  if [ "$os" = Darwin ]; then
    note "Run: xcode-select --install   (then re-run this script)"
    exit 1
  fi
  confirm "Install git with your package manager (may ask for your password)?" || die "git is required."
  if have apt-get; then sudo apt-get update && sudo apt-get install -y git curl
  elif have dnf; then sudo dnf install -y git curl
  elif have pacman; then sudo pacman -S --noconfirm git curl
  elif have zypper; then sudo zypper install -y git curl
  else die "No supported package manager found. Install git manually."; fi
fi

# --- Node ---
if ! node_ok; then
  say "Node ${NODE_MIN}+ is missing or too old"
  confirm "Install Node?" || die "Node is required."
  if [ "$os" = Darwin ] && have brew; then
    brew install node
  else
    note "Using fnm (installs to your home folder, no admin rights needed)."
    curl -fsSL https://fnm.vercel.app/install | bash
    export PATH="$HOME/.local/share/fnm:$HOME/Library/Application Support/fnm:$PATH"
    eval "$(fnm env)"
    fnm install 22
    fnm use 22
  fi
  node_ok || die "Node install finished, but Node ${NODE_MIN}+ is not on PATH. Open a new terminal and re-run."
fi

# --- uv ---
if ! have uv; then
  say "uv is missing"
  confirm "Install uv (Python tool manager) from astral.sh?" || die "uv is required."
  curl -LsSf https://astral.sh/uv/install.sh | sh
  have uv || die "uv installed but is not on PATH. Open a new terminal and re-run."
fi

# --- Antigravity CLI ---
if [ "$TARGET" != "claude" ] && ! have agy; then
  say "The Antigravity CLI (agy) is missing"
  confirm "Install it with Google's official installer?" || die "The Antigravity CLI is required for --target ${TARGET}."
  curl -fsSL https://antigravity.google/cli/install.sh | bash
  export PATH="$HOME/.local/bin:$PATH"
  have agy || die "agy installed but is not on PATH. Add ~/.local/bin to PATH, open a new terminal, and re-run."
fi

# --- Claude Code ---
if [ "$TARGET" != "antigravity" ] && ! have claude; then
  say "Claude Code is missing"
  confirm "Install Claude Code with the official installer?" || die "Claude Code is required."
  curl -fsSL https://claude.ai/install.sh | bash
  have claude || die "Claude Code installed but is not on PATH. Open a new terminal and re-run."
fi

# --- get the repo (or use the local checkout) ---
src_dir=""
if [ -n "${BASH_SOURCE[0]:-}" ] && [ -f "$(dirname "${BASH_SOURCE[0]}")/install.mjs" ]; then
  src_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
elif [ -d "$HOME_DIR/.git" ]; then
  say "Updating $HOME_DIR"
  git -C "$HOME_DIR" pull --ff-only
  src_dir="$HOME_DIR"
else
  say "Downloading $REPO to $HOME_DIR"
  git clone --depth 1 "https://github.com/$REPO.git" "$HOME_DIR"
  src_dir="$HOME_DIR"
fi

# When this script was piped in (curl | bash), stdin is the pipe. Give node the real terminal
# if there is one, so installers that ask questions (like claude-mem's) can reach you.
if [ ! -t 0 ] && { : </dev/tty; } 2>/dev/null; then
  exec node "$src_dir/install.mjs" install "$@" </dev/tty
fi
exec node "$src_dir/install.mjs" install "$@"
