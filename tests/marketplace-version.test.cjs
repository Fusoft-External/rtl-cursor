"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { checkVersion } = require("../.github/scripts/marketplace-version.cjs");
const { version } = require("../package.json");

const queryUrl = "https://marketplace.visualstudio.com/_apis/public/gallery/extensionquery?api-version=3.0-preview.1";
const packageUrl = "https://marketplace.visualstudio.com/_apis/public/gallery/publishers/fusoft/vsextensions/rtl-cursor/" + version + "/vspackage";
const bytes = Buffer.from("marketplace-vsix");

function buildFile(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rtl-marketplace-"));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const file = path.join(dir, "build.vsix");
    fs.writeFileSync(file, bytes);
    return file;
}

function listing(versions) {
    return Response.json({ results: [{ extensions: [{
        publisher: { publisherName: "fusoft" }, extensionName: "rtl-cursor",
        versions: versions.map(item => ({ version: item }))
    }] }] });
}

test("verifies the exact public package even when the gallery still lists an older version", async t => {
    const seen = [];
    const message = await checkVersion("verify", buildFile(t), async url => {
        seen.push(url);
        return url === queryUrl ? listing(["1.0.17"]) : new Response(bytes);
    }, { waitMs: 0 });
    assert.deepEqual(seen, [packageUrl]);
    assert.match(message, /Verified fusoft\.rtl-cursor/);
});

test("pre-publish check allows an unlisted version and rejects one already listed", async () => {
    assert.match(await checkVersion("check", "", async () => listing(["1.0.17"])), /publishing may proceed/);
    await assert.rejects(checkVersion("check", "", async () => listing([version])), /already exists/);
    await assert.rejects(checkVersion("check", "", async () => new Response(null, {status: 503})), /HTTP 503/);
});

test("retries delayed or interrupted downloads with fresh timeouts", async t => {
    const signals = [];
    const replies = [
        () => new Response(null, {status: 404}),
        () => { throw new Error("network timeout"); },
        () => new Response(null, {status: 503}),
        () => ({ok: true, status: 200, arrayBuffer: async () => { throw new Error("body interrupted"); }}),
        () => new Response(bytes)
    ];
    await checkVersion("verify", buildFile(t), async (url, options) => {
        assert.equal(url, packageUrl);
        signals.push(options.signal);
        return replies.shift()();
    }, { waitMs: 1000, sleep: async () => {} });
    assert.equal(new Set(signals).size, 5);
});

test("missing, inaccessible, or different public packages cannot pass verification", async t => {
    const file = buildFile(t);
    await assert.rejects(checkVersion("verify", file, async () => new Response(null, {status: 404}), {waitMs: 0}), /HTTP 404/);
    const noRetry = {sleep: () => assert.fail("unexpected retry")};
    await assert.rejects(checkVersion("verify", file, async () => new Response(null, {status: 403}), noRetry), /HTTP 403/);
    await assert.rejects(checkVersion("verify", file, async () => new Response("other build"), noRetry), /differs from the validated build/);
});
