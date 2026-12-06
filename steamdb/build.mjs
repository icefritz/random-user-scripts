// Builds steamdb.user.js from a checkout of SteamDatabase/BrowserExtension.
// usage: node build.mjs <repo-dir> <commit-sha> <out-file>
import fs from "node:fs";
import path from "node:path";

const [repo, sha, outFile] = process.argv.slice(2);
const read = (p) => fs.readFileSync(path.join(repo, p), "utf8").replace(/^﻿/, "");
const manifest = JSON.parse(read("manifest.json"));
const CDN = `https://cdn.jsdelivr.net/gh/SteamDatabase/BrowserExtension@${sha}/`;
const here = path.dirname(new URL(import.meta.url).pathname);

const API_IIFE = /(var|const) ExtensionApi = \( \(\) =>\s*\{[\s\S]*?\n\} \)\(\);/;
function must(s, re, repl, file, min = 1) {
    const n = (s.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g")) || []).length;
    if (n < min) throw new Error(`pattern ${re} not found in ${file}`);
    return s.replace(re, repl);
}

// Content-script sources: page-injected scripts become inline scripts and
// extension stylesheets become <style> elements (no extension URLs exist).
const INJECTED = {};
const CSS_FILES = {};
function contentSrc(p) {
    let s = read(p);
    s = s.replace(/(\w+)\.src = GetLocalResource\( '(scripts\/[^']+\.js)' \);/g, (_m, v, f) => {
        INJECTED[f] = read(f);
        return `${v}.textContent = INJECTED[ '${f}' ];`;
    });
    if (/GetLocalResource\( 'styles\//.test(s)) {
        s = must(s, /document\.createElement\( 'link' \)/, "document.createElement( 'style' )", p);
        s = s.replace(/(\w+)\.href = GetLocalResource\( '(styles\/[^']+\.css)' \);/g, (_m, v, f) => {
            CSS_FILES[f] = read(f);
            return `${v}.textContent = CSS_FILES[ '${f}' ];`;
        });
    }
    if (/GetLocalResource\( '(scripts|styles)\//.test(s)) throw new Error("unpatched resource in " + p);
    if (/\bchrome\.|\bbrowser\./.test(s.replace(/\/\/.*$/gm, ""))) console.warn("check API use in " + p);
    return `/* ===== ${p} ===== */\n${s}\n`;
}

for (const f of manifest.content_scripts.flatMap((c) => c.css || [])) CSS_FILES[f] = read(f);

const entries = manifest.content_scripts.map((c, i) => {
    const js = (c.js || []).filter((f) => f !== "scripts/common.js");
    return `    { matches: ${JSON.stringify(c.matches)}, exclude_matches: ${JSON.stringify(c.exclude_matches || [])}, run_at: ${JSON.stringify(c.run_at || "document_idle")}, all_frames: ${!!c.all_frames}, css: ${JSON.stringify(c.css || [])},
      js: ${js.length ? `function entry${i}() {\n"use strict";\n${js.map(contentSrc).join("\n")}\n}` : "null"} }`;
});

// Icons as data URIs (Steam's CSP allows data: images).
const ICONS = {};
for (const f of fs.readdirSync(path.join(repo, "icons"))) {
    const buf = fs.readFileSync(path.join(repo, "icons", f));
    const mime = f.endsWith(".svg") ? "image/svg+xml" : "image/png";
    if (f.endsWith(".svg") || f === "48.png") ICONS["icons/" + f] = `data:${mime};base64,${buf.toString("base64")}`;
}

const LOCALES = fs.readdirSync(path.join(repo, "_locales"));
const MESSAGES_EN = JSON.parse(read("_locales/en/messages.json"));
for (const v of Object.values(MESSAGES_EN)) delete v.description;

// Options page -> mounted on a Steam store URL.
const optHtml = read("options/options.html");
const optBody = optHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i)[1].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
const optTitle = optHtml.match(/<title[^>]*>[\s\S]*?<\/title>/i)[0];

