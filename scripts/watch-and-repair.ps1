param(
  [Parameter(Mandatory = $true)]
  [string]$Folder,

  [Parameter(Mandatory = $true)]
  [string]$DamagedName,

  [Parameter(Mandatory = $true)]
  [string]$ReferenceName,

  [string]$OutputDir,
  [int]$IntervalSeconds = 60,
  [int]$StableChecks = 3
)

$ErrorActionPreference = "Stop"

$appDir = Split-Path -Parent $PSScriptRoot
$damagedPath = Join-Path $Folder $DamagedName
$referencePath = Join-Path $Folder $ReferenceName

if (-not $OutputDir) {
  $OutputDir = Join-Path $Folder "RSV Repaired"
}

function Test-ExclusiveRead($Path) {
  try {
    $stream = [System.IO.File]::Open($Path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::None)
    $stream.Close()
    return $true
  } catch {
    return $false
  }
}

function Wait-ForStableFile($Path, $Label) {
  Write-Host "Waiting for $Label`: $Path"
  $stableCount = 0
  $lastLength = $null
  $lastWrite = $null

  while ($stableCount -lt $StableChecks) {
    if (-not (Test-Path -LiteralPath $Path)) {
      $stableCount = 0
      Write-Host "$(Get-Date -Format 'HH:mm:ss') $Label not present yet."
      Start-Sleep -Seconds $IntervalSeconds
      continue
    }

    $item = Get-Item -LiteralPath $Path
    $isUnlocked = Test-ExclusiveRead -Path $Path
    $isSame = $lastLength -eq $item.Length -and $lastWrite -eq $item.LastWriteTimeUtc

    if ($isSame -and $isUnlocked) {
      $stableCount += 1
    } else {
      $stableCount = 0
    }

    $lastLength = $item.Length
    $lastWrite = $item.LastWriteTimeUtc
    Write-Host "$(Get-Date -Format 'HH:mm:ss') $Label size=$($item.Length) unlocked=$isUnlocked stable=$stableCount/$StableChecks"
    Start-Sleep -Seconds $IntervalSeconds
  }
}

Wait-ForStableFile -Path $referencePath -Label "reference"
Wait-ForStableFile -Path $damagedPath -Label "damaged RSV"

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
Write-Host "Starting repair..."
Push-Location $appDir
try {
  npm run repair -- --reference $referencePath --damaged $damagedPath --output $OutputDir
} finally {
  Pop-Location
}
