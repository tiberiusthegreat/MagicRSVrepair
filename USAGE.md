# MagicRSVrepair

## Start

Double-click `start-MagicRSVrepair.bat`, or run:

```powershell
npm start
```

Open:

```text
http://localhost:5177
```

## Repair A Clip

Use a healthy reference clip from the same Sony camera settings whenever possible:

- same camera
- same codec
- same resolution
- same frame rate
- same audio settings

Fill in:

- `Healthy reference MP4`: a normal playable `.MP4`
- `Damaged RSV`: the corrupted `.RSV`
- `Output folder`: where the repaired `.mp4` should be written

Leave `Sony RSV mode` enabled for FX30 `.RSV` files.

The app checks that the reference and damaged files are not still changing before repair starts. If a card transfer is still running, wait for it to finish and run repair again.

## Repair A Folder

Use `Clip folder` when you have multiple `.RSV` files in one camera folder.

1. Paste the folder path, for example `E:\Project\M4ROOT\CLIP`.
2. Click `Scan Folder`.
3. Check the suggested reference for each `.RSV`.
4. Edit the reference path if the suggested `.MP4` is not from the same camera settings.
5. Click `Repair Checked`.

The reference suggestion is only a convenience. It chooses the nearest same-folder `.MP4` by clip number/date, but a matching codec/resolution/frame rate matters more than the nearest filename.

## Command Line

```powershell
npm run repair -- --reference "D:\M4ROOT\CLIP\GOOD.MP4" --damaged "D:\M4ROOT\CLIP\BAD.RSV"
```

Optional output folder:

```powershell
npm run repair -- --reference "D:\M4ROOT\CLIP\GOOD.MP4" --damaged "D:\M4ROOT\CLIP\BAD.RSV" --output "C:\Recovered"
```

Folder scan API for testing:

```powershell
Invoke-RestMethod -Uri "http://localhost:5177/api/scan" -Method Post -ContentType "application/json" -Body '{"folderPath":"D:\M4ROOT\CLIP"}'
```

## Watch A Transfer

Use the watcher when a card copy is still running. It waits for the reference and damaged file to exist, stay stable, and become unlocked before repair starts.

```powershell
.\scripts\watch-and-repair.ps1 -Folder "E:\2026\7 - July\1 - family interview day - july 2\Card 3" -ReferenceName "A0110344.MP4" -DamagedName "A0110345.RSV"
```

By default it writes to a `RSV Repaired` folder inside the card-copy folder.

## Setup Check

```powershell
npm run check
```

## Notes

This app uses the Windows x64 build of `anthwlock/untrunc` with its Sony RSV recovery mode. It never modifies the damaged clip. It writes a new `_fixed.mp4` file to the output folder.

Known limitation: reports from the `untrunc` project indicate Sony FX3/FX30 H.264 XAVC files are more likely to repair successfully than XAVC HS 4K H.265 files.
