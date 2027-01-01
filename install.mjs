#!/usr/bin/env node
// Awesome Boosted Claude (ABC) installer.
// Cross-platform (Windows, macOS, Linux). No npm dependencies.
// Reads manifest.json and drives the real `claude` CLI so every step is the same
// command you could type by hand.
//
// Usage:
//   node install.mjs [install] [--dry-run] [--yes] [--teams research,design,engineering,aws]
//                    [--skip id,id] [--statusline] [--heal-hook]
//                    [--target claude|antigravity|both]
//   node install.mjs enable-engineering [repo-dir]
//   node install.mjs doctor [--target claude|antigravity|both]

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(here, 'manifest.json'), 'utf8'));
const isWin = process.platform === 'win32';
const claudeDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');

// ---------- args ----------
const argv = process.argv.slice(2);
const command = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'install';
const rest = command === argv[0] ? argv.slice(1) : argv;
const flag = (n) => rest.includes(`--${n}`);
const opt = (n) => {
  const i = rest.indexOf(`--${n}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const dryRun = flag('dry-run');
const target = opt('target') || 'claude';
if (!['claude', 'antigravity', 'both'].includes(target)) {
  console.error(`Unknown --target "${target}". Use claude, antigravity, or both.`);
  process.exit(2);
}
const toClaude = target !== 'antigravity';
const toAgy = target !== 'claude';
const geminiDir = path.join(os.homedir(), '.gemini', 'config');
const sub = (s) => (typeof s === 'string' ? s.replaceAll('{gemini}', geminiDir) : s);
const withExtras = new Set((opt('with') || '').split(',').map((x) => x.trim()).filter(Boolean));
const unattended = flag('yes') || !process.stdin.isTTY;
const alwaysTeams = new Set(['general', 'safety']);
const teams = opt('teams') ? new Set(opt('teams').split(',').map((s) => s.trim())) : null;
const skip = new Set((opt('skip') || '').split(',').filter(Boolean));
const idOf = (item) => item.id || item.name;
const isSkipped = (item) => skip.has(idOf(item)) || skip.has(idOf(item).split('@')[0]);
const wanted = (item) =>
  !isSkipped(item) && (!teams || alwaysTeams.has(item.team) || teams.has(item.team));

// ---------- output ----------
const c = (n, s) => (process.stdout.isTTY ? `\x1b[${n}m${s}\x1b[0m` : s);
const say = (s) => console.log(s);
const step = (s) => say(`\n${c(1, s)}`);
const ok = (s) => say(`  ${c(32, 'ok')}    ${s}`);
const would = (s) => say(`  ${c(36, 'would')} ${s}`);
const warn = (s) => say(`  ${c(33, 'warn')}  ${s}`);
let badCount = 0;
const bad = (s) => {
  badCount++;
  say(`  ${c(31, 'fail')}  ${s}`);
};

// ---------- process helpers ----------
const failures = [];
function tailLines(text, max = 10) {
  return (text || '')
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .slice(-max)
    .join('\n');
}

function run(cmd, args = [], { mutating = true, quiet = false, inherit = false, env } = {}) {
  const shown = [cmd, ...args].join(' ');
  if (dryRun && mutating) {
    would(shown);
    return { status: 0, stdout: '', dry: true };
  }
  const r = spawnSync(cmd, args, {
    encoding: 'utf8',
    shell: isWin,
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    env: env ? { ...process.env, ...env } : process.env,
  });
  if (!quiet && r.status !== 0) {
    failures.push(shown);
    const parts = [];
    if (r.stderr?.trim()) parts.push(tailLines(r.stderr));
    if (r.stdout?.trim()) parts.push(tailLines(r.stdout));
    if (!parts.length && r.error?.message) parts.push(r.error.message);
    bad(parts.length ? `${shown}\n${parts.join('\n')}` : shown);
  }
  return r;
}

function has(cmd) {
  const probe = isWin ? 'where' : 'which';
  return spawnSync(probe, [cmd], { shell: isWin, stdio: 'ignore' }).status === 0;
}

function addToPath(dir) {
  if (dir && fs.existsSync(dir) && !(process.env.PATH || '').split(path.delimiter).includes(dir)) {
    process.env.PATH = `${dir}${path.delimiter}${process.env.PATH}`;
  }
}

function cmpVersion(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

function json(cmd, args) {
  const r = run(cmd, args, { mutating: false, quiet: true });
  try {
    return JSON.parse(r.stdout);
  } catch {
    return [];
  }
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  if (dryRun) return would(`write ${file}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file) && !fs.existsSync(`${file}.abc-backup`)) fs.copyFileSync(file, `${file}.abc-backup`);
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

// ---------- prerequisites ----------
function checkPrereqs(needs, { claude = true, agy = false } = {}) {
  step('Checking prerequisites');
  let allGood = true;
  const need = (name, present, hint) => {
    if (present) return ok(name);
    allGood = false;
    bad(`${name} is missing. ${hint}`);
  };

  if (claude) need('claude', has('claude'), 'Run the bootstrap script (install.sh or install.ps1), or see https://code.claude.com/docs/en/setup');
  if (agy) need('agy', has('agy'), `Run the bootstrap script with --target antigravity, or install it: curl -fsSL https://antigravity.google/cli/install.sh | bash (Windows: irm https://antigravity.google/cli/install.ps1 | iex)`);
  need('git', has('git'), 'Install git, then re-run.');
  const nodeOk = cmpVersion(process.versions.node, manifest.requirements.nodeMin) >= 0;
  if (nodeOk) ok(`node ${process.versions.node}`);
  else warn(`node ${process.versions.node} is older than ${manifest.requirements.nodeMin}; REA needs the newer version.`);
  if (needs.has('uv')) {
    addToPath(path.join(os.homedir(), '.local', 'bin'));
    need('uv', has('uv'), 'Run the bootstrap script, or install uv from https://docs.astral.sh/uv/');
    const bin = run('uv', ['tool', 'dir', '--bin'], { mutating: false, quiet: true });
    if (bin.status === 0) addToPath(bin.stdout.trim());
  }
  if (!allGood && !dryRun) {
    say('\nFix the items above and re-run.');
    process.exit(1);
  }
}

// ---------- install ----------
function installClaude() {
  const plugins = manifest.plugins.filter(wanted);
  const mcps = manifest.mcpServers.filter((m) => wanted({ ...m, id: m.name }));
  const tools = manifest.tools.filter((t) => wanted({ ...t, id: t.name }));
  const needs = new Set([...mcps, ...tools].flatMap((x) => x.needs || (x.manager ? [x.manager] : [])));
  if (mcps.some((m) => m.command === 'uvx')) needs.add('uv');

  say(c(1, 'Awesome Boosted Claude installer') + (dryRun ? c(36, '  (dry run, nothing will change)') : ''));
  checkPrereqs(needs, { claude: true });

  const haveClaude = has('claude');
  const listJson = (args) => (haveClaude ? json('claude', args) : []);

  step('Marketplaces');
  const haveMarkets = new Set(listJson(['plugin', 'marketplace', 'list', '--json']).map((m) => m.name));
  const neededMarkets = new Set(plugins.map((p) => p.id.split('@')[1]));
  for (const m of manifest.marketplaces.filter((m) => neededMarkets.has(m.name))) {
    if (haveMarkets.has(m.name)) ok(`${m.name} already added`);
    else if (run('claude', ['plugin', 'marketplace', 'add', m.source]).status === 0) ok(`added ${m.name}`);
  }

  step('Plugins (user scope)');
  const installed = new Set(listJson(['plugin', 'list', '--json']).map((p) => p.id));
  for (const p of plugins) {
    if (installed.has(p.id)) {
      ok(`${p.id} already installed`);
      continue;
    }
    const r = run('claude', ['plugin', 'install', p.id, '--scope', 'user']);
    if (r.status !== 0) continue;
    ok(`installed ${p.id}`);
    if (p.enabledByDefault === false) {
      run('claude', ['plugin', 'disable', p.id, '--scope', 'user']);
      ok(`${p.id} left disabled globally (enable per repo with: node install.mjs enable-engineering <repo>)`);
    }
  }

  step('Command-line tools');
  for (const t of tools) {
    let justInstalled = false;
    if (has(t.check)) ok(`${t.name} already installed`);
    else if (run('uv', ['tool', 'install', t.name]).status === 0) {
      justInstalled = true;
      ok(`installed ${t.name}`);
      const bin = run('uv', ['tool', 'dir', '--bin'], { mutating: false, quiet: true });
      if (bin.status === 0) addToPath(bin.stdout.trim());
    }
    // Run the tool's own Claude skill installer once, or again if its skill folder is gone.
    const skillMissing = !fs.existsSync(path.join(claudeDir, 'skills', t.check));
    if (t.postInstall && (justInstalled || skillMissing) && (dryRun || has(t.check))) {
      run(t.postInstall[0], t.postInstall.slice(1));
    }
  }

  step('MCP servers (user scope)');
  for (const m of mcps) {
    const exists = haveClaude && run('claude', ['mcp', 'get', m.name], { mutating: false, quiet: true }).status === 0;
    if (exists) {
      ok(`${m.name} already configured`);
      continue;
    }
    const launch = isWin && m.command === 'npx' ? ['cmd', '/c', 'npx', ...m.args] : [m.command, ...m.args];
    if (run('claude', ['mcp', 'add', '--scope', 'user', m.name, '--', ...launch]).status === 0) ok(`added ${m.name}`);
  }

  step('Optional extras');
  const havePlugins = new Set(listJson(['plugin', 'list', '--json']).map((p) => p.id));
  for (const x of manifest.extras || []) {
    if (isSkipped({ name: x.name })) continue;
    if (havePlugins.has(x.pluginId)) {
      ok(`${x.name} already installed`);
      continue;
    }
    if (!withExtras.has(x.name)) {
      say(`  skip  ${x.name} (opt-in). Add \`--with ${x.name}\` to install it. ${x.why}`);
      continue;
    }
    const args = [...x.command.slice(1), ...(unattended ? x.unattendedArgs : [])];
    if (unattended) warn(`${x.name}: no terminal to ask in, so setup is deferred. Open Claude Code and follow its setup link to choose your options.`);
    else say(`  ${x.name}: its installer will ask you questions. Answer them in this terminal and in the browser page it opens.`);
    if (run(x.command[0], args, { inherit: true, env: x.env }).status === 0 || dryRun) ok(`${x.name} installer finished`);
  }

  step('Settings');
  const settingsFile = path.join(claudeDir, 'settings.json');
  const settings = readJson(settingsFile, {});
  let changed = false;
  settings.env ||= {};
  for (const [k, v] of Object.entries(manifest.settingsEnv)) {
    if (!(k in settings.env)) {
      settings.env[k] = v;
      changed = true;
      ok(`env ${k}=${v}`);
    }
  }
  if (flag('statusline')) {
    const f = manifest.optionalFeatures.statusline;
    if (!has('jq')) warn('statusline needs jq; skipping.');
    else if (!settings.statusLine) {
      const dest = path.join(claudeDir, 'statusline-command.sh');
      if (!dryRun) {
        fs.mkdirSync(claudeDir, { recursive: true });
        fs.copyFileSync(path.join(here, f.file), dest);
      }
      settings.statusLine = { type: 'command', command: `bash ${dest.replaceAll('\\', '/')}` };
      changed = true;
      ok('status line enabled');
    } else ok('status line already set, leaving it alone');
  }
  if (flag('heal-hook') && plugins.some((p) => p.id.startsWith('understand-anything@'))) {
    const f = manifest.optionalFeatures.healHook;
    const dest = path.join(claudeDir, 'hooks', 'understand-anything-heal.sh');
    const cmd = dest.replaceAll('\\', '/');
    const already = JSON.stringify(settings.hooks || {}).includes('understand-anything-heal');
    if (already) ok('heal hook already registered');
    else if (!has('sh')) warn('heal hook needs sh (on Windows install Git for Windows); skipping.');
    else {
      if (!dryRun) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(path.join(here, f.file), dest);
        fs.chmodSync(dest, 0o755);
      }
      settings.hooks ||= {};
      (settings.hooks.SessionStart ||= []).push({ hooks: [{ type: 'command', command: cmd, timeout: 10 }] });
      changed = true;
      ok('heal hook registered');
    }
  }
  if (changed) writeJson(settingsFile, settings);
  else ok('settings already up to date');

  if (failures.length) {
    say(`\n${c(31, `${failures.length} step(s) failed:`)}`);
    for (const f of failures) say(`  - ${f}`);
    say('Fix the cause (see the messages above) and re-run. Finished steps are skipped on the next run.');
    process.exit(1);
  }
  say(`\n${c(1, 'Done.')} Start a new Claude Code session (or run /reload-plugins) to load everything.`);
  say('Run `node install.mjs doctor` any time to check the setup.');
}

// ---------- Antigravity ----------
// Antigravity (agy) keeps skills, plugins, and MCP servers under ~/.gemini/config. Each manifest item can carry an
// "antigravity" block: shell steps to run, a plugin/skill name to check, and notes. Nothing here touches ~/.claude.
function agyHave() {
  const plugins = new Set();
  if (has('agy')) {
    const r = run('agy', ['plugin', 'list', '--json'], { mutating: false, quiet: true });
    try {
      for (const p of JSON.parse(r.stdout)) plugins.add(p.name || p.id);
    } catch {
      /* older agy builds may not print JSON; fall back to running the install steps */
    }
  }
  const skillDirs = [path.join(geminiDir, 'skills'), path.join(os.homedir(), '.agents', 'skills')];
  const hasSkill = (n) => skillDirs.some((d) => fs.existsSync(path.join(d, n)));
  return { plugins, hasSkill };
}

function checkMissing(a, havePlugins, hasSkill) {
  const ch = a?.check;
  if (!ch) return ['no check defined'];
  const missing = [];
  if (ch.plugin && !havePlugins.has(ch.plugin)) missing.push(`plugin:${ch.plugin}`);
  if (ch.skill && !hasSkill(ch.skill)) missing.push(ch.skill);
  if (ch.skills) {
    for (const s of ch.skills) {
      if (!hasSkill(s)) missing.push(s);
    }
  }
  return missing;
}

function runStep(step) {
  const [cmd, ...args] = step.map(sub);
  const inherit = false;
  return run(cmd, args, { inherit });
}

function importRepo({ repo, path: sub2 }) {
  const tmp = path.join(os.tmpdir(), `abc-agy-${repo.split('/').pop()}`);
  if (dryRun) {
    would(`git clone --depth 1 ${repo} ${tmp}`);
    would(`agy plugin import ${path.join(tmp, sub2)}`);
    return true;
  }
  if (!fs.existsSync(tmp) && run('git', ['clone', '--depth', '1', repo, tmp]).status !== 0) return false;
  return run('agy', ['plugin', 'import', path.join(tmp, sub2)]).status === 0;
}

function installAntigravity() {
  const plugins = manifest.plugins.filter(wanted);
  const mcps = manifest.mcpServers.filter((m) => wanted({ ...m, id: m.name }));
  const tools = manifest.tools.filter((t) => wanted({ ...t, id: t.name }));
  const needs = new Set([...mcps, ...tools].flatMap((x) => x.needs || (x.manager ? [x.manager] : [])));
  if (mcps.some((m) => m.command === 'uvx')) needs.add('uv');

  say(c(1, 'Awesome Boosted Claude installer: Antigravity target') + (dryRun ? c(36, '  (dry run, nothing will change)') : ''));
  checkPrereqs(needs, { claude: false, agy: true });
  const { plugins: havePlugins, hasSkill } = agyHave();
  const present = (a) => checkMissing(a, havePlugins, hasSkill).length === 0;

  step('Plugins and skills (Antigravity)');
  const notes = [];
  for (const p of plugins) {
    const a = p.antigravity;
    const name = idOf(p).split('@')[0];
    if (!a) {
      warn(`${name}: no Antigravity route defined in manifest.json`);
      continue;
    }
    if (a.builtin) {
      notes.push(`${name}: ${a.builtin}`);
      say(`  skip  ${name} (no plugin needed) ${a.builtin}`);
      continue;
    }
    if (present(a)) {
      ok(`${name} already installed`);
      continue;
    }
    const done = a.importRepo ? importRepo(a.importRepo) : a.steps.every((st) => runStep(st).status === 0 || dryRun);
    if (!done) continue;
    ok(`installed ${name}`);
    if (a.note) say(`        ${a.note}`);
    if (a.disableAfterInstall && p.enabledByDefault === false) {
      const r = run('agy', ['plugin', 'disable', a.check.plugin], { quiet: true });
      if (r.status === 0 || dryRun) ok(`${name} left disabled (turn it on with: agy plugin enable ${a.check.plugin})`);
      else warn(`${name}: could not disable it automatically. Run: agy plugin disable ${a.check.plugin}`);
    }
  }

  step('Command-line tools');
  for (const t of tools) {
    if (has(t.check)) ok(`${t.name} already installed`);
    else if (run('uv', ['tool', 'install', t.name]).status === 0) {
      ok(`installed ${t.name}`);
      const bin = run('uv', ['tool', 'dir', '--bin'], { mutating: false, quiet: true });
      if (bin.status === 0) addToPath(bin.stdout.trim());
    }
    const post = t.antigravity;
    if (post?.postInstall && !havePlugins.has(post.checkPlugin)) {
      if (run(post.postInstall[0], post.postInstall.slice(1)).status === 0 || dryRun) ok(`${post.checkPlugin} plugin installed. Sign in from Antigravity if it asks.`);
    }
  }

  step('MCP servers (mcp_config.json)');
  const cfgFile = sub(manifest.antigravity.mcpConfig);
  const cfg = readJson(cfgFile, {});
  cfg.mcpServers ||= {};
  let cfgChanged = false;
  for (const m of mcps) {
    if (cfg.mcpServers[m.name]) {
      ok(`${m.name} already configured`);
      continue;
    }
    const o = m.antigravity || {};
    const args = o.args || m.args;
    const launch = isWin && m.command === 'npx' ? { command: 'cmd', args: ['/c', 'npx', ...args] } : { command: m.command, args };
    cfg.mcpServers[m.name] = { ...launch, ...(o.env ? { env: o.env } : {}) };
    cfgChanged = true;
    ok(`added ${m.name}`);
  }
  if (cfgChanged) writeJson(cfgFile, cfg);

  step('Optional extras');
  for (const x of manifest.extras || []) {
    if (isSkipped({ name: x.name }) || !x.antigravityCommand) continue;
    if (havePlugins.has(x.name)) {
      ok(`${x.name} already installed`);
      continue;
    }
    if (!withExtras.has(x.name)) {
      say(`  skip  ${x.name} (opt-in). Add \`--with ${x.name}\` to install it. ${x.why}`);
      continue;
    }
    const args = [...x.antigravityCommand.slice(1), ...(unattended ? x.unattendedArgs : [])];
    if (run(x.antigravityCommand[0], args, { inherit: true, env: x.env }).status === 0 || dryRun) ok(`${x.name} installer finished`);
  }

  step('Settings (Antigravity)');
  const agyCli = path.join(os.homedir(), '.gemini', 'antigravity-cli');
  if (flag('statusline')) {
    const f = manifest.optionalFeatures.statusline;
    const settingsFile = path.join(agyCli, 'settings.json');
    const settings = readJson(settingsFile, {});
    if (!has('jq')) warn('statusline needs jq; skipping.');
    else if (settings.statusLine) ok('status line already set, leaving it alone');
    else {
      const dest = path.join(agyCli, 'statusline.sh');
      if (!dryRun) {
        fs.mkdirSync(agyCli, { recursive: true });
        fs.copyFileSync(path.join(here, f.file), dest);
      }
      settings.statusLine = { type: 'command', command: `bash ${dest.replaceAll('\\', '/')}` };
      writeJson(settingsFile, settings);
      ok('status line enabled (same script as Claude Code; Antigravity sends the same fields)');
    }
  }
  if (flag('heal-hook') && plugins.some((p) => p.id.startsWith('understand-anything@'))) {
    const f = manifest.optionalFeatures.healHook;
    const dest = path.join(geminiDir, 'hooks', 'understand-anything-heal.sh').replaceAll('\\', '/');
    const hooksFile = path.join(geminiDir, 'hooks.json');
    const hooks = readJson(hooksFile, {});
    if (hooks['abc-understand-anything-heal']) ok('heal hook already registered');
    else if (!has('sh')) warn('heal hook needs sh (on Windows install Git for Windows); skipping.');
    else {
      if (!dryRun) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(path.join(here, f.file), dest);
        fs.chmodSync(dest, 0o755);
      }
      const root = path.join(geminiDir, 'plugins', 'understand-anything').replaceAll('\\', '/');
      hooks['abc-understand-anything-heal'] = {
        SessionStart: [{ hooks: [{ type: 'command', command: `sh -c 'UA_PLUGIN_ROOT="${root}" sh "${dest}"; echo "{}"'`, timeout: 10 }] }],
      };
      writeJson(hooksFile, hooks);
      ok('heal hook registered');
    }
  }
  if (!flag('statusline') && !flag('heal-hook')) ok('no optional settings requested');

  if (notes.length) {
    step('Notes');
    notes.forEach((n) => say(`  ${n}`));
  }
  if (failures.length) {
    say(`\n${c(31, `${failures.length} step(s) failed:`)}`);
    for (const f of failures) say(`  - ${f}`);
    say('Fix the cause (see the messages above) and re-run. Finished steps are skipped on the next run.');
    process.exit(1);
  }
  say(`\n${c(1, 'Done.')} Start a new Antigravity session to load everything. Run \`node install.mjs doctor --target antigravity\` to check.`);
}

