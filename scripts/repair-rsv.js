import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultAppDir = path.resolve(scriptDir, "..");

export function getDefaultOutputDir(appDir = defaultAppDir) {
  return path.join(appDir, "repaired");
}

export function getUntruncPath(appDir = defaultAppDir) {
  return path.join(appDir, "tools", "untrunc", "untrunc_x64", "untrunc.exe");
}

async function requireFile(filePath, label) {
  if (!filePath || typeof filePath !== "string") {
    throw new Error(`${label} path is required.`);
  }

  const resolved = path.resolve(filePath.trim());
  const info = await stat(resolved).catch(() => null);
  if (!info?.isFile()) {
    throw new Error(`${label} file was not found: ${resolved}`);
  }
  return resolved;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requireStableFile(filePath, label, log) {
  const first = await stat(filePath);
  log(`Checking ${label.toLowerCase()} file is not still copying...`);
  await sleep(3000);
  const second = await stat(filePath);
  if (first.size !== second.size || first.mtimeMs !== second.mtimeMs) {
    throw new Error(`${label} file is still changing. Wait for the transfer to finish, then run repair again: ${filePath}`);
  }
  log(`${label} size is stable: ${second.size} bytes`);
}

async function requireTool(appDir) {
  const toolPath = getUntruncPath(appDir);
  const info = await stat(toolPath).catch(() => null);
  if (!info?.isFile()) {
    throw new Error(`untrunc.exe was not found. Run scripts\\install-untrunc.ps1 first. Expected: ${toolPath}`);
  }
  return toolPath;
}

function buildOutputPath(outputDir, damagedPath) {
  const parsed = path.parse(damagedPath);
  return path.join(path.resolve(outputDir), `${parsed.name}_fixed.mp4`);
}

function runProcess(command, args, cwd, log) {
  return new Promise((resolve, reject) => {
    log(`> "${command}" ${args.map((arg) => `"${arg}"`).join(" ")}`);
    const child = spawn(command, args, { cwd, windowsHide: true });
    let output = "";

    child.stdout.on("data", (data) => {
      const text = data.toString();
      output += text;
      text.trimEnd().split(/\r?\n/).filter(Boolean).forEach(log);
    });

    child.stderr.on("data", (data) => {
      const text = data.toString();
      output += text;
      text.trimEnd().split(/\r?\n/).filter(Boolean).forEach(log);
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve(output);
      } else {
        reject(new Error(`Repair command exited with code ${code}.\n${output.trim()}`));
      }
    });
  });
}

export async function repairRsv({
  appDir = defaultAppDir,
  referencePath,
  damagedPath,
  outputDir = getDefaultOutputDir(appDir),
  sonyRsvMode = true,
  verbose = false,
  log = console.log
}) {
  const toolPath = await requireTool(appDir);
  log(`Reference: ${referencePath || "(missing)"}`);
  log(`Damaged: ${damagedPath || "(missing)"}`);
  const reference = await requireFile(referencePath, "Reference");
  const damaged = await requireFile(damagedPath, "Damaged");
  await requireStableFile(reference, "Reference", log);
  await requireStableFile(damaged, "Damaged", log);
  const resolvedOutputDir = path.resolve(outputDir);
  await mkdir(resolvedOutputDir, { recursive: true });

  const outputPath = buildOutputPath(resolvedOutputDir, damaged);
  const args = ["-n", "-dst", outputPath];
  if (sonyRsvMode) args.push("-rsv-ben");
  if (verbose) args.push("-v");
  args.push(reference, damaged);

  log(`Resolved reference: ${reference}`);
  log(`Resolved damaged: ${damaged}`);
  log(`Output: ${outputPath}`);
  await runProcess(toolPath, args, path.dirname(toolPath), log);

  const repaired = await stat(outputPath).catch(() => null);
  if (!repaired?.isFile() || repaired.size === 0) {
    throw new Error(`Repair finished but no non-empty output was created at: ${outputPath}`);
  }

  return {
    ok: true,
    outputPath,
    bytes: repaired.size
  };
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      parsed[key] = true;
    } else {
      parsed[key] = next;
      index += 1;
    }
  }
  return parsed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  repairRsv({
    referencePath: args.reference,
    damagedPath: args.damaged,
    outputDir: args.output || getDefaultOutputDir(),
    sonyRsvMode: args["no-rsv-mode"] !== true,
    verbose: Boolean(args.verbose)
  }).then((result) => {
    console.log(`Repaired file: ${result.outputPath}`);
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
