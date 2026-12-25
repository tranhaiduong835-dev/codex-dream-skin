[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
. (Join-Path (Split-Path -Parent $PSScriptRoot) 'windows\scripts\common-windows.ps1')

# Stub only the OS trust result. The production gate and its pre-execution
# ordering remain real; no Node executable or Codex installation is started.
$script:signatureFixture = $null
$script:nativeProbeCalled = $false
function Get-AuthenticodeSignature {
  [CmdletBinding()]
  param([Parameter(Mandatory = $true)][string]$LiteralPath)
  return $script:signatureFixture
}
function Invoke-DreamSkinNative {
  param([string]$FilePath, [string[]]$ArgumentList, [switch]$DiscardStderr)
  $script:nativeProbeCalled = $true
  throw 'The untrusted runtime was executed.'
}

$script:signatureFixture = [pscustomobject]@{
  Status = 'UnknownError'
  StatusMessage = 'A certificate chain terminated in an untrusted root.'
  SignerCertificate = [pscustomobject]@{ Subject = 'CN=OpenJS Foundation, O=OpenJS Foundation' }
}
try {
  $null = Get-DreamSkinValidatedNodeRuntime -Path $PSCommandPath
  throw 'UnknownError was accepted.'
} catch {
  $message = $_.Exception.Message
  if ($message -notmatch 'not validly signed' -or
    $message -notmatch 'UnknownError' -or
    $message -notmatch [regex]::Escape($script:signatureFixture.StatusMessage) -or
    $message -notmatch 'CN=OpenJS Foundation' -or
    $script:nativeProbeCalled) {
    throw "UnknownError diagnostics or the pre-execution trust gate failed: $message"
  }
}

$script:signatureFixture = [pscustomobject]@{
  Status = 'NotSigned'
  StatusMessage = 'The file is not digitally signed.'
  SignerCertificate = $null
}
try {
  $null = Get-DreamSkinValidatedNodeRuntime -Path $PSCommandPath
  throw 'NotSigned was accepted.'
} catch {
  if ($_.Exception.Message -notmatch 'not validly signed' -or
    $_.Exception.Message -notmatch 'NotSigned' -or $script:nativeProbeCalled) {
    throw
  }
}

Write-Host 'PASS: indeterminate and unsigned Node signatures remain blocked before execution.'
