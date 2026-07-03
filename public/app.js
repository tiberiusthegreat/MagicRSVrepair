const log = document.querySelector("#log");
const outputDir = document.querySelector("#outputDir");
const referencePath = document.querySelector("#referencePath");
const damagedPath = document.querySelector("#damagedPath");
const sonyRsvMode = document.querySelector("#sonyRsvMode");
const verbose = document.querySelector("#verbose");
const folderPath = document.querySelector("#folderPath");
const queue = document.querySelector("#queue");
const checkButton = document.querySelector("#checkButton");
const scanButton = document.querySelector("#scanButton");
const batchButton = document.querySelector("#batchButton");
const repairButton = document.querySelector("#repairButton");
let scannedClips = [];

function writeLog(message) {
  log.textContent = message;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function requestJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || "Request failed.");
  }
  return body;
}

async function checkSetup() {
  writeLog("Checking setup...");
  const status = await requestJson("/api/status");
  outputDir.value ||= status.defaultOutputDir;
  writeLog(status.ok
    ? `Setup OK.\nuntrunc: ${status.untruncPath}\noutput: ${status.defaultOutputDir}`
    : `Missing untrunc.exe.\nExpected: ${status.untruncPath}\nRun scripts\\install-untrunc.ps1.`);
}

async function repair() {
  repairButton.disabled = true;
  writeLog("Repair running. Large clips can take a while...");
  try {
    const result = await requestJson("/api/repair", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        referencePath: referencePath.value,
        damagedPath: damagedPath.value,
        outputDir: outputDir.value,
        sonyRsvMode: sonyRsvMode.checked,
        verbose: verbose.checked
      })
    });
    writeLog(`Repair finished.\nOutput: ${result.outputPath}\nSize: ${result.bytes} bytes\nLog: ${result.logPath}`);
  } catch (error) {
    writeLog(error.message);
  } finally {
    repairButton.disabled = false;
  }
}

function renderQueue(clips) {
  scannedClips = clips;
  if (clips.length === 0) {
    queue.innerHTML = '<p class="empty">No RSV files found.</p>';
    return;
  }

  queue.innerHTML = clips.map((clip, index) => `
    <div class="queueItem">
      <label class="check">
        <input type="checkbox" data-index="${index}" checked>
        <span>${escapeHtml(clip.name)}</span>
      </label>
      <div class="meta">${clip.bytes.toLocaleString()} bytes</div>
      <label>
        Reference MP4
        <input type="text" data-reference="${index}" value="${escapeHtml(clip.suggestedReferencePath)}">
      </label>
      <div class="meta">${escapeHtml(clip.suggestionReason)}</div>
      <button type="button" data-load="${index}">Load In Single Repair</button>
    </div>
  `).join("");
}

async function scanFolder() {
  scanButton.disabled = true;
  writeLog("Scanning folder...");
  try {
    const result = await requestJson("/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ folderPath: folderPath.value })
    });
    renderQueue(result.clips);
    writeLog(`Scan finished.\nFolder: ${result.folder}\nRSV clips: ${result.rsvCount}\nMP4 references: ${result.mp4Count}`);
  } catch (error) {
    writeLog(error.message);
  } finally {
    scanButton.disabled = false;
  }
}

async function repairBatch() {
  const jobs = [...queue.querySelectorAll("input[type='checkbox']:checked")].map((checkbox) => {
    const index = Number(checkbox.dataset.index);
    return {
      damagedPath: scannedClips[index].path,
      referencePath: queue.querySelector(`[data-reference="${index}"]`).value
    };
  });

  if (jobs.length === 0) {
    writeLog("No checked RSV clips to repair.");
    return;
  }

  batchButton.disabled = true;
  writeLog(`Repairing ${jobs.length} clip(s). Large files can take a while...`);
  try {
    const result = await requestJson("/api/repair-batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jobs,
        outputDir: outputDir.value,
        sonyRsvMode: sonyRsvMode.checked,
        verbose: verbose.checked
      })
    });
    writeLog(result.results.map((item) => item.ok
      ? `OK: ${item.outputPath}\nLog: ${item.logPath}`
      : `FAILED: ${item.damagedPath}\n${item.error}\nLog: ${item.logPath}`).join("\n\n"));
  } catch (error) {
    writeLog(error.message);
  } finally {
    batchButton.disabled = false;
  }
}

checkButton.addEventListener("click", () => checkSetup().catch((error) => writeLog(error.message)));
scanButton.addEventListener("click", () => scanFolder());
batchButton.addEventListener("click", () => repairBatch());
repairButton.addEventListener("click", () => repair());
queue.addEventListener("click", (event) => {
  const index = event.target.dataset.load;
  if (index === undefined) return;
  const clip = scannedClips[Number(index)];
  damagedPath.value = clip.path;
  referencePath.value = queue.querySelector(`[data-reference="${index}"]`).value;
  writeLog(`Loaded ${clip.name} into single repair.`);
});
checkSetup().catch((error) => writeLog(error.message));
