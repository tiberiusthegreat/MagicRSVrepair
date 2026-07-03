import { createServer } from "node:http";
import { mkdir, readFile, stat } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { repairRsv, getDefaultOutputDir, getUntruncPath } from "./scripts/repair-rsv.js";
import { scanFolder } from "./scripts/scan-folder.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const port = Number(process.env.PORT || 5177);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8"
};

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let body = "";
  for await (const chunk of req) body += chunk;
  return body ? JSON.parse(body) : {};
}

async function exists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://localhost:${port}`);
  const requested = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = path.normalize(requested).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(publicDir, safePath);

  try {
    const file = await readFile(filePath);
    res.writeHead(200, { "content-type": contentTypes[path.extname(filePath)] || "application/octet-stream" });
    res.end(file);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);

    if (req.method === "GET" && url.pathname === "/api/status") {
      const untruncPath = getUntruncPath(__dirname);
      sendJson(res, 200, {
        ok: await exists(untruncPath),
        untruncPath,
        defaultOutputDir: getDefaultOutputDir(__dirname)
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/repair") {
      const body = await readJson(req);
      const logDir = getDefaultOutputDir(__dirname);
      await mkdir(logDir, { recursive: true });
      const logPath = path.join(logDir, `repair-${Date.now()}.log`);
      const logStream = createWriteStream(logPath, { flags: "a" });
      try {
        const result = await repairRsv({
          appDir: __dirname,
          referencePath: body.referencePath,
          damagedPath: body.damagedPath,
          outputDir: body.outputDir || getDefaultOutputDir(__dirname),
          sonyRsvMode: body.sonyRsvMode !== false,
          verbose: Boolean(body.verbose),
          log(line) {
            logStream.write(`${line}\n`);
          }
        });
        sendJson(res, 200, { ...result, logPath });
      } finally {
        logStream.end();
      }
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/scan") {
      const body = await readJson(req);
      sendJson(res, 200, await scanFolder(body.folderPath));
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/repair-batch") {
      const body = await readJson(req);
      const jobs = Array.isArray(body.jobs) ? body.jobs : [];
      const results = [];

      for (const job of jobs) {
        const logDir = getDefaultOutputDir(__dirname);
        await mkdir(logDir, { recursive: true });
        const logPath = path.join(logDir, `repair-${Date.now()}-${results.length + 1}.log`);
        const logStream = createWriteStream(logPath, { flags: "a" });
        try {
          const result = await repairRsv({
            appDir: __dirname,
            referencePath: job.referencePath,
            damagedPath: job.damagedPath,
            outputDir: body.outputDir || getDefaultOutputDir(__dirname),
            sonyRsvMode: body.sonyRsvMode !== false,
            verbose: Boolean(body.verbose),
            log(line) {
              logStream.write(`${line}\n`);
            }
          });
          results.push({ ok: true, damagedPath: job.damagedPath, ...result, logPath });
        } catch (error) {
          results.push({ ok: false, damagedPath: job.damagedPath, error: error.message, logPath });
        } finally {
          logStream.end();
        }
      }

      sendJson(res, 200, { ok: results.every((result) => result.ok), results });
      return;
    }

    await serveStatic(req, res);
  } catch (error) {
    sendJson(res, 400, { ok: false, error: error.message });
  }
});

server.listen(port, () => {
  console.log(`MagicRSVrepair running at http://localhost:${port}`);
});
