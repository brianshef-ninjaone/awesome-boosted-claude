# Awesome Boosted Claude bootstrap for Windows (PowerShell 5.1 or 7+).
#
#   irm https://raw.githubusercontent.com/brianshef-ninjaone/awesome-boosted-claude/main/install.ps1 | iex
#
# `irm | iex` cannot take arguments, so options go through environment variables:
#   $env:ABC_YES = '1'; $env:ABC_ARGS = '--teams research,design'; irm <url> | iex
# When you run the file directly you can pass flags normally: .\install.ps1 --yes --teams research
#
# Installs what is missing (git, Node, uv, Claude Code) with winget or the official installers,
# then hands off to install.mjs, which reads manifest.json. Every install asks first unless --yes.

$ErrorActionPreference = 'Stop'

$Repo = if ($env:ABC_REPO) { $env:ABC_REPO } else { 'brianshef-ninjaone/awesome-boosted-claude' }
$HomeDir = if ($env:ABC_HOME) { $env:ABC_HOME } else { Join-Path $HOME '.awesome-boosted-claude' }
$NodeMin = [version]'22.23.4'

$passthru = @($args) + @(($env:ABC_ARGS -split '\s+') | Where-Object { $_ })
$AssumeYes = [bool]$env:ABC_YES -or ($passthru -contains '--yes')
$Target = 'claude'
$ti = [array]::IndexOf($passthru, '--target')
if ($ti -ge 0 -and $ti + 1 -lt $passthru.Count) { $Target = $passthru[$ti + 1] }

function Say($m) { Write-Host "`n$m" -ForegroundColor White }
function Note($m) { Write-Host "  $m" }
function Die($m) { Write-Host "Error: $m" -ForegroundColor Red; exit 1 }
function Have($n) { [bool](Get-Command $n -ErrorAction SilentlyContinue) }
function Confirm($q) {
  if ($AssumeYes) { return $true }
  $r = Read-Host "  $q [y/N]"
  return ($r -match '^(y|yes)$')
}
function RefreshPath {
  $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
  $user = [Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$machine;$user;$HOME\.local\bin"
}
function NodeOk {
  if (-not (Have node)) { return $false }
  $v = [version]((node --version) -replace '^v', '')
  return $v -ge $NodeMin
}
function WingetInstall($id) {
  if (-not (Have winget)) { Die "winget is not available. Install $id manually, then re-run." }
  winget install --id $id -e --accept-package-agreements --accept-source-agreements
  RefreshPath
}

Say 'Awesome Boosted Claude'
Note "This will check for git, Node $NodeMin+, uv, and Claude Code (or the Antigravity CLI with --target), install what is missing,"
Note 'then install the plugins, MCP servers, and tools listed in manifest.json.'
RefreshPath

if (-not (Have git)) {
  Say 'git is missing'
  if (-not (Confirm 'Install Git for Windows with winget?')) { Die 'git is required.' }
  WingetInstall 'Git.Git'
  if (-not (Have git)) { Die 'git installed but is not on PATH. Open a new terminal and re-run.' }
}

if (-not (NodeOk)) {
  Say "Node $NodeMin+ is missing or too old"
  if (-not (Confirm 'Install Node.js LTS with winget?')) { Die 'Node is required.' }
  WingetInstall 'OpenJS.NodeJS.LTS'
  if (-not (NodeOk)) { Die "Node installed but $NodeMin+ is not on PATH. Open a new terminal and re-run." }
}

if (-not (Have uv)) {
  Say 'uv is missing'
  if (-not (Confirm 'Install uv (Python tool manager) from astral.sh?')) { Die 'uv is required.' }
  Invoke-RestMethod https://astral.sh/uv/install.ps1 | Invoke-Expression
  RefreshPath
  if (-not (Have uv)) { Die 'uv installed but is not on PATH. Open a new terminal and re-run.' }
}

if ($Target -ne 'claude' -and -not (Have agy)) {
  Say 'The Antigravity CLI (agy) is missing'
  if (-not (Confirm "Install it with Google's official installer?")) { Die "The Antigravity CLI is required for --target $Target." }
  Invoke-RestMethod https://antigravity.google/cli/install.ps1 | Invoke-Expression
  RefreshPath
  if (-not (Have agy)) { Die 'agy installed but is not on PATH. Open a new terminal and re-run.' }
}

if ($Target -ne 'antigravity' -and -not (Have claude)) {
  Say 'Claude Code is missing'
  if (-not (Confirm 'Install Claude Code with the official installer?')) { Die 'Claude Code is required.' }
  Invoke-RestMethod https://claude.ai/install.ps1 | Invoke-Expression
  RefreshPath
  if (-not (Have claude)) { Die 'Claude Code installed but is not on PATH. Open a new terminal and re-run.' }
}

# Use the local checkout if this file lives next to install.mjs; otherwise clone or update.
$srcDir = $null
if ($PSScriptRoot -and (Test-Path (Join-Path $PSScriptRoot 'install.mjs'))) {
  $srcDir = $PSScriptRoot
} elseif (Test-Path (Join-Path $HomeDir '.git')) {
  Say "Updating $HomeDir"
  git -C $HomeDir pull --ff-only
  $srcDir = $HomeDir
} else {
  Say "Downloading $Repo to $HomeDir"
  git clone --depth 1 "https://github.com/$Repo.git" $HomeDir
  $srcDir = $HomeDir
}

& node (Join-Path $srcDir 'install.mjs') install @passthru
exit $LASTEXITCODE