function install() {
  if (toClaude) installClaude();
  if (toAgy) installAntigravity();
}

// ---------- enable-engineering ----------
function enableEngineering() {
  if (toAgy) {
    // Antigravity turns plugins on and off globally, not per repository, so this enables them everywhere.
    for (const id of manifest.engineeringPluginsForRepos) {
      const name = id.split('@')[0];
      const a = manifest.plugins.find((p) => p.id === id)?.antigravity;
      const pluginName = a?.check?.plugin || name;
      if (run('agy', ['plugin', 'enable', pluginName]).status === 0 || dryRun) ok(`enabled ${pluginName}`);
    }
    say('Antigravity has no per-repository switch for these plugins, so they are now on everywhere. Turn one off with: agy plugin disable <name>');
    if (!toClaude) return;
  }
  const dir = path.resolve(rest.find((a) => !a.startsWith('--')) || '.');
  const file = path.join(dir, '.claude', 'settings.local.json');
  const data = readJson(file, {});
  data.enabledPlugins ||= {};
  for (const id of manifest.engineeringPluginsForRepos) data.enabledPlugins[id] = true;
  writeJson(file, data);
  say(`Engineering plugins enabled for ${dir}`);
  say('Open Claude Code there and run /reload-plugins. Remove the entries from .claude/settings.local.json to turn them off again.');
}