let common = must(read("scripts/common.js"), API_IIFE, "var ExtensionApi = EXT_API;", "common.js");
let background = must(read("scripts/background.js"), API_IIFE, "const ExtensionApi = BG_API;", "background.js");
background = must(background, /\bfetch\(/g, "bgFetch(", "background.js");
const optionsJs = read("options/options.js");

const BUILD_STAMP = process.env.BUILD_STAMP || new Date().toISOString().replace(/\D/g, "").slice(0, 12);
const RAW_BASE = "https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/";
const version = manifest.version + "." + BUILD_STAMP;
const header = `// ==UserScript==
// @name         SteamDB (userscript)
// @namespace    https://github.com/SteamDatabase/BrowserExtension
// @version      ${version}
// @description  ${MESSAGES_EN.extension_description.message} Userscript port of the SteamDB browser extension.
// @author       SteamDB; userscript port
// @license      BSD-3-Clause
// @homepageURL  https://github.com/SteamDatabase/BrowserExtension
// @updateURL    ${RAW_BASE}steamdb.user.js
// @downloadURL  ${RAW_BASE}steamdb.user.js
// @icon         ${CDN}icons/48.png
// @match        https://steamdb.info/*
// @match        https://store.steampowered.com/*
// @match        https://steamcommunity.com/*
// @run-at       document-start
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.xmlHttpRequest
// @grant        GM.openInTab
// @grant        GM.registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @grant        GM_registerMenuCommand
// @connect      store.steampowered.com
// @connect      steamcommunity.com
// @connect      extension.steamdb.info
// @connect      cdn.jsdelivr.net
// ==/UserScript==

/* Port of the SteamDB browser extension ${manifest.version}
   (https://github.com/SteamDatabase/BrowserExtension, commit ${sha.slice(0, 7)}).
   Copyright (c) 2013-current, SteamDB. BSD-3-Clause license - see the repository.
   The extension's code is included unchanged except that its browser API
   calls go to the stand-in below, page scripts are inlined, and resources
   are embedded. */
`;

const out = `${header}
(function () {
"use strict";
const COMMIT = ${JSON.stringify(sha)};
const CDN_BASE = ${JSON.stringify(CDN)};
const LOCALES = ${JSON.stringify(LOCALES)};
const MESSAGES_EN = ${JSON.stringify(MESSAGES_EN)};
const ICONS = ${JSON.stringify(ICONS)};
${fs.readFileSync(path.join(here, "runtime.js"), "utf8")}

/* ===== scripts/common.js (shared by every content script) ===== */
${common}

/* ===== scripts/background.js ===== */
(function () {
"use strict";
${background}
})();

/* ---------------- Content script entries from manifest.json ---------------- */
const ENTRIES = [
${entries.join(",\n")}
];
const INJECTED = ${JSON.stringify(INJECTED)};
const CSS_FILES = ${JSON.stringify(CSS_FILES)};

/* ---------------- Options page ---------------- */
const OPTIONS_CSS = ${JSON.stringify(read("options/options.css"))};
const OPTIONS_BODY = ${JSON.stringify(optBody)};
const OPTIONS_TITLE = ${JSON.stringify(optTitle)};
function optionsPage() {
"use strict";
${optionsJs}
}

/* ---------------- Router ---------------- */
function mountOptions() {
    try { window.stop(); } catch { }
    const de = document.documentElement;
    for (const a of [...de.attributes]) de.removeAttribute(a.name);
    de.innerHTML = '<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">' +
        OPTIONS_TITLE + '</head><body>' + OPTIONS_BODY + '</body>';
    addStyle(OPTIONS_CSS + " #star { display: none !important; }", "steamdb-options-css");
    optionsPage();
}

function registerMenu() {
    const reg = (HAS_GM && GM.registerMenuCommand) || (typeof GM_registerMenuCommand === "function" ? GM_registerMenuCommand : null);
    if (!reg || IN_FRAME) return;
    try { reg("SteamDB options", () => openTab(OPTIONS_URL)); } catch { }
}

async function route() {
    const url = location.href.split("#")[0];
    if (location.hostname === "store.steampowered.com" && location.pathname === "/about/" && location.search.includes("steamdb-userscript-options")) {
        try { window.stop(); } catch { }
        await loadLocale();
        mountOptions();
        return;
    }
    registerMenu();
    const active = ENTRIES.filter((e) => entryApplies(e, url));
    if (!active.length) return;
    for (const e of active) for (const f of e.css) addStyle(CSS_FILES[f], "steamdb-" + f.replace(/\\W/g, "-"));
    await loadLocale();
    for (const e of active) {
        if (!e.js) continue;
        atRunTime(e.run_at, () => { try { e.js(); } catch (err) { console.error("[SteamDB userscript]", err); } });
    }
}
whenRoot(route);
})();
`;
fs.writeFileSync(outFile, out);
console.log("wrote", outFile, (out.length / 1024).toFixed(0) + " KB", "injected:", Object.keys(INJECTED).length, "css:", Object.keys(CSS_FILES).length);
