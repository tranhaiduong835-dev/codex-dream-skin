$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot
. (Join-Path $repositoryRoot 'windows\scripts\common-windows.ps1')
. (Join-Path $repositoryRoot 'windows\scripts\theme-windows.ps1')

$stateRoot = Join-Path $env:LOCALAPPDATA 'CodexDreamSkin'
Assert-DreamSkinNoReparseComponents -Path $stateRoot
Assert-DreamSkinNoReparseComponents -Path (Join-Path $stateRoot 'state.json')

& (Join-Path $repositoryRoot 'windows\scripts\verify-dream-skin.ps1')
exit $LASTEXITCODE
