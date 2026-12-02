"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

function findBrowser() {
  const candidates = [
    process.env.CHROMIUM_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate)) || "";
}

test("Grok Build aligns the composer, queue, and plan without touching sent chat", {
  skip: !findBrowser() && "Chrome or Edge is required for the Grok Build layout check"
}, () => {
  const browser = findBrowser();
  const runtime = fs.readFileSync(path.join(__dirname, "../resources/rtl.js"), "utf8");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "rtl-grok-"));
  const fixture = path.join(tempDir, "fixture.html");
  fs.writeFileSync(fixture, `<!doctype html><meta charset="utf-8">
    <style>
      body { font: 16px Arial; }
      #queue, #composer, #plan, #planLine, #todo { display: block; width: 320px; }
    </style>
    <script>window.__cursorRtlHost = "grok-build";</script>
    <div data-sent-message-bubble>
      <div id="sent" data-sent-message-bubble-text><p id="sentText">سلام، این چت ارسال‌شده است</p></div>
    </div>
    <div data-queue-tray>
      <div id="queueRow" data-queue-row>
        <span id="queue" class="mg-queue-label">متن صف با queue داخلش</span>
        <button id="queueChrome">Start Multitasking</button>
      </div>
    </div>
    <div data-composer-editor>
      <div id="composer" class="ProseMirror" contenteditable="true"><p id="composerLine">سلام دنیا</p><p id="composerMixed">check ترتیب رو ببین</p><p id="composerEnglish">check this order</p></div>
    </div>
    <div data-component="plan-todos">
      <div data-todo-id="1"><textarea id="todo">کار فارسی</textarea></div>
    </div>
    <div class="ui-rich-text-editor"><div id="plan" class="ProseMirror"><p id="planLine">برنامه فارسی</p></div></div>
    <div data-plan-execution-card>
      <button id="planButton" aria-label="Plan progress: عنوان">
        <span id="planIcon"><svg></svg></span>
        <span id="planTitle">عنوان برنامه</span>
        <span id="planCount">1/2</span>
      </button>
    </div>
    <div class="ui-prompt-input"><p id="legacyPrompt">پیام کامپوزر قدیمی</p></div>
    <script>${runtime}</script>
    <script>
      setTimeout(() => {
        const snapshot = (id) => {
          const el = document.getElementById(id);
          const s = getComputedStyle(el);
          return { dir: el.getAttribute("dir"), direction: s.direction, align: s.textAlign, bidi: s.unicodeBidi };
        };
        const result = document.createElement("pre");
        result.id = "results";
        result.textContent = encodeURIComponent(JSON.stringify({
          host: document.documentElement.getAttribute("data-cursor-rtl-grok"),
          queue: snapshot("queue"),
          queueRow: snapshot("queueRow"),
          queueChrome: snapshot("queueChrome"),
          composer: snapshot("composer"),
          composerLine: snapshot("composerLine"),
          composerMixed: snapshot("composerMixed"),
          composerEnglish: snapshot("composerEnglish"),
          todo: snapshot("todo"),
          plan: snapshot("plan"),
          planLine: snapshot("planLine"),
          planButton: snapshot("planButton"),
          planIcon: snapshot("planIcon"),
          planTitle: snapshot("planTitle"),
          planCount: snapshot("planCount"),
          sent: snapshot("sent"),
          sentText: snapshot("sentText"),
          legacyPrompt: snapshot("legacyPrompt")
        }));
        document.body.append(result);
      }, 700);
    </script>`);
  const result = spawnSync(browser, [
    "--headless", "--no-sandbox", "--disable-gpu", "--no-first-run",
    "--user-data-dir=" + path.join(tempDir, "profile"),
    "--dump-dom", "--virtual-time-budget=6000", pathToFileURL(fixture).href
  ], { encoding: "utf8", windowsHide: true, timeout: 30000, maxBuffer: 8 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  const match = result.stdout.match(/<pre id="results">([^<]+)<\/pre>/);
  assert.ok(match, result.stderr + result.stdout.slice(-1200));
  const data = JSON.parse(decodeURIComponent(match[1]));
  assert.equal(data.host, "true");
  for (const id of ["queue", "todo", "plan", "planTitle"]) {
    assert.equal(data[id].dir, "auto", id);
    assert.equal(data[id].bidi, "plaintext", id);
    assert.equal(data[id].direction, "rtl", id);
  }
  for (const id of ["composerLine", "composerMixed"]) {
    assert.equal(data[id].dir, "rtl", id);
    assert.equal(data[id].bidi, "isolate", id);
    assert.equal(data[id].direction, "rtl", id);
  }
  assert.equal(data.composerEnglish.dir, "ltr");
  assert.equal(data.composerEnglish.direction, "ltr");
  assert.equal(data.composer.dir, null, "The composer root must not isolate its paragraphs");
  assert.equal(data.planLine.dir, null, "Plan prose keeps ProseMirror's DOM and uses plaintext CSS");
  assert.equal(data.planLine.bidi, "plaintext");
  assert.equal(data.planLine.align, "start");
  for (const id of ["queueRow", "queueChrome", "planButton", "planIcon", "planCount", "sent", "sentText", "legacyPrompt"]) {
    assert.equal(data[id].dir, null, id);
  }
  assert.notEqual(data.sentText.bidi, "plaintext", "Sent chat keeps the direction the app already applied");
});
