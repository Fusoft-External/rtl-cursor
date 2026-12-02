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
    <main id="root">
    <div data-sent-message-bubble>
      <div id="sent" data-sent-message-bubble-text><p id="sentText">سلام، این چت ارسال‌شده است</p></div>
    </div>
    <div data-queue-tray>
      <div id="queueRow" data-queue-row>
        <span id="queue" class="mg-queue-label">متن صف با queue داخلش</span>
        <button id="queueChrome">Start Multitasking</button>
      </div>
    </div>
    <div class="ui-prompt-input"><div data-composer-editor>
      <textarea id="standIn" class="tiptap ProseMirror" data-prompt-stand-in></textarea>
      <div id="composer" class="tiptap ProseMirror ui-prompt-input-editor__input" contenteditable="true"><p id="composerLine">سلام دنیا</p><p id="composerMixed">check ترتیب رو ببین</p><p id="composerEnglish">check this order</p></div>
    </div>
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
    </main>
    <script>${runtime}</script>
    <script>
      // Begin after the runtime's startup scans. The focused composer must
      // update even when nothing else in the window changes.
      setTimeout(async () => {
        const snapshot = (id) => {
          const el = document.getElementById(id);
          const s = getComputedStyle(el);
          return { dir: el.getAttribute("dir"), direction: s.direction, align: s.textAlign, bidi: s.unicodeBidi };
        };
        const line = document.getElementById("composerEnglish");
        const editor = document.getElementById("composer");
        const standIn = document.getElementById("standIn");
        const turns = [];
        const prefixRightGaps = [];
        const sample = () => {
          const range = document.createRange();
          range.selectNodeContents(line);
          const text = range.getBoundingClientRect(), box = line.getBoundingClientRect();
          if (line.textContent.startsWith("check ") && /[آ-ی]/.test(line.textContent)) {
            const prefix = document.createRange();
            prefix.setStart(line.firstChild, 0);
            prefix.setEnd(line.firstChild, 5);
            prefixRightGaps.push(Math.abs(box.right - prefix.getBoundingClientRect().right));
          }
          turns.push([line.textContent, getComputedStyle(line).direction,
            Math.abs(box.right - text.right) < 2, Math.abs(box.left - text.left) < 2]);
        };
        const select = (el, endOnly) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          if (endOnly) range.collapse(false);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
        };
        editor.focus();
        select(line, false);
        document.execCommand("insertText", false, "check");
        sample();
        select(line, true);
        document.execCommand("insertText", false, " ترتیب رو ببین");
        sample();
        select(line, false);
        document.execCommand("insertText", false, "English again");
        sample();
        // A ProseMirror redraw or draft restore can replace text without input.
        line.replaceChildren(document.createTextNode("check متن فارسی"));
        await new Promise(resolve => setTimeout(resolve, 0));
        sample();
        line.firstChild.deleteData(5, line.firstChild.length - 5);
        await new Promise(resolve => setTimeout(resolve, 0));
        sample();
        standIn.focus();
        document.execCommand("insertText", false, "check");
        const standInDirs = [getComputedStyle(standIn).direction];
        document.execCommand("insertText", false, " فارسی");
        standInDirs.push(getComputedStyle(standIn).direction);
        standIn.select();
        document.execCommand("delete");
        standInDirs.push(getComputedStyle(standIn).direction);
        const result = document.createElement("pre");
        result.id = "results";
        result.textContent = encodeURIComponent(JSON.stringify({
          turns, standInDirs, prefixRightGaps,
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
      }, 6200);
    </script>`);
  const result = spawnSync(browser, [
    "--headless", "--no-sandbox", "--disable-gpu", "--no-first-run",
    "--user-data-dir=" + path.join(tempDir, "profile"),
    "--dump-dom", "--virtual-time-budget=8500", pathToFileURL(fixture).href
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
    assert.equal(data[id].dir, null, "ProseMirror owns paragraph attributes");
    assert.equal(data[id].bidi, "isolate", id);
    assert.equal(data[id].direction, "rtl", id);
  }
  assert.deepEqual(data.turns, [
    ["check", "ltr", false, true],
    ["check ترتیب رو ببین", "rtl", true, false],
    ["English again", "ltr", false, true],
    ["check متن فارسی", "rtl", true, false],
    ["check", "ltr", false, true]
  ]);
  assert.equal(data.prefixRightGaps.length, 2);
  assert.ok(data.prefixRightGaps.every(gap => gap < 2), "The leading English word is at the right edge of mixed RTL text");
  assert.deepEqual(data.standInDirs, ["ltr", "rtl", "ltr"]);
  assert.equal(data.composerEnglish.dir, null);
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
