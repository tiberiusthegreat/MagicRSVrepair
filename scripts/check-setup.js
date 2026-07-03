import { stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { getDefaultOutputDir, getUntruncPath } from "./repair-rsv.js";

async function exists(filePath) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

const untruncPath = getUntruncPath();
console.log(`untrunc: ${untruncPath}`);
console.log(`output: ${getDefaultOutputDir()}`);

if (!(await exists(untruncPath))) {
  console.error("Missing untrunc.exe. Run scripts\\install-untrunc.ps1.");
  process.exit(1);
}

const result = spawnSync(untruncPath, ["-h"], { encoding: "utf8", windowsHide: true });
const help = `${result.stdout}${result.stderr}`;
if (!help.includes("-rsv-ben")) {
  console.error("This untrunc build does not advertise Sony RSV support.");
  process.exit(1);
}

console.log("Setup OK. Sony RSV mode is available.");