// ---------- doctor ----------
function doctorAntigravity() {
  addToPath(path.join(os.homedir(), '.local', 'bin'));
  if (has('uv')) {
    const bin = run('uv', ['tool', 'dir', '--bin'], { mutating: false, quiet: true });
    if (bin.status === 0) addToPath(bin.stdout.trim());
  }
  say(c(1, 'ABC doctor: Antigravity'));
  if (!has('agy')) return bad(`agy not found. ${manifest.antigravity.installHelp}`);
  ok('agy found');
  const { plugins: have, hasSkill } = agyHave();
  step('Plugins and skills');
  for (const p of manifest.plugins) {
    const a = p.antigravity;
    const name = idOf(p).split('@')[0];
    if (!a || a.builtin) continue;
    const missing = checkMissing(a, have, hasSkill);
    if (missing.length === 0) ok(name);
    else bad(`${name} not found (missing: ${missing.join(', ')})`);
  }
  step('MCP servers');
  const cfg = readJson(sub(manifest.antigravity.mcpConfig), {});
  for (const m of manifest.mcpServers) (cfg.mcpServers?.[m.name] ? ok : bad)(`${m.name}${cfg.mcpServers?.[m.name] ? '' : ' not configured'}`);
  step('Tools');
  for (const t of manifest.tools) {
    (has(t.check) ? ok : bad)(`${t.name}${has(t.check) ? '' : ' not found'}`);
    if (t.antigravity?.checkPlugin) {
      const hasPlugin = have.has(t.antigravity.checkPlugin);
      (hasPlugin ? ok : bad)(`${t.antigravity.checkPlugin} plugin${hasPlugin ? '' : ' not found'}`);
    }
  }
}

