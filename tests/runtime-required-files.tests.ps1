[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$windowsRoot = Join-Path (Split-Path -Parent $PSScriptRoot) 'windows'
$commonPath = Join-Path $windowsRoot 'scripts\common-windows.ps1'
. $commonPath
. (Join-Path $windowsRoot 'scripts\theme-windows.ps1')

# Only the source-file gate is under test. Reaching tree validation means the
# installer missed the injector's mandatory theme-preferences import.
function Assert-DreamSkinRuntimeTree { throw 'Runtime tree validation was reached before the missing import was rejected.' }

$fixture = Join-Path ([System.IO.Path]::GetTempPath()) ('dreamskin-required-' + [guid]::NewGuid().ToString('N'))
$source = Join-Path $fixture 'source'
$state = Join-Path $fixture 'state'
New-Item -ItemType Directory -Path $source -Force | Out-Null
try {
  [System.IO.File]::WriteAllText((Join-Path $source 'VERSION'), 'test')
  $common = [System.IO.File]::ReadAllText($commonPath)
  $requiredBlock = [regex]::Match($common, '(?s)\$required\s*=\s*@\((.*?)\)')
  if (-not $requiredBlock.Success) { throw 'Could not construct the isolated runtime source fixture.' }
  $requiredPaths = [regex]::Matches($requiredBlock.Groups[1].Value, "'([^']+)'")
  foreach ($match in $requiredPaths) {
    $relative = $match.Groups[1].Value
    if ($relative -ceq 'assets\theme-preferences.mjs') { continue }
    $path = Join-Path $source $relative
    New-Item -ItemType Directory -Path (Split-Path -Parent $path) -Force | Out-Null
    [System.IO.File]::WriteAllBytes($path, [byte[]]@())
  }
  try {
    $null = Install-DreamSkinRuntimeEngine -SkillRoot $source -StateRoot $state
    throw 'The installer accepted a source missing the injector theme-preferences module.'
  } catch {
    if ($_.Exception.Message -cne 'Dream Skin runtime source is incomplete: assets\theme-preferences.mjs') {
      throw
    }
  }
  if (Test-Path -LiteralPath $state) {
    throw 'The source preflight changed state before rejecting the missing import.'
  }
} finally {
  if (Test-Path -LiteralPath $fixture -PathType Container) {
    Remove-Item -LiteralPath $fixture -Recurse -Force
  }
}

Write-Host 'PASS: missing theme-preferences import is rejected before engine installation.'
