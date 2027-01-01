# Instructions for AI coding agents

This repository installs a customized setup for Claude Code and for Google's Antigravity CLI from one manifest, `manifest.json`.

To install it, follow the section "For AI coding agents" in `README.md`. In short, from the repository root:

- Claude Code: `node install.mjs install --yes`
- Antigravity: `node install.mjs install --yes --target antigravity`
- Both: `node install.mjs install --yes --target both`

Then run `node install.mjs doctor` (add `--target antigravity` for Antigravity) and confirm it exits cleanly. Always pass `--yes`, never add `--with claude-mem` without the user's decision, and do not edit `manifest.json` to work around a failure. `--dry-run` prints every command without running any.
