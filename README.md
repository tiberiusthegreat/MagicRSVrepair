# MagicRSVrepair

MagicRSVrepair is a local Windows app for repairing Sony `.RSV` recovery clips from cameras such as the FX30/FX3. It wraps `untrunc` Sony RSV recovery mode in a simple browser UI, with folder scanning, batch repair, and a watcher for card transfers that are still copying.

## What it does

- Repairs a damaged Sony `.RSV` using a healthy `.MP4` reference from the same camera settings.
- Scans a camera clip folder and suggests the nearest same-folder `.MP4` reference.
- Repairs checked clips in a batch.
- Waits for in-progress transfers to become stable/unlocked before repairing.
- Writes repaired `_fixed.mp4` files to a separate output folder.

## Requirements

- Windows
- Node.js 20 or newer
- PowerShell
- A healthy reference `.MP4` from the same camera/settings as the damaged `.RSV`

## Setup

Install the external `untrunc` Windows binary:

```powershell
.\scripts\install-untrunc.ps1
```

Check setup:

```powershell
npm run check
```

## Run the app

```powershell
npm start
```

Then open:

```text
http://localhost:5177
```

Or double-click:

```text
start-MagicRSVrepair.bat
```

## Repair from the command line

```powershell
npm run repair -- --reference "E:\Card 3\A0110344.MP4" --damaged "E:\Card 3\A0110345.RSV" --output "E:\Card 3\RSV Repaired"
```

## Watch a transfer, then repair

```powershell
.\scripts\watch-and-repair.ps1 -Folder "E:\Card 3" -ReferenceName "A0110344.MP4" -DamagedName "A0110345.RSV"
```

## Important notes

Use a reference clip with the same codec, resolution, frame rate, bit depth, and audio settings. The nearest filename is only a suggestion.

Original `.RSV` files are never modified.

## Third-party tool

This app downloads and runs `anthwlock/untrunc`, which is licensed under GPLv2. The downloaded `untrunc` binaries are not committed to this repository.
