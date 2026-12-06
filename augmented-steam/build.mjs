// Copy this folder to <AugmentedSteam checkout>/us/, then build augmented-steam.user.js from that checkout (run `npm run build chrome -- --production` first:
// the per-page CSS bundles and the manifest's match rules are taken from dist/prod.chrome).
// usage: node us/build.mjs <commit-sha> <out-file>
import esbuild from "esbuild";
import pluginSvelte from "esbuild-svelte";
import sveltePreprocess from "svelte-preprocess";
import fs from "node:fs";
import path from "node:path";

const [sha, outFile] = process.argv.slice(2);
const root = path.resolve(import.meta.dirname, "..");
const src = path.join(root, "src");
const dist = path.join(root, "dist/prod.chrome");
const usDir = path.join(root, "us");
const CDN = `https://cdn.jsdelivr.net/gh/IsThereAnyDeal/AugmentedSteam@${sha}/`;
const manifest = JSON.parse(fs.readFileSync(path.join(dist, "manifest.json"), "utf8"));
const BUILD_STAMP = process.env.BUILD_STAMP || new Date().toISOString().replace(/\D/g, "").slice(0, 12);
const RAW_BASE = "https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/";
const version = manifest.version + "." + BUILD_STAMP;

// dist js path -> src entry, from the extension's own builder
const builderSrc = fs.readFileSync(path.join(root, "scripts/tools/builder.mjs"), "utf8");
const outToIn = new Map([...builderSrc.matchAll(/\{out: "([^"]+)", in: `\$\{srcDir\}\/([^`]+)`\}/g)].map((m) => [`js/${m[1]}.js`, path.join(src, m[2])]));

const extUrl = (s) => s.replaceAll("chrome-extension://__MSG_@@extension_id__/", CDN + "src/");

// ---------- assets module ----------
const css = {};
const readCss = (p) => { if (!(p in css)) css[p] = extUrl(fs.readFileSync(path.join(dist, p), "utf8")).replace(/\/\*# sourceMappingURL=.*?\*\//g, ""); };
readCss("css/options.css");
const pages = [];
let steamScriptlet = null;
for (const cs of manifest.content_scripts) {
    if (cs.world === "MAIN") { steamScriptlet = { matches: cs.matches, file: cs.js[0] }; continue; }
    (cs.css || []).forEach(readCss);
    const entry = outToIn.get(cs.js[0]);
    if (!entry) throw new Error("no source entry for " + cs.js[0]);
    pages.push({ matches: cs.matches, excludes: cs.exclude_matches || [], css: cs.css || [], entry, runAt: cs.run_at || "document_idle" });
}
const scriptlets = {};
const walk = (dir) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, f.name); if (f.isDirectory()) walk(p); else scriptlets[path.relative(src, p).replaceAll("\\", "/")] = fs.readFileSync(p, "utf8"); } };
walk(path.join(src, "scriptlets"));
scriptlets["js/extra/holidayprofile.js"] = fs.readFileSync(path.join(src, "js/Steam/holidayprofile.js"), "utf8");
const changelog = JSON.parse(fs.readFileSync(path.join(dist, "changelog.json"), "utf8"));
const optionsBody = fs.readFileSync(path.join(src, "html/options.html"), "utf8").replace(/^﻿/, "").match(/<body>([\s\S]*?)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g, "");
fs.writeFileSync(path.join(usDir, "assets.gen.js"),
    `export default ${JSON.stringify({ css, scriptlets, changelog, optionsBody, steamScriptlet })};\n`);

// ---------- entry module ----------
const wrapped = new Set([...pages.map((p) => p.entry), path.join(src, "js/Options/options.ts")]);
let entry = `import "./shim.js";\nimport ASSETS from "./assets.gen.js";\nimport "./ctx-bg.js";\nimport "@Background/background";\nimport "./ctx-content.js";\nimport runOptions from ${JSON.stringify(path.join(src, "js/Options/options.ts"))};\n`;
pages.forEach((p, i) => { entry += `import page${i} from ${JSON.stringify(p.entry)};\n`; });
entry += `import {start} from "./router.js";\n`;
entry += `start(ASSETS, runOptions, [\n${pages.map((p, i) => `  {matches: ${JSON.stringify(p.matches)}, excludes: ${JSON.stringify(p.excludes)}, css: ${JSON.stringify(p.css)}, run: page${i}}`).join(",\n")}\n]);\n`;
fs.writeFileSync(path.join(usDir, "entry.gen.js"), entry);
fs.writeFileSync(path.join(usDir, "ctx-bg.js"), `import {setContext} from "./shim.js";\nsetContext("background");\n`);
fs.writeFileSync(path.join(usDir, "ctx-content.js"), `import {setContext} from "./shim.js";\nsetContext("content");\n`);

// ---------- plugins ----------
const wrapEntries = {
    name: "us-wrap-entries",
    setup(build) {
        build.onLoad({ filter: /\.ts$/ }, (args) => {
            const file = path.resolve(args.path);
            let code = fs.readFileSync(file, "utf8");
            if (wrapped.has(file)) {
                const imports = [];
                code = code.replace(/^import\s[\s\S]*?["'][^"'\n]+["'];?[ \t]*$/gm, (m) => { imports.push(m); return ""; });
                code = `${imports.join("\n")}\nexport default function __usRun() {\n${code}\n}\n`;
                return { contents: code, loader: "ts" };
            }
            if (file.endsWith(path.join("Content", "Modules", "DOMHelper.ts"))) {
                const a = "s.src = browser.runtime.getURL(path);";
                const b = "stylesheet.href = ExtensionResources.getURL(path);\n        document.head.appendChild(stylesheet);";
                if (!code.includes(a) || !code.includes(b)) throw new Error("DOMHelper changed");
                code = code.replace(a, "(globalThis as any).__usScriptlet(s, path);")
                    .replace(b, "(globalThis as any).__usStylesheet(path); return;");
                return { contents: code, loader: "ts" };
            }
            if (file.endsWith(path.join("Dom", "OffscreenDomParser.ts"))) {
                return { contents: `export default class OffscreenDomParser { async parseFromString(){ throw new Error("unused"); } }`, loader: "ts" };
            }
            return undefined;
        });
    },
};
const extensionUrls = {
    name: "extension-assets",
    setup(build) {
        build.onResolve({ filter: /extension:\/\// }, (args) => ({ path: args.path.replace("extension://", CDN + "src/"), external: true }));
    },
};

const result = await esbuild.build({
    target: ["es2022", "safari16"],
    entryPoints: [path.join(usDir, "entry.gen.js")],
    format: "iife",
    bundle: true,
    minify: true,
    write: false,
    outdir: path.join(usDir, "out"),
    mainFields: ["svelte", "browser", "module", "main"],
    conditions: ["svelte", "browser"],
    tsconfig: path.join(root, "tsconfig.json"),
    logLevel: "warning",
    alias: {
        "@protobufjs/inquire": path.join(root, "scripts/patches/inquire.js"),
        "webextension-polyfill": path.join(usDir, "shim.js"),
    },
    plugins: [
        wrapEntries,
        pluginSvelte({ preprocess: sveltePreprocess({ sourceMap: false }), compilerOptions: { hydratable: false, css: "external", dev: false } }),
        extensionUrls,
    ],
    define: {
        "__FIREFOX": "false", "__CHROME": "false", "__EDGE": "false",
        "fetch": "globalThis.__usFetch",
        "__US_VERSION": JSON.stringify(version),
        "__US_CDN": JSON.stringify(CDN),
    },
    loader: { ".svg": "file", ".png": "file" },
    assetNames: "[dir]/[name]",
    outbase: src,
    publicPath: CDN + "src/",
});
const js = result.outputFiles.find((f) => f.path.endsWith(".js")).text;

const header = `// ==UserScript==
// @name         Augmented Steam (userscript)
// @namespace    https://github.com/IsThereAnyDeal/AugmentedSteam
// @version      ${version}
// @description  Augments your Steam experience: prices, highlighting, filters, extra links and more. Userscript port of the Augmented Steam browser extension.
// @author       IsThereAnyDeal and Augmented Steam contributors; userscript port
// @license      GPL-3.0-or-later
// @homepageURL  https://github.com/IsThereAnyDeal/AugmentedSteam
// @updateURL    ${RAW_BASE}augmented-steam.user.js
// @downloadURL  ${RAW_BASE}augmented-steam.user.js
// @icon         ${CDN}src/img/logo/as48.png
// @match        *://*.steampowered.com/*
// @match        *://steamcommunity.com/*
// @match        https://isthereanydeal.com/connectaugmentedsteam*
// @run-at       document-start
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.deleteValue
// @grant        GM.listValues
// @grant        GM.xmlHttpRequest
// @grant        GM.openInTab
// @grant        GM.registerMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @grant        GM_registerMenuCommand
// @connect      api.augmentedsteam.com
// @connect      augmentedsteam.com
// @connect      api.isthereanydeal.com
// @connect      isthereanydeal.com
// @connect      store.steampowered.com
// @connect      api.steampowered.com
// @connect      steamcommunity.com
// @connect      cdn.jsdelivr.net
// @connect      *
// ==/UserScript==

/* Port of the Augmented Steam extension ${version} (https://github.com/IsThereAnyDeal/AugmentedSteam,
   commit ${sha.slice(0, 7)}). GPL-3.0-or-later; Enhanced Steam is Copyright 2012-2018 Jason Shackles.
   Built from the extension's own source; only its browser API layer is replaced. */
`;
fs.writeFileSync(outFile, header + js);
console.log("wrote", outFile, (js.length / 1e6).toFixed(2) + " MB", pages.length, "pages");
