#!/usr/bin/env node
// Awesome Boosted Claude (ABC) installer.
// Cross-platform (Windows, macOS, Linux). No npm dependencies.
// Reads manifest.json and drives the real `claude` CLI so every step is the same
// command you could type by hand.
//
// Usage:
//   node install.mjs [install] [--dry-run] [--yes] [--teams research,design,engineering,aws]
//                    [--skip id,id] [--statusline] [--heal-hook]
//   node install.mjs enable-engineering [repo-dir]
//   node install.mjs doctor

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
const bad = (s) => say(`  ${c(31, 'fail')}  ${s}`);

// ---------- process helpers ----------
const failures = [];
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
    bad(`${shown}\n${(r.stderr || r.stdout || r.error?.message || '').trim().split('\n').slice(-6).join('\n')}`);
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
function checkPrereqs(needs) {
  step('Checking prerequisites');
  let allGood = true;
  const need = (name, present, hint) => {
    if (present) return ok(name);
    allGood = false;
    bad(`${name} is missing. ${hint}`);
  };

  need('claude', has('claude'), 'Run the bootstrap script (install.sh or install.ps1), or see https://code.claude.com/docs/en/setup');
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
function install() {
  const plugins = manifest.plugins.filter(wanted);
  const mcps = manifest.mcpServers.filter((m) => wanted({ ...m, id: m.name }));
  const tools = manifest.tools.filter((t) => wanted({ ...t, id: t.name }));
  const needs = new Set([...mcps, ...tools].flatMap((x) => x.needs || (x.manager ? [x.manager] : [])));
  if (mcps.some((m) => m.command === 'uvx')) needs.add('uv');

  say(c(1, 'Awesome Boosted Claude installer') + (dryRun ? c(36, '  (dry run, nothing will change)') : ''));
  checkPrereqs(needs);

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

// ---------- enable-engineering ----------
function enableEngineering() {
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
function doctor() {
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
if (commands[command]) commands[command]();
else {
  say(`Unknown command "${command}". Use: install | enable-engineering [repo] | doctor`);
  process.exit(2);
}
