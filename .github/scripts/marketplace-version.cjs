"use strict";
const fs = require("node:fs");
const crypto = require("node:crypto");
const { publisher, name, version } = require("../../package.json");

const GALLERY = "https://marketplace.visualstudio.com/_apis/public/gallery";
const QUERY_URL = GALLERY + "/extensionquery?api-version=3.0-preview.1";
const PACKAGE_URL = GALLERY + "/publishers/" + encodeURIComponent(publisher) + "/vsextensions/" +
    encodeURIComponent(name) + "/" + encodeURIComponent(version) + "/vspackage";

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function checkUnpublished(request) {
    const response = await request(QUERY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json;api-version=3.0-preview.1" },
        body: JSON.stringify({
            filters: [{ criteria: [{ filterType: 7, value: publisher + "." + name }], pageNumber: 1, pageSize: 1 }],
            flags: 0x1 | 0x2 | 0x80
        }),
        signal: AbortSignal.timeout(90000)
    });
    if (!response.ok) throw new Error("Marketplace version lookup failed: HTTP " + response.status);
    const extension = (await response.json()).results[0].extensions[0];
    if (extension) {
        if (extension.publisher?.publisherName !== publisher || extension.extensionName !== name) {
            throw new Error("Marketplace metadata does not match the built extension");
        }
        if (extension.versions.some((item) => item.version === version)) {
            throw new Error(publisher + "." + name + " " + version + " already exists on the Visual Studio Marketplace.");
        }
    }
    return "No Marketplace version found; publishing may proceed.";
}

function digest(bytes) {
    return crypto.createHash("sha256").update(bytes).digest("hex");
}

async function verifyPackage(packagePath, request, options) {
    const expected = digest(fs.readFileSync(packagePath));
    const deadline = Date.now() + (options.waitMs ?? 6 * 60 * 1000);
    const pause = options.sleep ?? sleep;
    // The versioned package can already be public while extensionquery still lists the previous release.
    while (true) {
        let failure;
        let status;
        let actual;
        try {
            const response = await request(PACKAGE_URL, { signal: AbortSignal.timeout(60000) });
            status = response.status;
            if (response.ok) {
                actual = digest(Buffer.from(await response.arrayBuffer()));
            } else {
                failure = "HTTP " + status;
                await response.body?.cancel();
            }
        } catch (error) {
            failure = error.message;
        }
        if (actual) {
            if (actual !== expected) throw new Error("Published VSIX differs from the validated build");
            return "Verified " + publisher + "." + name + " " + version + ": " + actual +
                "\nhttps://marketplace.visualstudio.com/items?itemName=" + publisher + "." + name;
        }
        const remaining = deadline - Date.now();
        if (remaining <= 0 || (status >= 400 && status < 500 && ![404, 408, 429].includes(status))) {
            throw new Error("Marketplace package download failed for " + PACKAGE_URL + ": " + failure);
        }
        console.log("Waiting for the Marketplace package " + version + " (" + failure + ").");
        await pause(Math.min(options.pollMs ?? 20000, remaining));
    }
}

async function checkVersion(mode, packagePath, request = fetch, options = {}) {
    if (mode === "check") return checkUnpublished(request);
    if (mode === "verify") return verifyPackage(packagePath, request, options);
    throw new Error("Use check or verify <VSIX path>");
}

if (require.main === module) {
    checkVersion(process.argv[2], process.argv[3]).then((message) => {
        console.log(message);
        if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + "\n");
    }).catch((error) => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { checkVersion };
