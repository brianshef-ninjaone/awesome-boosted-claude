#!/bin/bash
# Claude Code status line: model · dir · git branch · context used
input=$(cat)

model=$(echo "$input" | jq -r '.model.display_name // empty' 2>/dev/null)
dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null)
used=$(echo "$input" | jq -r '.context_window.used_percentage // empty' 2>/dev/null)

[ -z "$dir" ] && dir=$(pwd)

# Shorten directory: ~ for home, keep last two components
short="$dir"
case "$dir" in
  "$HOME") short="~" ;;
  "$HOME"/*) short="~${dir#$HOME}" ;;
esac
if [ "$(echo "$short" | awk -F/ '{print NF}')" -gt 3 ]; then
  short="…/$(echo "$short" | awk -F/ '{print $(NF-1)"/"$NF}')"
fi

# Git branch (no optional locks, no network)
branch=""
if [ -d "$dir" ]; then
  branch=$(git -C "$dir" --no-optional-locks symbolic-ref --short -q HEAD 2>/dev/null \
    || git -C "$dir" --no-optional-locks rev-parse --short HEAD 2>/dev/null)
fi

sep=$(printf ' \033[2m·\033[0m ')
out=""
add() { if [ -z "$out" ]; then out="$1"; else out="$out$sep$1"; fi; }

[ -n "$model" ] && add "$(printf '\033[36m%s\033[0m' "$model")"
add "$(printf '\033[34m%s\033[0m' "$short")"
[ -n "$branch" ] && add "$(printf '\033[32m%s\033[0m' "$branch")"
if [ -n "$used" ]; then
  add "$(printf '\033[33mctx %.0f%%\033[0m' "$used")"
fi

printf '%s\n' "$out"
