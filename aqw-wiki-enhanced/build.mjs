// Builds aqw-wiki-enhanced.user.js from a checkout of 60GHz/aqw-wiki-enhanced.
// usage: node build.mjs <repo-dir> <commit-sha> <out-file>
import fs from "node:fs";
import path from "node:path";

const [repo, sha, outFile] = process.argv.slice(2);
const ext = path.join(repo, "extension");
const read = (p) => fs.readFileSync(path.join(ext, p), "utf8").replace(/^﻿/, "");
const manifest = JSON.parse(read("manifest.json"));
const CDN = `https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@${sha}/extension/`;
const here = path.dirname(new URL(import.meta.url).pathname);

// Original sources, with the extension API swapped for the userscript stand-in.
const src = (p) => {
    let s = read(p).replace(/globalThis\.browser \?\? globalThis\.chrome/g, "AQWE_API");
    if (s.includes("globalThis.chrome")) throw new Error("unpatched API use in " + p);
    return `/* ===== ${p} ===== */\n${s}\n`;
};
const ctx = (name, files) => `function ${name}() {\n"use strict";\n${files.map(src).join("\n")}\n}\n`;

// Extension pages -> {attrs, head, body} with asset URLs rewritten to the CDN.
function page(p) {
    const html = read(p);
    const dir = path.posix.dirname(p);
    const fix = (s) => s.replace(/url\((["']?)(\.\.\/[^)"']+)\1\)/g, (_m, q, rel) =>
        `url(${q}${CDN}${path.posix.normalize(path.posix.join(dir, rel))}${q})`);
    const attrs = [...(html.match(/<html([^>]*)>/i)[1].matchAll(/([\w-]+)="([^"]*)"/g))].map((m) => [m[1], m[2]]);
    let head = html.match(/<head>([\s\S]*?)<\/head>/i)[1];
    let body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)[1];
    const strip = (s) => s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<link\b[^>]*>/gi, "");
    return { attrs, head: fix(strip(head)), body: fix(strip(body)) };
}

const BUILD_STAMP = process.env.BUILD_STAMP || new Date().toISOString().replace(/\D/g, "").slice(0, 12);
const RAW_BASE = "https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/";
const version = manifest.version + "." + BUILD_STAMP;
const header = `// ==UserScript==
// @name         AQW Wiki Enhanced (userscript)
// @namespace    https://github.com/60GHz/aqw-wiki-enhanced
// @version      ${version}
// @description  ${manifest.description} Userscript port of the browser extension.
// @author       Chaos Eye (60GHz); userscript port
// @license      GPL-3.0
// @homepageURL  https://github.com/60GHz/aqw-wiki-enhanced
// @updateURL    ${RAW_BASE}aqw-wiki-enhanced.user.js
// @downloadURL  ${RAW_BASE}aqw-wiki-enhanced.user.js
// @icon         ${CDN}assets/icon48.png
// @match        *://aqwwiki.wikidot.com/*
// @match        https://account.aq.com/*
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
// @grant        GM_addValueChangeListener
// @connect      account.aq.com
// @connect      www.artix.com
// @connect      aqwwiki.wikidot.com
// @connect      cdn.jsdelivr.net
// ==/UserScript==

/* Port of AQW Wiki Enhanced ${manifest.version} (https://github.com/60GHz/aqw-wiki-enhanced,
   commit ${sha.slice(0, 7)}), GPL-3.0. The original extension code is included
   unchanged except that its browser API calls go to the stand-in below. */
`;

const runtime = fs.readFileSync(path.join(here, "runtime.js"), "utf8");

const out = `${header}
(function () {
"use strict";
const SCRIPT_VERSION = ${JSON.stringify(version)};
const CDN_BASE = ${JSON.stringify(CDN)};
${runtime}

/* ---------------- Small data files, inline ---------------- */
${read("src/data/legend-pages.js").replace(/^"use strict";\s*$/m, "")}
${read("src/data/wikidot-theme.js")}
const WIKI_CSS = ${JSON.stringify(read("src/content/wiki.css"))};
const HOVER_CSS = ${JSON.stringify(read("src/content/hover.css"))};
const PAGES = ${JSON.stringify({ popup: page("src/popup/popup.html"), goals: page("src/popup/goals.html"), armory: page("src/armory/armory.html") })};
let AQWE_ITEMS, AQWE_TAGS, AQWE_TOP_TAGS, AQWE_RARITIES, AQWE_RARITIES_AT, AQWE_WIKI_TYPES, AQWE_WIKI_NAMES;

/* ---------------- Original extension code, one function per context ---------------- */
${ctx("wikiBoot", ["src/content/boot.js"])}
${ctx("wikiMain", ["src/common.js", "src/content/hover.js", "src/content/wiki.js"])}
${ctx("accountMain", ["src/common.js", "src/content/account.js"])}
${ctx("accountHover", ["src/common.js", "src/content/hover.js", "src/content/account-hover.js"])}
${ctx("pagesBoot", ["src/pages-boot.js"])}
${ctx("popupPage", ["src/common.js", "src/popup/popup.js"])}
${ctx("goalsPage", ["src/common.js", "src/content/hover.js", "src/popup/goals.js"])}
${ctx("armoryPage", ["src/common.js", "src/content/hover.js", "src/armory/armory.js"])}

/* ---------------- Router ---------------- */
// Some managers inject before <html> exists; wait for it.
function whenRoot(fn) {
    if (document.documentElement) return fn();
    const mo = new MutationObserver(() => { if (document.documentElement) { mo.disconnect(); fn(); } });
    mo.observe(document, { childList: true });
}
function route() {
async function runApp() {
    const view = (location.hash.replace("#", "") || "popup").toLowerCase();
    const name = PAGES[view] ? view : "popup";
    mountPage(PAGES[name]);
    if (name !== "popup") addStyle(HOVER_CSS, "aqwe-hover-css");
    pagesBoot();
    const loading = document.createElement("div");
    loading.textContent = "Loading AQW Wiki Enhanced\\u2026";
    loading.style.cssText = "position:fixed;inset:auto 0 0 0;padding:6px 10px;font:12px system-ui,sans-serif;background:#1B1C21;color:#E9E5DC;z-index:9999";
    try {
        if (name === "popup") {
            document.body.appendChild(loading);
            const [tags, items] = await Promise.all([loadData("tags.js"), loadData("items-index.js")]);
            ({ AQWE_TAGS, AQWE_TOP_TAGS } = tags);
            ({ AQWE_ITEMS } = items);
            loading.remove();
            popupPage();
            if (IN_FRAME) {
                document.documentElement.style.overflow = "hidden";
                const report = () => parent.postMessage({ aqwe: "size", h: document.documentElement.scrollHeight }, "*");
                new ResizeObserver(report).observe(document.body);
                report();
                addEventListener("keydown", (e) => { if (e.key === "Escape") parent.postMessage({ aqwe: "close" }, "*"); });
            }
        } else if (name === "goals") {
            ({ AQWE_TAGS, AQWE_TOP_TAGS } = await loadData("tags.js"));
            goalsPage();
        } else {
            document.body.appendChild(loading);
            ({ AQWE_RARITIES, AQWE_RARITIES_AT, AQWE_WIKI_TYPES, AQWE_WIKI_NAMES } = await loadData("rarities.js"));
            loading.remove();
            armoryPage();
        }
    } catch (e) {
        console.error("[AQWE]", e);
        loading.textContent = "AQW Wiki Enhanced could not load its data: " + (e && e.message || e);
        if (!loading.isConnected) document.body.appendChild(loading);
    }
}

if (ON_WIKI && location.pathname.toLowerCase() === APP_PATH) {
    runApp();
} else if (ON_WIKI) {
    if (!IN_FRAME) registerMenu();
    wikiBoot();
    addStyle(WIKI_CSS, "aqwe-wiki-css");
    onReady(() => {
        wikiMain();
        if (!IN_FRAME) { installLauncher(); catchUp(); }
    });
} else if (ON_ACCOUNT && !IN_FRAME) {
    registerMenu();
    onReady(() => {
        const p = location.pathname;
        if (/^\\/CharPage/i.test(p) || /^\\/AQW\\//i.test(p)) {
            addStyle(HOVER_CSS, "aqwe-hover-css");
            accountHover();
        }
        accountMain();
        catchUp({ inventory: false });
        if (location.hash === "#aqwe-sync") {
            // opened by the popup's "sync" fallback: close once the inventory lands
            const t0 = Date.now();
            const iv = setInterval(async () => {
                const st = await store.get({ inventory: null });
                if (st.inventory && st.inventory.at >= t0 - 5000) { clearInterval(iv); window.close(); }
                if (Date.now() - t0 > 60e3) clearInterval(iv);
            }, 1000);
        }
    });
}
}
whenRoot(route);
})();
`;
fs.writeFileSync(outFile, out);
console.log("wrote", outFile, (out.length / 1024).toFixed(0) + " KB");
