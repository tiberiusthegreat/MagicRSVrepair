import { readdir, stat } from "node:fs/promises";
import path from "node:path";

function normalizeExt(filePath) {
  return path.extname(filePath).toLowerCase();
}

function nameNumber(filePath) {
  const match = path.basename(filePath, path.extname(filePath)).match(/(\d+)$/);
  return match ? Number(match[1]) : null;
}

function scoreReference(rsv, mp4) {
  const rsvNumber = nameNumber(rsv.path);
  const mp4Number = nameNumber(mp4.path);
  const timeDelta = Math.abs(rsv.mtimeMs - mp4.mtimeMs);

  if (rsvNumber !== null && mp4Number !== null && mp4Number < rsvNumber) {
    return (rsvNumber - mp4Number) * 1000;
  }

  if (rsvNumber !== null && mp4Number !== null) {
    return 500000 + Math.abs(rsvNumber - mp4Number) * 1000 + timeDelta / 1000;
  }

  return 1000000 + timeDelta / 1000;
}

function bestReference(rsv, mp4s) {
  if (mp4s.length === 0) return null;
  return [...mp4s].sort((a, b) => scoreReference(rsv, a) - scoreReference(rsv, b))[0];
}

export async function scanFolder(folderPath) {
  if (!folderPath || typeof folderPath !== "string") {
    throw new Error("Folder path is required.");
  }

  const folder = path.resolve(folderPath.trim());
  const folderInfo = await stat(folder).catch(() => null);
  if (!folderInfo?.isDirectory()) {
    throw new Error(`Folder was not found: ${folder}`);
  }

  const entries = await readdir(folder, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const filePath = path.join(folder, entry.name);
    const info = await stat(filePath);
    files.push({
      name: entry.name,
      path: filePath,
      ext: normalizeExt(entry.name),
      bytes: info.size,
      mtimeMs: info.mtimeMs,
      lastModified: info.mtime.toISOString()
    });
  }

  const mp4s = files.filter((file) => file.ext === ".mp4");
  const rsvs = files.filter((file) => file.ext === ".rsv");

  return {
    ok: true,
    folder,
    mp4Count: mp4s.length,
    rsvCount: rsvs.length,
    clips: rsvs.map((rsv) => {
      const reference = bestReference(rsv, mp4s);
      return {
        ...rsv,
        suggestedReferencePath: reference?.path || "",
        suggestedReferenceName: reference?.name || "",
        suggestionReason: reference
          ? "Nearest same-folder MP4 by clip number/date. Confirm camera settings match before repair."
          : "No same-folder MP4 found. Add a matching reference manually."
      };
    })
  };
}