function doctor() {
  if (toAgy) doctorAntigravity();
  if (!toClaude) return;
  addToPath(path.join(os.homedir(), '.local', 'bin'));
  say(c(1, 'ABC doctor'));
  for (const [name, args] of [['claude', ['--version']], ['git', ['--version']], ['node', ['--version']], ['uv', ['--version']]]) {
    const r = has(name) ? run(name, args, { mutating: false, quiet: true }) : null;
    r?.status === 0 ? ok(`${name} ${r.stdout.trim()}`) : bad(`${name} not found`);
  }
  if (!has('claude')) return;
  const installed = new Map(json('claude', ['plugin', 'list', '--json']).map((p) => [p.id, p]));
  step('Plugins');
  for (const p of manifest.plugins) {
    const i = installed.get(p.id);
    if (!i) bad(`${p.id} not installed`);
    else ok(`${p.id} ${i.version}${i.enabled ? '' : ' (disabled globally)'}`);
  }
  step('MCP servers');
  for (const m of manifest.mcpServers) {
    run('claude', ['mcp', 'get', m.name], { mutating: false, quiet: true }).status === 0 ? ok(m.name) : bad(`${m.name} not configured`);
  }
  step('Tools');
  for (const t of manifest.tools) (has(t.check) ? ok : bad)(`${t.name}${has(t.check) ? '' : ' not found'}`);
}

const commands = { install, 'enable-engineering': enableEngineering, doctor };
if (commands[command]) {
  commands[command]();
  if (command === 'doctor' && badCount) process.exitCode = 1;
}
else {
  say(`Unknown command "${command}". Use: install | enable-engineering [repo] | doctor`);
  process.exit(2);
}
