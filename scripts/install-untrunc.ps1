$ErrorActionPreference = "Stop"

$appDir = Split-Path -Parent $PSScriptRoot
$toolsDir = Join-Path $appDir "tools"
$zipPath = Join-Path $toolsDir "untrunc_x64.zip"
$extractDir = Join-Path $toolsDir "untrunc"
$url = "https://github.com/anthwlock/untrunc/releases/download/latest/untrunc_x64.zip"

New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null
Write-Host "Downloading Windows x64 untrunc..."
Invoke-WebRequest -Uri $url -OutFile $zipPath

if (Test-Path -LiteralPath $extractDir) {
  Remove-Item -LiteralPath $extractDir -Recurse -Force
}

Expand-Archive -LiteralPath $zipPath -DestinationPath $extractDir -Force
Write-Host "Installed to $extractDir"
