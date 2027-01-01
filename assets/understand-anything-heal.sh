#!/bin/sh
# SessionStart hook: keep the understand-anything plugin's dependencies and core
# build in place. Claude Code cannot install pnpm-workspace dependencies, and a
# plugin update replaces the versioned cache folder, so this rebuilds on demand.
# Fast path: one file check plus the plugin's own build check. Silent on success.
# Heavy work runs in the background so session start is never delayed.

# UA_PLUGIN_ROOT lets a non-Claude host (Antigravity) point at its own plugin folder.
PLUGIN_ROOT=${UA_PLUGIN_ROOT:-$(node -e '
const f=process.env.HOME+"/.claude/plugins/installed_plugins.json";
try{const d=JSON.parse(require("fs").readFileSync(f,"utf8")).plugins["understand-anything@understand-anything"];
const e=d.find(x=>x.scope==="user")||d[0];process.stdout.write(e.installPath)}catch(e){}' 2>/dev/null)}
[ -n "$PLUGIN_ROOT" ] && [ -d "$PLUGIN_ROOT" ] || exit 0

if [ -d "$PLUGIN_ROOT/node_modules" ] && node "$PLUGIN_ROOT/scripts/check-core-build.mjs" >/dev/null 2>&1; then
  exit 0
fi

STATE="$HOME/.understand-anything"
LOCK="$STATE/heal.lock"
mkdir -p "$STATE"
# One rebuild at a time; a lock older than 15 minutes is treated as stale.
if [ -d "$LOCK" ] && [ -z "$(find "$LOCK" -maxdepth 0 -mmin +15 2>/dev/null)" ]; then exit 0; fi
rmdir "$LOCK" 2>/dev/null; mkdir "$LOCK" 2>/dev/null || exit 0

(
  cd "$PLUGIN_ROOT" || exit 0
  {
    echo "== $(date) rebuilding $PLUGIN_ROOT"
    npx -y pnpm@10 install --frozen-lockfile || npx -y pnpm@10 install
    npx -y pnpm@10 --dir packages/core build
    echo "== done $(date)"
  } >>"$STATE/heal.log" 2>&1
  rmdir "$LOCK" 2>/dev/null
) >/dev/null 2>&1 &
exit 0
