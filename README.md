# Awesome Boosted Claude (ABC)

ABC is my customized Claude Code setup: plugins, skills, MCP servers, hooks, and a few house rules layered on top of stock Claude Code. This README covers what is installed, how it is organized, and how I use it.

Everything below is installed at user scope unless noted, so it follows me into every project. "Scope levels and my decisions" explains what is on, off, or limited to specific repositories.

## Installation

One command installs everything described below on macOS, Linux, or Windows. It adds whatever is missing (Claude Code, git, Node, and uv), then the plugins, MCP servers, and tools listed in `manifest.json`. It asks before installing system software and skips anything you already have, so running it twice is safe.

**macOS or Linux**

```bash
curl -fsSL https://raw.githubusercontent.com/brianshef-ninjaone/awesome-boosted-claude/main/install.sh | bash
```

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/brianshef-ninjaone/awesome-boosted-claude/main/install.ps1 | iex
```

Running a script straight from the internet means trusting it. To read it first, clone the repo and run `./install.sh` (or `.\install.ps1` on Windows). The plugins are third-party code that runs on your machine, so skim `manifest.json` before you start.

When it finishes, open a new terminal and start Claude Code, or run `/reload-plugins` in a session that is already open.

### Options

On macOS and Linux, pass options with `bash -s -- <options>`. On Windows, set `$env:ABC_ARGS` before the command, or run the downloaded file directly.

| Option | What it does |
| --- | --- |
| `--yes` | Answer yes to every prompt, for unattended installs. |
| `--dry-run` | Print every command without running anything. |
| `--teams research,design,engineering,aws` | Install only the teams you list. The general productivity tools and the safety net always install. |
| `--skip name,name` | Leave out specific plugins, MCP servers, or tools by name. |
| `--statusline` | Install the status line (model, directory, branch, context used). Needs `jq`. |
| `--heal-hook` | Register the understand-anything rebuild hook. Needs `sh`, which on Windows means Git for Windows. |
| `--with claude-mem` | Also run claude-mem's own installer (see below). It is off by default. |

Example: `curl -fsSL <url>/install.sh | bash -s -- --yes --teams research,design`

### Installing claude-mem

claude-mem records every prompt and tool call so Claude can search them in later sessions. That is a bigger decision than adding a skill, so the installer skips it unless you ask. Add `--with claude-mem` and it runs `npx claude-mem install` for you.

- **At a terminal:** claude-mem's own installer asks its questions there and on a browser page it opens, such as which agents to connect and whether memory stays local or syncs to the cloud. The ABC installer doesn't answer for you. It also sets `CLAUDE_MEM_ONLINE_OPTIN=false`, so claude-mem never offers to send your email anywhere.
- **With `--yes` or no terminal:** it runs `npx claude-mem install --setup defer`, which prepares the runtime and holds your choices until you open Claude Code and follow the setup link.

Example: `curl -fsSL <url>/install.sh | bash -s -- --with claude-mem`

### Turning on the Engineering Team

Superpowers and the four VoltAgent plugins install but stay off globally, for the reasons in "Scope levels and my decisions" below. To turn them on for one repository:

```bash
node ~/.awesome-boosted-claude/install.mjs enable-engineering /path/to/repo
```

This adds the five plugins to the repository's `.claude/settings.local.json`. Delete those entries to turn them off again.

### Troubleshooting

`node ~/.awesome-boosted-claude/install.mjs doctor` shows what is installed, disabled, or missing. If a step fails, the installer lists it at the end and exits with an error. Fix the cause and run it again. It skips what already worked.

### What the installer changes

- It adds marketplaces and plugins at user scope with the `claude plugin` commands, and MCP servers with `claude mcp add --scope user`.
- It installs Serena and graphify with `uv tool install`. The graphify step also adds a short note to `~/.claude/CLAUDE.md` so Claude knows about the `/graphify` command.
- It sets `LAST30DAYS_AUTO_CAPTURE=0` in `~/.claude/settings.json`, and the first time it changes that file it saves a copy as `settings.json.abc-backup`.
- It does not copy my personal settings, memory files, or terminal-specific hooks.

### Platform support

I have tested the installer on macOS. On Linux and Windows, a continuous-integration workflow checks syntax and does a dry run whenever something changes, and it can run a real install on demand. Native Windows needs Git for Windows for Claude Code's Bash tool (PowerShell is the fallback), so the installer adds it.

## How ABC is organized: skill teams

I group tools by the kind of work I am doing, not by plugin name. Instead of remembering which skill does what, I say "Using The Research Team..." and Claude reaches for that team's members first. A team covers a kind of work, not everything installed. The general productivity tools below are not a team. They are always on and I never call them up together.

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
| claude-mem | `thedotmack/claude-mem` | Persistent memory across sessions. It records prompts and tool calls locally and lets Claude search them later. It is opt-in: add `--with claude-mem` to the install command. See "Installing claude-mem" below. |

## Scope levels and my decisions

Plugin settings resolve in layers, and the more specific layer wins.

- **User scope** (`~/.claude/settings.json`): everything is installed here, and most plugins are enabled here.
- **Project-local scope** (`<repo>/.claude/settings.local.json`): per-repository overrides that turn plugins back on.

**Superpowers and the four VoltAgent plugins are installed at user scope but disabled there.** Superpowers imposes a planning and test-driven workflow, and VoltAgent adds a large roster of specialist subagents. Both are useful for engineering work and unwanted noise for writing, research, and quick questions.

**I enable them only in specific work repositories**, each of which has a `settings.local.json` that sets all five plugins to `true`. One install, one inventory, and the Engineering Team loads only where there is engineering work.

Everything else stays enabled globally.

## Safety

- **cc-safety-net** (`kenryu42/cc-marketplace`): A pre-tool-use hook that parses each shell command before it runs and blocks destructive operations and access to secrets such as SSH keys and `.env` files. It reads what a command actually does, so wrapping a command or reordering its flags does not get around it. It is a guardrail, not a sandbox: it does not contain processes or watch network traffic.

## MCP servers

Configured directly in my Claude Code setup, beyond the connectors that ship with the app:

- **context7** for current library documentation.
- **serena** for semantic code tools.
- **aws-documentation** for searching and reading AWS docs.
- **aws-iac** for CloudFormation validation, compliance checks, deployment troubleshooting, and CDK documentation and samples.

## Hooks and workflow glue

- **iTerm2 agent hooks:** Every Claude Code lifecycle event (session start and end, prompts, tool use, permission requests, notifications, stops) is forwarded to iTerm2's agent integration, so the terminal reflects what Claude is doing.
- **understand-anything-heal.sh:** A SessionStart hook that checks the understand-anything plugin's dependencies and core build. Claude Code cannot install that plugin's pnpm workspace dependencies, and a plugin update replaces the versioned cache folder, so the hook rebuilds in the background when something is missing. It is silent on success and never delays session start.
- **Status line:** `statusline-command.sh` shows the model, a shortened working directory, the git branch, and the percentage of context used.

## House rules

These are written into my global `CLAUDE.md` and my memory files, so they apply in every session.

- **Chat replies to me are terse.** Lead with the answer or next action, use short fragments, and number steps when there are two or more, with a maximum of five. Warnings, hedges, and anything destructive or irreversible stay in full sentences.
- **Anything written for other people is normal prose.** Messages, emails, reports, docs, PR and commit text, artifacts, and memory files never use the terse style.
- **Standing reminders.** When I work on a document, email, or message, Claude offers the humanizer once. When I start a UI, report, presentation, or other visual piece, Claude prompts me once to run `/impeccable init`. Claude only offers these and never runs them unprompted.
- **File-based memory.** Memory lives as small markdown files under `~/.claude/projects/`, indexed by `MEMORY.md`. It holds my preferences, the skill-team definitions above, and standing reminders. It is the only active memory system.

## Adding something new

1. Add the marketplace, plugin, MCP server, or tool to `manifest.json`, tagged with a team. The installer reads that file and nothing else, so one edit covers all three operating systems.
2. Decide whether it joins a team. Only assign it when the fit is obvious from the kind of work it does, or when I say so.
3. If it joins a team, update the skill-teams memory file so the team list stays accurate.
4. If it adds noise outside engineering work, set `"enabledByDefault": false` on its manifest entry. The installer leaves it disabled globally, and `enable-engineering` turns it on per repository, the way I handle Superpowers and VoltAgent.
