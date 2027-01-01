# Awesome Boosted Claude (ABC)

ABC is my customized coding-agent setup: plugins, skills, MCP servers, hooks, and a few house rules layered on top of stock Claude Code. It installs the same toolkit for Google's Antigravity CLI too, from the same manifest, so the two agents work from one inventory. This README covers what is installed, how it is organized, how to install it for either agent, and how I use it.

Everything below is installed at user scope unless noted, so it follows me into every project. Sections that describe Claude Code behavior say so, and "Installing for Google Antigravity" lists where the Antigravity side differs. "Scope levels and my decisions" explains what is on, off, or limited to specific repositories.

## Installation

One command installs everything described below for Claude Code, Google Antigravity, or both, on macOS, Linux, or Windows. Claude Code is the default. Add `--target antigravity` or `--target both` to change that. It adds whatever is missing (Claude Code or the Antigravity CLI, plus git, Node, and uv), then the plugins, MCP servers, and tools listed in `manifest.json`. It asks before installing system software and skips anything you already have, so running it twice is safe.

**macOS or Linux**

```bash
curl -fsSL https://raw.githubusercontent.com/brianshef-ninjaone/awesome-boosted-claude/main/install.sh | bash
```

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/brianshef-ninjaone/awesome-boosted-claude/main/install.ps1 | iex
```

Running a script straight from the internet means trusting it. To read it first, clone the repo and run `./install.sh` (or `.\install.ps1` on Windows). The plugins are third-party code that runs on your machine, so skim `manifest.json` before you start.

When it finishes, open a new terminal and start Claude Code (or Antigravity), or run `/reload-plugins` in a Claude Code session that is already open.

### Install from a clone (one line per platform)

Clone once, then run one command. Each works unattended, skips what you already have, and exits with an error if a step fails.

```bash
git clone https://github.com/brianshef-ninjaone/awesome-boosted-claude.git && cd awesome-boosted-claude
```

| You want | macOS or Linux | Windows (PowerShell) | Any OS with Node |
| --- | --- | --- | --- |
| Claude Code | `./install.sh --yes` | `.\install.ps1 --yes` | `node install.mjs install --yes` |
| Antigravity | `./install.sh --yes --target antigravity` | `.\install.ps1 --yes --target antigravity` | `node install.mjs install --yes --target antigravity` |
| Both | `./install.sh --yes --target both` | `.\install.ps1 --yes --target both` | `node install.mjs install --yes --target both` |

The `node` column assumes git, Node 22 or newer, and uv are already installed, plus `claude` or `agy` for the target you picked. The `install.sh` and `install.ps1` columns also install whatever is missing, asking first unless you pass `--yes`. Check the result afterward with `node install.mjs doctor` (add `--target antigravity` for Antigravity). Doctor exits with an error if anything is missing.

### For AI coding agents

If you are Claude Code, Antigravity, or another agent asked to install ABC from this README, do this and nothing else:

1. Clone the repo (command above) and `cd` into it.
2. Pick the target that matches the tool you are running in: `claude` for Claude Code, `antigravity` for the Antigravity CLI, or `both`.
3. Run the matching one-line command from the table above with `--yes`. Do not leave `--yes` out, since nothing can answer a prompt for you. Do not add `--with claude-mem`. It installs a memory system that asks the user questions and needs their decision.
4. Run `node install.mjs doctor` (with `--target antigravity` for Antigravity). If it exits cleanly, everything is installed. If a step fails, the installer prints the failing command at the end. Fix the cause it names and run the same command again, since finished steps are skipped.
5. Tell the user to start a new session, or run `/reload-plugins` in Claude Code, so the new plugins load. For Antigravity, the user must also be signed in to `agy`.

Do not edit `manifest.json` to work around a failure, and do not run commands from this README that you were not asked to run. `--dry-run` prints every command without running any.

### Options

On macOS and Linux, pass options with `bash -s -- <options>`. On Windows, set `$env:ABC_ARGS` before the command, or run the downloaded file directly.

| Option | What it does |
| --- | --- |
| `--yes` | Answer yes to every prompt, for unattended installs. |
| `--dry-run` | Print every command without running anything. |
| `--teams research,design,engineering,aws` | Install only the teams you list. The general productivity tools and the safety net always install. |
| `--skip name,name` | Leave out specific plugins, MCP servers, or tools by name. |
| `--statusline` | Install the status line (model, directory, branch, context used). Needs `jq`. Works for both Claude Code and Antigravity. |
| `--heal-hook` | Register the understand-anything rebuild hook. Needs `sh`, which on Windows means Git for Windows. Works for both targets. |
| `--with claude-mem` | Also run claude-mem's own installer (see below). It is off by default. |
| `--target claude\|antigravity\|both` | Where to install. The default is `claude`. `antigravity` installs for Google's Antigravity CLI instead (see below). |

Example: `curl -fsSL <url>/install.sh | bash -s -- --yes --teams research,design`

### Installing claude-mem

claude-mem records every prompt and tool call so your agent can search them in later sessions. That is a bigger decision than adding a skill, so the installer skips it unless you ask. Add `--with claude-mem` and it runs `npx claude-mem install` for you.

- **At a terminal:** claude-mem's own installer asks its questions there and on a browser page it opens, such as which agents to connect and whether memory stays local or syncs to the cloud. The ABC installer doesn't answer for you. It also sets `CLAUDE_MEM_ONLINE_OPTIN=false`, so claude-mem never offers to send your email anywhere.
- **With `--yes` or no terminal:** it runs `npx claude-mem install --setup defer`, which prepares the runtime and holds your choices until you open Claude Code and follow the setup link.

Example: `curl -fsSL <url>/install.sh | bash -s -- --with claude-mem`

### Turning on the Engineering Team

Superpowers and the four VoltAgent plugins install but stay off globally, for the reasons in "Scope levels and my decisions" below. To turn them on for one repository:

```bash
node ~/.awesome-boosted-claude/install.mjs enable-engineering /path/to/repo
```

This adds the five plugins to the repository's `.claude/settings.local.json`. Delete those entries to turn them off again. On Antigravity there is no per-repository switch: `enable-engineering --target antigravity` runs `agy plugin enable` for all five, and `agy plugin disable <name>` turns one back off.

### Installing for Google Antigravity

ABC also installs for Google's Antigravity CLI (`agy`) from the same `manifest.json`. Pass `--target antigravity`, or `--target both` to set up Claude Code and Antigravity in one run. The bootstrap scripts offer to install `agy` with Google's official installer if it is missing, and after that you sign in to `agy` yourself.

```bash
curl -fsSL https://raw.githubusercontent.com/brianshef-ninjaone/awesome-boosted-claude/main/install.sh | bash -s -- --target antigravity
```

On Windows, set `$env:ABC_ARGS = '--target antigravity'` before the `irm` command. From a clone, use the one-liners in "Install from a clone".

Antigravity keeps its skills, plugins, hooks, and MCP servers under `~/.gemini`, and this target writes only there. It never touches `~/.claude`. Most items install with Antigravity's own `agy plugin install` or with the open `skills` installer (`npx skills add ... -a antigravity`, which writes to `~/.gemini/config/skills`).

#### What you get on each side

Every capability the Claude Code install adds is listed here, with how it arrives on Antigravity and where the two differ.

| Capability | Antigravity route | Same as Claude Code? |
| --- | --- | --- |
| Superpowers | Google's partner marketplace plugin, switched off after install | Same plugin. `agy plugin enable superpowers` turns it on, for every project, because Antigravity has no per-repository switch. |
| VoltAgent subagents (four groups) | Cloned and converted with `agy plugin import`, then switched off | Same agent files, converted by Antigravity. Untested, and tool names in the agents are translated by Antigravity, not by ABC. |
| cc-safety-net | Its own Antigravity installer, a native plugin with the same pre-tool-use hook | Same checks on shell commands. It allows a command if its own analysis fails, unless you set `CC_SAFETY_NET_BLOCK_ON_HOOK_FAILURE=1`. |
| graphify | The Graphify partner plugin, plus the `graphify` command-line tool from `uv` | Same tool. Claude Code also gets a note in `CLAUDE.md` from graphify's installer, and Antigravity's plugin handles that its own way. |
| Serena | The same MCP server, started with Serena's `antigravity` context | Same tools. Serena cannot take a project path from the config, so tell the agent to activate the current project. |
| context7, aws-documentation, aws-iac | The same servers in `~/.gemini/config/mcp_config.json` | Same. |
| REA, impeccable, brag, last30days, archify, humanizer, my-adhd-caveman, mattpocock-skills, example-skills, frontend-design, ui-ux-pro-max, owasp-security | Skills, each installed with the command its own docs give | Same skill text. Slash-command wrappers that only exist in Claude Code plugins do not carry over. |
| diagram-design | Skill only | The skill carries over. Its export, import, profile, and doctor commands are Claude and Codex commands and are not available. |
| understand-anything | Native Antigravity plugin from the project's own plugin folder | Same tool. `--heal-hook` registers its rebuild hook in `~/.gemini/config/hooks.json`. |
| claude-md-management | Nothing to install | Different tool, same job. Antigravity's built-in `/learn` command turns corrections into rules, and `/agy-customizations` edits its `AGENTS.md` and `GEMINI.md` rules. |
| claude-mem | Opt-in with `--with claude-mem`, which runs `npx claude-mem install --ide antigravity` | Same memory system, installed as a native plugin. |
| Status line | `--statusline` sets `statusLine` in `~/.gemini/antigravity-cli/settings.json` | Same script. Antigravity sends the same model, directory, and context fields. |
| `LAST30DAYS_AUTO_CAPTURE=0` | Not needed | last30days installs as a plain skill here, so it has no automatic capture hook to turn off. |
| `enable-engineering` | `node install.mjs enable-engineering --target antigravity` | Turns the five plugins on for all projects, not one repository. |

#### Non-interactive flags on Antigravity

The Antigravity routes pass `-y` to `skills add` and `--yes` to `rea-agents setup` so the one-liner finishes without stopping for confirmation prompts or `skills.sh` audit blocks (Claude Code's `claude plugin install` installs the same repositories without a `skills.sh` audit gate). `skills add -y` still fetches and checks ratings rather than silencing them with `--bypass-audit`. If you want to review ratings first, look up the repository on https://skills.sh or leave items out with `--skip`.

#### What I have and have not verified

Each route above comes from Antigravity's own documentation or the project's README, and I confirmed the `skills` agent name `antigravity` and the `agy plugin enable` and `disable` commands in those docs. I ran the Antigravity target against a real `agy` install on Windows (PowerShell), which confirmed `uv` bootstrap, plugin installs (`understand-anything`, `superpowers`, the four `voltagent-*` imports, `cc-safety-net`, `graphify`), `ui-ux-pro-max`, `owasp-security`, `diagram-design`, `frontend-design`, `humanizer`, `my-adhd-caveman`, `serena-agent`, `graphifyy`, and the four MCP servers. That run exposed the missing `-y` / `--yes` flags on `skills add` and `rea-agents setup`, error masking in `install.mjs`, and `brag` passing `doctor` without `hyperframes`; all three are fixed here. I have not yet run a real Antigravity install on macOS or Linux, or exercised the `claude-mem --ide antigravity` flow.

Run `node install.mjs install --target antigravity --dry-run` to see every command first, and `node install.mjs doctor --target antigravity` afterward. If a step fails, the installer lists it and exits with an error, and a second run skips what already worked.

### Troubleshooting

`node ~/.awesome-boosted-claude/install.mjs doctor` shows what is installed, disabled, or missing. If a step fails, the installer lists it at the end and exits with an error. Fix the cause and run it again. It skips what already worked.

### What the installer changes

For Claude Code (`--target claude`, the default):

- It adds marketplaces and plugins at user scope with the `claude plugin` commands, and MCP servers with `claude mcp add --scope user`.
- It installs Serena and graphify with `uv tool install`. The graphify step also adds a short note to `~/.claude/CLAUDE.md` so Claude knows about the `/graphify` command.
- It sets `LAST30DAYS_AUTO_CAPTURE=0` in `~/.claude/settings.json`, and the first time it changes that file it saves a copy as `settings.json.abc-backup`.
- It does not copy my personal settings, memory files, or terminal-specific hooks.

For Antigravity (`--target antigravity`), it writes only under `~/.gemini`:

- It installs plugins with `agy plugin install` or `agy plugin import`, and skills with `npx skills add ... -a antigravity`, into `~/.gemini/config`.
- It merges the four MCP servers into `~/.gemini/config/mcp_config.json`, skipping any name that is already there, and saves the first copy as `mcp_config.json.abc-backup`.
- With `--statusline` or `--heal-hook`, it edits `~/.gemini/antigravity-cli/settings.json` or `~/.gemini/config/hooks.json`, and only when the key is not already set.
- It never reads or writes `~/.claude`.

### Platform support

I have tested the Claude Code installer on macOS. The Antigravity target has only been run with stand-in commands so far, not against a real `agy` install. On Linux and Windows, a continuous-integration workflow checks syntax and does a dry run whenever something changes, and it can run a real install on demand. Native Windows needs Git for Windows for Claude Code's Bash tool (PowerShell is the fallback), so the installer adds it.

## How ABC is organized: skill teams

I group tools by the kind of work I am doing, not by plugin name. Instead of remembering which skill does what, I say "Using The Research Team..." and my agent reaches for that team's members first. A team covers a kind of work, not everything installed. The general productivity tools below are not a team. They are always on and I never call them up together.

### The Research Team

For looking things up, understanding unfamiliar systems, and staying current.

| Tool | Source | What it does |
| --- | --- | --- |
| context7 | MCP server | Fetches current library and API documentation so answers do not rely on stale training data. Also shared with the Engineering Team. |
| last30days | `mvanhorn/last30days-skill` | Researches what people have said about a topic in the past 30 days. Its automatic Stop-hook capture is turned off with `LAST30DAYS_AUTO_CAPTURE=0`. |
| graphify | Skill in `~/.claude/skills/graphify` | Turns a folder of code, docs, papers, or images into a persistent knowledge graph with community detection, an interactive HTML view, and a plain-language report. Answers architecture questions from the graph before any raw file search. |
| REA (Reverse Engineer Anything) | `morluto/rea` | Reverse-engineering toolkit for native binaries, managed code, Electron apps, firmware, web bundles, and runtimes. Exposes a large set of MCP tools for inspection, decompilation, and tracing. |

### The Design Team

For anything where visual quality matters.

| Tool | Source | What it does |
| --- | --- | --- |
| impeccable | `pbakaus/impeccable` | Design, critique, audit, polish, and animate frontends. Run `/impeccable init` at the start of a visual project so the design context exists before the first draft. |
| diagram-design | `cathrynlavery/diagram-design` | Produces branded architecture diagrams, flowcharts, and similar figures. Includes importers that redraw Mermaid, draw.io, Excalidraw, and PlantUML sources, plus an exporter to SVG, PNG, and PDF. |
| archify | `tt-a1i/archify` | Turns requirements, Mermaid, or code into architecture, sequence, timeline, waterfall, ERD, and pull-request diagrams, with HTML, SVG, Excalidraw, and PowerPoint export. |
| frontend-design | `claude-plugins-official` | Guidance for distinctive, intentional UI instead of generic defaults. |
| brag | `latent-spaces/brag` | Turns a project or website into a short, shareable launch video with music. |

### The Engineering Team (also called The Dev Team)

For writing, reviewing, and understanding code.

| Tool | Source | What it does |
| --- | --- | --- |
| Superpowers | `claude-plugins-official` | A structured engineering workflow: brainstorming, planning, test-driven development, debugging, and review. |
| Serena | MCP server | Semantic code navigation and editing through a language-server-style interface. |
| VoltAgent subagents | `VoltAgent/awesome-claude-code-subagents` | Four category plugins of specialist subagents: `voltagent-core-dev`, `voltagent-dev-exp`, `voltagent-infra`, and `voltagent-qa-sec`. |
| understand-anything | `KnowifyLab/Understand-Anything` | Builds an interactive, searchable knowledge graph of a codebase, with dashboards, guided tours, diff analysis, domain extraction, and onboarding guides. |
| ui-ux-pro-max | `nextlevelbuilder/ui-ux-pro-max-skill` | A searchable UI/UX design database: styles, palettes, font pairings, UX guidelines, chart types, and stack-specific guidance. It is design-flavored but sits on this team by my choice. |
| mattpocock-skills | `mattpocock/skills` | Skills for test-driven development, bug diagnosis, prototyping, domain modeling, code review, and writing PR descriptions. |
| owasp-security | `agamm/claude-code-owasp` | Reviews code for security problems and guides secure implementation, using the OWASP Top 10:2025, ASVS 5.0, and the OWASP Top 10 lists for LLM and agentic applications. |
| context7 | MCP server | Shared with the Research Team. |

Superpowers and the four VoltAgent plugins are installed at user scope but switched off there. They are switched on only in specific repositories.

### The Advisory Team

For reviewing a plan, a policy, or a body of work and getting recommendations back. Members read the project and report findings. Nothing is edited, published, or sent until I say so. Most of the members come from the other teams, so the team adds little to the install.

| Members | Source | What they contribute |
| --- | --- | --- |
| architect-reviewer, surgeon-reviewer, ponder-auditor | `VoltAgent/awesome-claude-code-subagents` | Structural review, a ranked list of real problems with a ship or no-ship verdict, and a multi-pass audit that retracts false positives. |
| sre-engineer, devops-incident-responder, security-auditor, compliance-auditor, qa-expert | `VoltAgent/awesome-claude-code-subagents` | Reliability, incident response, security, compliance, and QA perspectives. |
| tech-lead-orchestrator, project-analyst, team-configurator, code-reviewer, code-archaeologist, documentation-specialist, performance-optimizer, api-architect | `vijaythecoder/awesome-claude-agents` | The stack-neutral agents from that collection. `tech-lead-orchestrator` splits a review into parts, sends each part to the right member, and merges the results. |
| last30days, graphify, context7 | The Research Team | What others have said lately, a knowledge graph of the documents, and current tool documentation. |
| archify | The Design Team | Diagrams of timelines, flows, and dependencies, so a recommendation can come with a picture. |

The VoltAgent members come from the four plugins the Engineering Team already installs, so they need no extra install. The `awesome-claude-agents` set is not a plugin. I copy the stack-neutral agents into the `.claude/agents/` folder of the one repository that uses the team and leave out the framework-specific specialists. Like the Engineering Team, it is switched on per repository, not globally.

### General productivity

Not a team. These are everyday tools that stay on in every session and that I use one at a time: writing, documentation, response style, and memory.

| Tool | Source | What it does |
| --- | --- | --- |
| humanizer | `blader/humanizer` | Rewrites AI-sounding text so it reads like me without changing what it says. I use it before sending or publishing any document, email, or message. |
| example-skills | `anthropics/skills` | Anthropic's reference skill pack: algorithmic art, brand guidelines, canvas design, document co-authoring, internal comms, an MCP server builder, a skill creator, a Slack GIF creator, a theme factory, a web artifacts builder, and a Playwright-based web app tester. |
| claude-md-management | `claude-plugins-official` | Audits and improves `CLAUDE.md` files, and revises them with lessons from a session. |
| my-adhd-caveman | `SteinsFu/my-adhd-caveman` | A response style that puts the action first, keeps steps numbered and terse, and cuts filler. It trades fewer output tokens for a shorter chat that the next turn has to re-read. |
| claude-mem | `thedotmack/claude-mem` | Persistent memory across sessions. It records prompts and tool calls locally and lets the agent search them later. It is opt-in: add `--with claude-mem` to the install command. See "Installing claude-mem" below. |

## Scope levels and my decisions

Plugin settings resolve in layers, and the more specific layer wins.

- **User scope** (`~/.claude/settings.json`): everything is installed here, and most plugins are enabled here.
- **Project-local scope** (`<repo>/.claude/settings.local.json`): per-repository overrides that turn plugins back on.

**Superpowers and the four VoltAgent plugins are installed at user scope but disabled there.** Superpowers imposes a planning and test-driven workflow, and VoltAgent adds a large roster of specialist subagents. Both are useful for engineering work and unwanted noise for writing, research, and quick questions.

**I enable them only in specific work repositories**, each of which has a `settings.local.json` that sets all five plugins to `true`. One install, one inventory, and the Engineering Team loads only where there is engineering work.

Everything else stays enabled globally.

These layers are a Claude Code feature. Antigravity turns plugins on and off globally only, so the same five plugins are installed there but switched off, and `node install.mjs enable-engineering --target antigravity` turns them on for every project.

## Safety

- **cc-safety-net** (`kenryu42/cc-marketplace`): A pre-tool-use hook that parses each shell command before it runs and blocks destructive operations and access to secrets such as SSH keys and `.env` files. It reads what a command actually does, so wrapping a command or reordering its flags does not get around it. It is a guardrail, not a sandbox: it does not contain processes or watch network traffic.

## MCP servers

Configured for both Claude Code and Antigravity, beyond the connectors that ship with either app:

- **context7** for current library documentation.
- **serena** for semantic code tools.
- **aws-documentation** for searching and reading AWS docs.
- **aws-iac** for CloudFormation validation, compliance checks, deployment troubleshooting, and CDK documentation and samples.

## Hooks and workflow glue

- **iTerm2 agent hooks:** Every Claude Code lifecycle event (session start and end, prompts, tool use, permission requests, notifications, stops) is forwarded to iTerm2's agent integration, so the terminal reflects what Claude is doing.
- **understand-anything-heal.sh:** A SessionStart hook (available on both agents with `--heal-hook`) that checks the understand-anything plugin's dependencies and core build. Claude Code cannot install that plugin's pnpm workspace dependencies, and a plugin update replaces the versioned cache folder, so the hook rebuilds in the background when something is missing. It is silent on success and never delays session start.
- **Status line:** `statusline-command.sh` (on both agents with `--statusline`) shows the model, a shortened working directory, the git branch, and the percentage of context used.

## House rules

These are written into my global Claude Code `CLAUDE.md` and my memory files, so they apply in every Claude Code session. They are personal, so ABC does not install them on either agent.

- **Chat replies to me are terse.** Lead with the answer or next action, use short fragments, and number steps when there are two or more, with a maximum of five. Warnings, hedges, and anything destructive or irreversible stay in full sentences.
- **Anything written for other people is normal prose.** Messages, emails, reports, docs, PR and commit text, artifacts, and memory files never use the terse style.
- **Standing reminders.** When I work on a document, email, or message, Claude offers the humanizer once. When I start a UI, report, presentation, or other visual piece, Claude prompts me once to run `/impeccable init`. Claude only offers these and never runs them unprompted.
- **File-based memory.** Memory lives as small markdown files under `~/.claude/projects/`, indexed by `MEMORY.md`. It holds my preferences, the skill-team definitions above, and standing reminders. It is the only active memory system.

## Adding something new

1. Add the marketplace, plugin, MCP server, or tool to `manifest.json`, tagged with a team. The installer reads that file and nothing else, so one edit covers all three operating systems. Add an `antigravity` block to the entry too (the commands to run, and a `check` for how to tell it is installed, or a `builtin` note if Antigravity needs nothing), so the Antigravity target does not skip it.
2. Decide whether it joins a team. Only assign it when the fit is obvious from the kind of work it does, or when I say so.
3. If it joins a team, update the skill-teams memory file so the team list stays accurate.
4. If it adds noise outside engineering work, set `"enabledByDefault": false` on its manifest entry. The installer leaves it disabled globally, and `enable-engineering` turns it on per repository, the way I handle Superpowers and VoltAgent.
