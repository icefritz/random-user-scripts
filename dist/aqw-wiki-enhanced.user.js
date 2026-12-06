// ==UserScript==
// @name         AQW Wiki Enhanced (userscript)
// @namespace    https://github.com/60GHz/aqw-wiki-enhanced
// @version      0.1.0.202612060309
// @description  Enhances the AQW Wiki Experience with tons of built-in features. Forged by Chaos Eye. Userscript port of the browser extension.
// @author       Chaos Eye (60GHz); userscript port
// @license      GPL-3.0
// @homepageURL  https://github.com/60GHz/aqw-wiki-enhanced
// @updateURL    https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/aqw-wiki-enhanced.user.js
// @downloadURL  https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/aqw-wiki-enhanced.user.js
// @icon         https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/icon48.png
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

/* Port of AQW Wiki Enhanced 0.1.0 (https://github.com/60GHz/aqw-wiki-enhanced,
   commit 26de641), GPL-3.0. The original extension code is included
   unchanged except that its browser API calls go to the stand-in below. */

(function () {
"use strict";
const SCRIPT_VERSION = "0.1.0.202612060309";
const CDN_BASE = "https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/";
/* ------------------------------------------------------------------
   Userscript runtime: stands in for the browser-extension APIs that the
   original AQW Wiki Enhanced code expects (chrome.storage, the background
   worker, runtime.getURL, tabs.create), then routes each page to the same
   scripts the extension's manifest would inject there.
   ------------------------------------------------------------------ */
"use strict";

const WIKI_HOST = "aqwwiki.wikidot.com";
const ACCOUNT_HOST = "account.aq.com";
const ON_WIKI = location.hostname === WIKI_HOST;
const ON_ACCOUNT = location.hostname === ACCOUNT_HOST;
const WIKI_ORIGIN = ON_WIKI ? location.origin : "http://" + WIKI_HOST;
const APP_PATH = "/aqwe:app";
const IN_FRAME = (() => { try { return window.top !== window.self; } catch { return true; } })();
const HAS_GM = typeof GM !== "undefined" && GM;

/* ---------------- Assets come from the project's own repo on jsDelivr,
   pinned to the commit this userscript was built from. */
function assetUrl(path) {
    path = String(path || "").replace(/^\/+/, "");
    if (/^src\/popup\/popup\.html/.test(path)) return WIKI_ORIGIN + APP_PATH + "#popup";
    if (/^src\/popup\/goals\.html/.test(path)) return WIKI_ORIGIN + APP_PATH + "#goals";
    if (/^src\/armory\/armory\.html/.test(path)) return WIKI_ORIGIN + APP_PATH + "#armory";
    return CDN_BASE + path;
}

/* ---------------- Storage: GM values, JSON-encoded, with a change log so
   other tabs and frames hear about writes (chrome.storage.onChanged). */
const KEY_PREFIX = "aqwe:";
async function gmGetRaw(key) {
    if (HAS_GM && GM.getValue) return GM.getValue(key);
    if (typeof GM_getValue === "function") return GM_getValue(key);
    return localStorage.getItem(key);
}
async function gmSetRaw(key, value) {
    if (HAS_GM && GM.setValue) return GM.setValue(key, value);
    if (typeof GM_setValue === "function") return GM_setValue(key, value);
    localStorage.setItem(key, value);
}
async function readKey(k) {
    const raw = await gmGetRaw(KEY_PREFIX + k);
    if (raw === undefined || raw === null) return undefined;
    try { return JSON.parse(raw); } catch { return undefined; }
}
async function writeKey(k, v) {
    await gmSetRaw(KEY_PREFIX + k, JSON.stringify(v === undefined ? null : v));
}

const changeListeners = new Set();
const ownRevs = new Set();
let lastLogT = Date.now();
function emitChanges(changes) {
    for (const fn of changeListeners) {
        try { fn(changes, "local"); } catch (e) { console.error("[AQWE]", e); }
    }
}

const store = {
    async get(keys) {
        let names, defaults = {};
        if (keys == null) names = [];
        else if (typeof keys === "string") names = [keys];
        else if (Array.isArray(keys)) names = keys;
        else { names = Object.keys(keys); defaults = keys; }
        const out = {};
        for (const k of names) {
            const v = await readKey(k);
            if (v !== undefined) out[k] = v;
            else if (k in defaults) out[k] = defaults[k];
        }
        return out;
    },
    async set(obj) {
        const keys = Object.keys(obj || {});
        if (!keys.length) return;
        for (const k of keys) await writeKey(k, obj[k]);
        const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
        ownRevs.add(id);
        const log = ((await readKey("__log")) || []).filter((e) => Date.now() - e.t < 60e3).slice(-30);
        log.push({ id, keys, t: Date.now() });
        await writeKey("__log", log);
        const changes = {};
        for (const k of keys) changes[k] = { newValue: obj[k] };
        emitChanges(changes);
    },
};

async function pollChanges() {
    if (!changeListeners.size) return;
    const log = (await readKey("__log")) || [];
    const fresh = log.filter((e) => e.t > lastLogT - 2000 && !ownRevs.has(e.id) && !seenRevs.has(e.id));
    if (!fresh.length) return;
    for (const e of fresh) seenRevs.add(e.id);
    lastLogT = Math.max(lastLogT, ...fresh.map((e) => e.t));
    const keys = [...new Set(fresh.flatMap((e) => e.keys))].filter((k) => k !== "__log");
    if (!keys.length) return;
    const vals = await store.get(keys);
    const changes = {};
    for (const k of keys) changes[k] = { newValue: vals[k] };
    emitChanges(changes);
}
const seenRevs = new Set();
if (typeof GM_addValueChangeListener === "function") {
    GM_addValueChangeListener(KEY_PREFIX + "__log", (_n, _o, _v, remote) => { if (remote) pollChanges(); });
} else {
    setInterval(() => { if (!document.hidden) pollChanges(); }, 1500);
}
addEventListener("focus", () => pollChanges());
document.addEventListener("visibilitychange", () => { if (!document.hidden) pollChanges(); });

/* ---------------- Network: same-origin fetch where possible, the
   userscript manager's cross-site request everywhere else. */
function http(url, { method = "GET", headers = {}, credentials = true } = {}) {
    let sameOrigin = false;
    try { sameOrigin = new URL(url, location.href).origin === location.origin; } catch { }
    if (sameOrigin) {
        return fetch(url, { method, headers, credentials: credentials ? "include" : "omit" })
            .then(async (r) => ({ status: r.status, ok: r.ok, text: await r.text() }));
    }
    const xhr = (HAS_GM && GM.xmlHttpRequest) || (typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null);
    if (!xhr) return Promise.reject(new Error("Cross-site requests unavailable"));
    return new Promise((resolve, reject) => {
        xhr({
            method, url, headers,
            anonymous: !credentials,
            timeout: 30000,
            onload: (r) => resolve({ status: r.status, ok: r.status >= 200 && r.status < 300, text: r.responseText || "" }),
            onerror: () => reject(new Error("Network error")),
            ontimeout: () => reject(new Error("Timeout")),
        });
    });
}

function openTab(url, background = false) {
    if (HAS_GM && GM.openInTab) { GM.openInTab(url, background); return; }
    if (typeof GM_openInTab === "function") { GM_openInTab(url, { active: !background }); return; }
    window.open(url, "_blank", "noopener");
}

/* ---------------- The background worker, run in-page. ---------------- */
const INVENTORY_URL = "https://account.aq.com/myapi/inventory/InventoryData";
const CALENDAR_URL = "https://www.artix.com/calendar/";
const SYNC_PERIOD_MS = 240 * 60e3;
const pageCache = new Map();
const PAGE_CACHE_MAX = 300;

async function fetchInventory(params) {
    const res = await http(`${INVENTORY_URL}?${params}&_=${Date.now()}`, {
        headers: { "accept": "application/json, text/javascript, */*; q=0.01", "x-requested-with": "XMLHttpRequest" },
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    let json;
    try { json = JSON.parse(res.text); } catch { throw new Error("Not logged in"); }
    if (!json || !Array.isArray(json.data)) throw new Error("Not logged in");
    return json;
}

async function syncInventory() {
    const sortId = encodeURIComponent('[{"selector":"ID","desc":false}]');
    const first = await fetchInventory(`skip=0&take=500&requireTotalCount=true&sort=${sortId}`);
    const total = first.totalCount ?? first.data.length;
    let rows = [...first.data];
    let lastId = rows.length ? rows[rows.length - 1].ID : 0;
    let guard = 0;
    while (rows.length < total && guard++ < 80) {
        const filter = encodeURIComponent(`[["ID",">",${lastId}]]`);
        const page = await fetchInventory(`skip=0&take=500&sort=${sortId}&filter=${filter}`);
        if (!page.data.length) break;
        rows.push(...page.data);
        lastId = page.data[page.data.length - 1].ID;
    }
    if (rows.length < total) {
        rows = [];
        for (let skip = 0; skip < total; skip += 500) {
            const page = await fetchInventory(`skip=${skip}&take=500&sort=${sortId}`);
            rows.push(...page.data);
            if (!page.data.length) break;
        }
    }
    return storeRows(rows, total);
}

async function storeRows(rows, serverTotal) {
    const seen = new Set();
    const items = [];
    for (const r of rows) {
        if (r.ID != null) {
            if (seen.has(r.ID)) continue;
            seen.add(r.ID);
        }
        items.push({
            n: r.Name || "", q: r.Count || 1, t: r.Type || "",
            b: r.Bank === 1, c: r.Coins === 1, m: r.Member === 1,
            a: r.Added || "",
        });
    }
    console.log(`[AQWE] inventory sync: server total ${serverTotal}, stored ${items.length}`);
    const bankCount = items.filter((i) => i.b).length;
    await store.set({
        inventory: { items, total: items.length, serverTotal, bank: bankCount, at: Date.now() },
        inventoryError: null,
        goalProgress: {},
    });
    return { total: items.length, serverTotal, bank: bankCount };
}

async function trySync() {
    try {
        return { ok: true, ...(await syncInventory()) };
    } catch {
        try {
            await http("https://account.aq.com/AQW/Inventory").catch(() => {});
            return { ok: true, ...(await syncInventory()) };
        } catch (err) {
            const error = String(err && err.message || err);
            await store.set({ inventoryError: error });
            return { ok: false, error };
        }
    }
}

function boostEnd(start, rawEnd, kind) {
    let end = rawEnd ? new Date(rawEnd + "T00:00:00") : null;
    if (!end || isNaN(end)) {
        end = new Date(start);
        end.setDate(end.getDate() + (kind === "event" ? 1 : start.getDay() === 5 ? 3 : 2));
    }
    return end;
}

async function fetchBoosts() {
    try {
        const res = await http(CALENDAR_URL, { credentials: false });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const html = res.text;
        const now = new Date();
        let core = null, event = null;
        const re = /title:\s*'([^']+)'[\s\S]{0,400}?start:\s*'([^']+)'/g;
        let m;
        while ((m = re.exec(html)) !== null) {
            const text = m[1].replace(/\\u[\dA-F]{4}/gi, (u) => String.fromCharCode(parseInt(u.slice(2), 16))).trim();
            const lower = text.toLowerCase();
            const start = new Date(m[2] + "T00:00:00");
            if (isNaN(start) || start > now) continue;
            const kind =
                lower.includes("double exp") ? "xp" :
                lower.includes("double class") ? "class" :
                lower.includes("double rep") ? "rep" :
                lower.includes("double gold") ? "gold" :
                lower.includes("double all") ? "all" :
                /boost/i.test(text) ? "event" : null;
            if (!kind) continue;
            const endM = html.slice(m.index, m.index + 400).match(/end:\s*'([^']+)'/);
            const end = boostEnd(start, endM && endM[1], kind);
            if (end <= now) continue;
            const entry = {
                kind,
                label: text.replace(/\s+\d{1,2}\.\d{1,2}\.\d{2,4}$/, "").trim(),
                ends: end.toLocaleDateString(undefined, { weekday: "long" }),
                start: +start,
            };
            if (kind === "event") { if (!event || entry.start > event.start) event = entry; }
            else if (!core || entry.start > core.start) core = entry;
        }
        await store.set({ boost: { list: [core, event].filter(Boolean), at: Date.now() } });
    } catch { /* keep the previous cache */ }
}

async function fetchWikiPage(rawUrl) {
    let url = String(rawUrl || "");
    // same-origin when we're on the wiki; plain http elsewhere (the wiki 301s https -> http)
    url = url.replace(/^https?:\/\//i, (ON_WIKI ? location.protocol : "http:") + "//");
    if (pageCache.has(url)) {
        const html = pageCache.get(url);
        pageCache.delete(url);
        pageCache.set(url, html);
        return { ok: true, html };
    }
    try {
        const r = await http(url, { credentials: false });
        if (!r.ok && r.status !== 404) throw new Error("HTTP " + r.status);
        pageCache.set(url, r.text);
        if (pageCache.size > PAGE_CACHE_MAX) pageCache.delete(pageCache.keys().next().value);
        return { ok: true, html: r.text };
    } catch (e) {
        return { ok: false, error: String(e.message || e) };
    }
}

async function handleMessage(msg) {
    switch (msg && msg.type) {
        case "SYNC_NOW": return trySync();
        case "STORE_INVENTORY":
            if (Array.isArray(msg.rows) && msg.rows.length) {
                try { return { ok: true, ...(await storeRows(msg.rows, msg.total ?? msg.rows.length)) }; }
                catch (e) { return { ok: false, error: String(e && e.message || e) }; }
            }
            return { ok: false, error: "no rows" };
        case "OPEN_LOGIN":
            // The account page's companion script syncs on arrival and closes
            // the tab again if it was opened just for that.
            openTab("https://account.aq.com/AQW/Inventory#aqwe-sync", false);
            return { ok: true, viaTab: false };
        case "LOGIN_NEEDED": return { ok: true };
        case "REFRESH_BOOSTS": await fetchBoosts(); return { ok: true };
        case "FETCH_WIKI_PAGE": return fetchWikiPage(msg.url);
        default: return { ok: false, error: "Unknown message" };
    }
}

/* Alarms stand-in: whenever a page with the script opens, catch up on
   anything overdue (inventory every 4 h, boosts once a day). */
async function catchUp({ inventory = true } = {}) {
    const st = await store.get({ inventory: null, boost: null, aqweLastAuto: 0 });
    const now = Date.now();
    if (now - st.aqweLastAuto < 5 * 60e3) return;
    await store.set({ aqweLastAuto: now, telemetryAvailable: false });
    if (inventory && (!st.inventory || now - st.inventory.at > SYNC_PERIOD_MS)) trySync();
    if (!st.boost || new Date(st.boost.at).toDateString() !== new Date().toDateString()) fetchBoosts();
}

/* ---------------- The chrome.* stand-in handed to the original code. */
const AQWE_API = {
    storage: {
        local: { get: (k) => store.get(k), set: (o) => store.set(o) },
        onChanged: { addListener: (fn) => changeListeners.add(fn) },
    },
    runtime: {
        sendMessage: (msg) => handleMessage(msg),
        getURL: assetUrl,
        getManifest: () => ({ version: SCRIPT_VERSION }),
        onMessage: { addListener: () => {} },
    },
    tabs: {
        create: ({ url }) => {
            openTab(url, false);
            if (IN_FRAME) parent.postMessage({ aqwe: "close" }, "*");
            return Promise.resolve({});
        },
    },
};

/* ---------------- Data files too big to ship inline (search index,
   rarities) are fetched from the CDN when a page needs them. */
async function loadData(file) {
    const url = CDN_BASE + "src/data/" + file;
    let text;
    try {
        const r = await fetch(url);
        if (!r.ok) throw new Error("HTTP " + r.status);
        text = await r.text();
    } catch {
        const r = await http(url, { credentials: false });
        if (!r.ok) throw new Error("Could not load " + file);
        text = r.text;
    }
    const out = {};
    for (const line of text.split("\n")) {
        const m = line.match(/^const (AQWE_[A-Z_]+) = (.*);\s*$/);
        if (m) out[m[1]] = JSON.parse(m[2]);
    }
    return out;
}

function addStyle(css, id) {
    const s = document.createElement("style");
    if (id) s.id = id;
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
    return s;
}

function onReady(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn, { once: true });
    else fn();
}

/* ---------------- Launcher: the extension's toolbar popup becomes a small
   button on wiki pages that opens the same popup in an overlay. */
function installLauncher() {
    const btn = document.createElement("button");
    btn.id = "aqwe-launcher";
    btn.title = "AQW Wiki Enhanced";
    btn.setAttribute("aria-label", "Open AQW Wiki Enhanced");
    addStyle(`
#aqwe-launcher { position: fixed; right: 18px; bottom: 18px; z-index: 2147483646; width: 46px; height: 46px;
  border-radius: 12px; border: 1px solid #A97E2F; padding: 0; cursor: pointer;
  background: #1B1C21 url("${assetUrl("assets/icon48.png")}") center / 34px no-repeat;
  box-shadow: 0 4px 14px rgba(0,0,0,.35); transition: transform .12s; }
#aqwe-launcher:hover { transform: translateY(-2px); }
#aqwe-overlay { position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.25); }
#aqwe-overlay iframe { position: absolute; right: 18px; bottom: 74px; width: 380px; height: 600px; max-height: calc(100vh - 92px);
  border: 0; border-radius: 12px; box-shadow: 0 10px 40px rgba(0,0,0,.45); background: transparent; }
@media print { #aqwe-launcher { display: none; } }`, "aqwe-launcher-css");
    let overlay = null, frame = null;
    const close = () => { if (overlay) { overlay.remove(); overlay = frame = null; } };
    const open = () => {
        if (overlay) return close();
        overlay = document.createElement("div");
        overlay.id = "aqwe-overlay";
        frame = document.createElement("iframe");
        frame.src = WIKI_ORIGIN.replace(/^https?:/, location.protocol) + APP_PATH + "#popup";
        frame.title = "AQW Wiki Enhanced";
        overlay.appendChild(frame);
        overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
        document.body.appendChild(overlay);
    };
    btn.addEventListener("click", open);
    addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    addEventListener("message", (e) => {
        if (!frame || e.source !== frame.contentWindow || !e.data || !e.data.aqwe) return;
        if (e.data.aqwe === "close") close();
        if (e.data.aqwe === "size" && e.data.h) frame.style.height = Math.ceil(e.data.h) + "px";
    });
    document.body.appendChild(btn);
}

function registerMenu() {
    const reg = (HAS_GM && GM.registerMenuCommand) || (typeof GM_registerMenuCommand === "function" ? GM_registerMenuCommand : null);
    if (!reg) return;
    try {
        reg("Open the Armory", () => openTab(assetUrl("src/armory/armory.html")));
        reg("Open Farm Goals", () => openTab(assetUrl("src/popup/goals.html")));
        reg("Sync inventory now", () => trySync().then((r) => alert(r.ok ? `AQWE: synced ${r.total} items.` : "AQWE: sync failed (" + r.error + "). Open account.aq.com while logged in.")));
    } catch { }
}

/* Replace the (stopped) wiki page with one of the extension's own pages. */
function mountPage(page) {
    try { window.stop(); } catch { }
    let de = document.documentElement;
    if (!de) { de = document.createElement("html"); document.appendChild(de); }
    for (const a of [...de.attributes]) de.removeAttribute(a.name);
    for (const [k, v] of page.attrs) de.setAttribute(k, v);
    de.innerHTML = "<head>" + page.head + "</head><body>" + page.body + "</body>";
}


/* ---------------- Small data files, inline ---------------- */
/* AQW Wiki Enhanced - names that have a (Legend)-suffixed wiki page
   (1726 names), generated by tools/scrape.py from the
   page index. AQWE.ownedIndex gates (AC)/(0 AC) ownership by the
   Member flag only for these - see common.js. */

const AQWE_LEGEND_PAGES = "00-x dungeoneer hat|00-x dungeoneer locks and hat|a-peel-ing hair+sun glasses|a-peel-ing locks+sun glasses|abaddon annihilator scythes|abaddon desolation katanas|abaddon horns|abaddon locks and horns|abaddon penumbra blades|abomineator armor|abomineator helm|abyssal angel|abyssal commander's cutlasses|abyssal commander's horns+wrap|abyssal commander's patch|abyssal commander's wings|abyssal corruption katanas|abyssal darkness|abyssal legionnaire|abyssal lightning kamas|abyssal lightning sickles|abyssal reaver katanas|abyssal snarl talons|abyssal wanderer|abyssal wanderer hair|abyssal wanderer pet|aerodux warmage|ageless necromancer|alchemical commander's crossed weapons|alchemical commander's veil|alchemical commander's veil+locks|aletsch glacial frostblades|alloyed legion spirithunter|alpha omega|alpha omega coils|alpha omega helmet|alpha omega suit|amazing anime mariner|ancient knight's golden blade|ancient knight's polearm|ancient nightmare's battle pet|ancient paladinslayer claymore|angel avengers team|angel of the void scarf|angel of the void stole|angelic neesha halo|angelic neesha's claws|angelic neesha's daggers|angry whoopie|anti-kaiju axes|ao tsuki dual shuriken|ao tsuki dual wakizashi|apocalypse mecha omgzilla battle pet|arachnid necromancy glyph|arata gamer cap+mask|arboreal seed spit|arcane bow of light|arcane dark caster spirit book|arcane dark caster's fury|arcane hat+hair morph|arcane hat+locks morph|arcane staff of light|archangel nulgath morph|archfiend stormbringer helm|archfiend titan's furred cloak|archfiend titan's high helm|archfiend's bloodcaller|archfiend's sneer|arctic fox companion|armors|armure l'amour|artifact hunter's crossbow+daggers|artifact hunter's scarf|asgardian knight blade|assassin commander|assassin commander backblades|assassin commander daggers|assassin commander facewrap|assassin commander sword|assassin of nulgath|assassin of nulgath hood|assassin of nulgath wings|astravian alchemist's black sword|astravian animancer morph|astravian animancer visage|astravian mercenary's garb|astravian navy swords|astravian summer shades|astravian summer sunglasses|atlas stone pet|audioroid cabled mic|audioroid headset|audioroid headset+locks|audioroid soundwaves|aurora auxois lances|auspicious mammona battlepet|auspicious sheathed weapons|austere shadowslayer|austere shadowslayer effigy|austere shadowslayer's bespectacled veil|austere shadowslayer's galero|austere shadowslayer's galero+locks|austere shadowslayer's veil|autumn undertaker|autumn undertaker cap|autumn undertaker hat|auxiliary deleuze ice axes|awakened death's requiem blades|axes|axes of isthmia|azalith's cutlass|b'naner blade|baby dragon of love pet|baby dragon shadowflame|backbreaker blade|baron sundae's super staff|bat vigilante hair|bat vigilante locks|battle pets|battlelord of ravens (shop)|bay watcher twig|bay whistler twig guest|beach comber quibble|beach comber quibble guest|beamsword of love|bearded barbarian helm|bearded blazing naval top hat|bearded chaos naval top hat|bearded chronolord naval top hat|bearded galactic naval top hat|bearded icy naval top hat|bearded legion naval top hat|bearded platinum naval top hat|bearded red naval top hat|bearded rich skull top hat|bearded rotting top naval hat|bearded scallywag naval top hat|bearded skull top hat|beastly prince|beauty of the fire avatar|beleen's crimson cutelasses|berserker's fiendish brutalizers|bestial warlord lamentation blades|bestial warlord's cocytus wails|bestial's helm|bestial's tail|bido's toxic gift blade|billionaire's enemy cane|bird of coeurs|black dragon guardian battle|black dragon's parrot pet|black sun penacho|black tailcoat|blade of the overlord|blademaster assassin dual backwards katana|blademaster assassin dual katanas|blademaster shuriken|blademaster shuriken cape|blademaster's cruelty pet|blades of moonlight|blazing blade & shield of destiny|blazing naval top hat|blessing of aranx|blinding sapphire star mage|blizzard naval moglin|blood & roses|blood hanzo cape|blood hanzo void|blood hawk team|blood kittarian|blood kittarian morph|blood lord plate|blood majesty|blood rage arsenal|blood rage cutlasses|blood red fire flies|blood royalty hood|blood sworn moglin pet|blood sworn samurai|blood titan|bloodied feline claw|bloodied feline claws|bloodletter sacrifice portal|bloodmoon faerie double wings|bloodmoon faerie's scythes|bloodsea captain|bloodsea captain's hat|bloodsea captain's hat+locks|bloodthirsty scytheblades|blue dragon's parrot pet|blue m4tr1x of shadowfall|boatman's hood|bone crusher helm|bone crusher soldier|bonebreaker naval slicer cape|bonefiend manslayer's katanas|bonefiend manslayer's tail|bountyhunter commander's flintlocks|bows|brawny beard+monocle top hat|bright fortress (shop)|bright snowangel's bow|bright snowangel's morph|bright snowangel's morph+locks|bright snowangel's wings|bright soulseeker|brightflame dragonknight winged cloak|brightguard's bladed polearm|brightguard's staff|broken mirror pet|broncolich away gear|broncolich fantasy gear|broncoliches logo gear|brown dragon's parrot pet|brutalhead+3|bubble twig pet|bull minotaur morph|bumba meu boi|burning celestial wings|burning flame mace|burning warforge tank vestments|calavera head|capes & back items|captain of the pink crusader|carnaval das sombras circlet|carnaval das sombras diadem|carnaval das sombras encantado|carnaval das sombras wings|casual wayfarer|casual wayfarer shaded hair|casual wayfarer shaded locks|casual wayfarer shaded sunhat|celestial amadis|celestial amadis helm|celestial celebrant's glasses morph|celestial celebrant's glasses+locks|celestial chevalier|celestial guardian (1)|celestial healer's sparks|celestial sword of nulgath|celestial warrior|celestial warrior helmet|celestial wings of nulgath|ceremonial elven winter garb|ceremonial legion armor|ceremonial nation armor|ceremonial seraph armor|chainbreaker axe|champion's sigil|chaorrupted ruler's dagger|chaorrupter unlocked|chaos eye lamp (l)|chaos eye lamp (r)|chaos lord healer pet|chaos lord mage pet|chaos lord rogue pet|chaos lord warrior pet|chaos spy blades|chaosfang commander's whip|chaotic captain bearded hat+patch|chaotic leisure locks and shades|chaotic life rings|chaotic naval commander morph|chaotic naval commander morph locks|chaotic quibble pet|chaotic summer lesiure shades|chaotic warlock's poppet|charm of the fire avatar|cheese cutters|chevalier hair|chevalier locks|chevalier of love helm|chewbark-a|chibi customizer lae|chibi tiger of igneox|chibi zilla maid|chimera parasitoid crowned morph|chimera parasitoid tail and wings|chimeric pincer blades|chow chow|chronolady naval top hat|chronolord naval top hat|chronomancer captain's shovel|chthonic fiend exsanguinators|classes|classic broncolich gear|classic loyalist team|classic miners team|classic school uniform|classic seahorcs gear|classy naval monocle|cloak of the deathacutioner|clockwork doll|clockwork doll morph|clockwork dolly morph|closed lunar sandwings|cold steel swords|combat sage's reavers|combat sage's shadowed jingasa|contented spectator armor|corrupted doomblade battle companion|cosmic beach bags|cosmic fiend's event horizon|cosmic void of nulgath|count of the red sea morph|count of the red sea visage|cow minotaur morph|cowboy vigilante|cowgirl vigilante|creeper flame jack helm|creeper jack helm|creeper pumpkinlord shroud|crossed overclocked f13nd blade and hammer|crows away team|crows rush team|crows team|cryo assassin of nulgath|cryo assassin of nulgath hood|cryo assassin of nulgath wings|cryocube pickaxe|crystal dragon's parrot pet|crystallis admiral's blade pet|crystallis boardwalk outfit|crystallis canoneer|crystallis railcannon|crystallis rescuer visor|crystallis summer hair+scarf|crystallis summer locks+scarf|crystallis summer ponytail|crystallis summer rescuer|crystallis summer salvation|crystallis summer wear|crystallis voidslayer|crystallis wayfinder sheath|crystallized ice wings|crystallized void blades|cupid avenger|cupid's feathers|cursed fleshrippers|cutie chaos naval top hat|cyber abyssian prowler cut|cyber abyssian prowler locks|cyber abyssian prowler mohawk|cyber armblades|cyber blood guard of nulgath|cyber blood of nulgath|cyber code cape|cyber deadly assassin back blade|cyber deathhunter's hat+hair|cyber deathhunter's hat+locks|cyber doom helm|cyber doomknight|cyber dragonforge blades|cyber headphones|cyber headphones+locks|cyber hongbaoshi blades|cyber j6|cyber j6 helm|cyber legionarius' blade|cyber neesha's horned locks|cyber paladin|cyber paladin helm|cyber petrified fiend dagger|cyber punk|cyber soul mender|cyber spellbound|cyber void of nulgath|cyber wrecker|cyberfiend|cyberg cape|cyberg helmet|cyberg rider|cyberg sword|cyberspace dragon of time katanas|cyberspace dragon of time wing+tail|cycloptic horrorshow|dage x faith cake pet|dage's guard (l)|dage's guard (r)|dage's signed undead axe guitar|daggers|daggers of maddened will|daimon|dapper cane|dark 'n deadly fascinator|dark angelic neesha claws|dark angelic neesha halo|dark angelic neesha's daggers|dark asgardian|dark asgardian hammer|dark asgardian wrap|dark battlemage|dark beach balls|dark blood of nulgath|dark caster pirate captain's hat eyepatch|dark chocolate popsicles|dark code of the m4tr1x|dark coded long glasses|dark coded short glasses|dark conical hat|dark cryptraiser|dark dandy|dark dandy hair|dark diabolika runes|dark dragon of time horns|dark dragon of time horns+locks|dark dragon of time wing+tail|dark dreadhaven general|dark dreadhaven helm|dark guardian's overseer|dark horsehead cane|dark knight's battle hood|dark knight's floating blade battle pet|dark luminous armor|dark mcluck|dark mcluck hat|dark naval handguns|dark necropirate skull|dark overseer's horned locks|dark overseer's locks|dark overseer's wings|dark phoenix plate|dark purple dorian and dorothy|dark rainwalker's closed umbrella|dark scientist j6|dark scientist j6 goggles|dark scientist j6 goggles updo|dark sentinel (l)|dark sentinel (r)|dark shadowslayer a|dark shadowslayer z|dark skyguard rifleman|dark snowangel's hair|dark snowangel's locks|dark snowangel's rune|dark undead leader swords|dark winter hexer orb|darkblood symbiotic sword|darkdweller's backhand spear|darker angelic neesha halo|darker heart locks|darkfiend backblades of nulgath|darkon's madness surfboard|darkside ascension spiked cloak|darkside ascension spikes|darkside ascension werewolf battle pet|dauntless willbreaker|dauntless willbreaker mask|dead aim guns|deadly jester|deadly jester braid|deadly jester hair|deadly jester mask|deadly jester mask+braid|deadly jester scythe|deadly jester snarl morph|deadly krampus|deadly krampus morph|deadman ghoul|deadman's decapitator|death drives|death's requiem blades|deathblood helm|deathblood warrior|deathwalker executions|deathwalker mask|deathwalker masked locks|debris commander's bangs+horns|debris commander's cutlasses|debris commander's guns|debris commander's horns|dekanor's dual disparia|deleuze ice axes|deleuze ice blade battle pet|desaturated void of nulgath|diamond polaris blades|diamond pyre blades|diamond pyre hammers|dimmed falconeer|dimmed falconeer bow|dire lunar wolf|divine tundra warlock horns|divinity bow|doctor why|doom lord vaal and vayle|doom necronaut head pet|doom phoenix away team|doom phoenix reborn team|doom phoenix rush team|doom pirate captain's cutlasses|doom pirate captain's rapiers|doomfiend blades|doomfiend companion battle blade|doomfiend overlord's spikes|double bladed soul devouring katana|dracolichmog zorbak pet|draconic deacon horns|draconic deacon of nulgath|dragonflame coat+rapier|dragonflame pirate's cutlasses|dragonflame pirate's horned hair|dragonflame pirate's horned locks|dragonflame pirate's rapiers|dragonlord commander's flintlocks|dragonlord commander's sabres|dragonmog twilly pet|dragonrune spellsmith|dragonslayer commander's cutlasses|dragonsworn commander's cutlasses|dragonsworn commander's hip cutlass|dragonsworn commander's morph|dragonsworn commander's morph+locks|dragontamer's power wings|drakel warlord|dread knight's maces|dread nachtdurst|dread nachtdurst morph|dread nachtdurst visage|dual androktasia|dual aquatic warrior's fans|dual arata gamer bats|dual blademaster's cruelty|dual boreal katanas|dual chaos dragon pistols|dual cyber hanzamune blades|dual dark azione solo|dual dark dragon of time katanas|dual darkovian pirate knives|dual deathwalker blades|dual dragon of time pistols|dual fallen hollowsky|dual fiendish soul eater|dual galactic void katana|dual glacial warrior's sickle|dual immortal sacrificer maquahuitl|dual infernal void katana|dual kota volleyballs|dual m4tr1x commander's cutlasses|dual mary's blaster bomb|dual mechanized cutlass cape|dual mercy's touch|dual molten lunara|dual molten solara|dual north star brilliance|dual paladinum beams|dual reviled androktasia|dual sea king's arabella|dual sentinel's katanas|dual severed mullion|dual steel maces|dual sundered mullion|dual swanhild's revenge|dual vigilante pistols|duality deckhand beard|duality deckhand locks+morph|ducky naval commander|duel assassin of nulgath|duel cryo assassin of nulgath|dungeon destroyer|dungeon destroyer hood|duskfall heir wings|ebil claws|ebil claws hood|ebil dollmaster mini-scythes|ebil santa cutie|ebil santa hunk|ebony voidcaster flaming head pet|eclipsed fenrir|eira viking headband|elder druid|eldritch pirate crewmember|elegaic mage|elegant naval rapier cape|elegant siren's flames|elegant toxic dolly locks|elegant toxic guy hair|elegant toxic valentine|elevation backblades|elite fortress guard lance|elite ice assassin|elven shag hair|emblazoned competitor's tonfa|emblazoned competitor's tonfas|emerald mariposa wings|emo shocker|enchanted arachnomancer's claymores|enchanted arachnomancer's sickles|enchanted arachnomancer's whips|enchanted attendant|enchanted aurum battle blade|enchanted boardwalk boarder morph|enchanted boardwalk boarder visage|enchanted celestial bard|enchanted celestial bard helm|enchanted celestial bard helm locks|enchanted chaotic naval commander pistol|enchanted cyber frostreaver|enchanted dorsal whips|enchanted dual evanescence|enchanted formal nation blades|enchanted formal nation circlet|enchanted formal nation circlet visage|enchanted formal nation mask|enchanted formal nation mask morph|enchanted frostval shopping bags|enchanted horseshoe defender|enchanted magus grimoire battle pet|enchanted martial arts rokushakubo|enchanted nation ritualist's dual swirling sigils|enchanted obsidian frostreaver|enchanted toy soldier's frostval rapiers|enchanted tropical sand buckets|enchanted tropical shades|enchanted tropical shades morph|enchanted tropical shades visage|enchanted tropical shades+locks|enchanted urban serpent morph|enchanted urban serpent visage|enchanted voracities of nulgath|energy and vitality greeters|envenomed spiked locks|envenomed void spikes|ermine scarf morph|ermine scarf visage|eternal champion|eternal champion's horns|eternal flame of doom|eternal flame of starlight|eternal katana of renunciation battle pet|eternal seraph wings|evil jack helm|evolved adherent mask|evolved laken adherent|evolved pumpkin lord|evolved shadowscythe cloak|excavated glaive: full config|exile officer armor|exile officer hood|exoskeletal warrior|extrapolation fins|fairytale wedding cake|fallen commander's pistol whipper|fallen commander's wings|fancy batkey of creepiness|fancy batkey of creepiness blade|fancy gothic suit|fancy gothic tophat|fancy gothic tophat+locks|fangs of the dishonored|fatalist cosmos daggers|fatalist cosmos greatswords|feathery deathwings|featured artist lqs nulgath|fenix feathered armblades|fenix plume feathers|feral's helm|feral's tail|fest-ebil katanas|festa das cores|festa das cores feathers|festa das cores hair|festa das cores locks|festive archer|festive archer bow|festive archer bow+quiver|festive archer hat|festive archer hat locks|festive fae|festive flight of fae|fiend mauler's diffuse beam|fiend mauler's drone cape|fiend's inception blades|fiend's spear of oblivion|fiendish abomination's gaze|fiendish eternal flame|fiendish locust wings|fiendish magus hat|fiendish monkey king|fiendish monkey king morph|fiendish monkey king staff|fiendish storm orb|fiendish stormbringer armblades|fiendish trickster's daggers|fierce blessing|fierce laser colt pistols|fierce pink pie-rate|fierce scientist j6|fierce scientist j6 goggles|fierce scientist j6 goggles updo|fiery fenix plume|fiery ignition mace|final's dual shadow blades|fir's helm|fir's tail|fire imp|firebird's burning promises|fireborn monk morph|fireborn monk visage|fissure bow|five star general of good|flamberge blade|flaming jack helm|floating daggers of death|flying chocolate eggs|flying dracolich eyes|flying rosy maple moth friend|forbidden pathos blades|forest's blessing cloak|forever provolone|formal vigilante|fortress guardian hood|frigid wolf axes|frigid wolf daggers|frost vampire's kitten|frostball aristocrat cane|frostball garb|frostball hair visage|frostball locks visage|frostberge dagger and shield|frostborne helm|frostborne helm+scarf|frostkissed bataille|frostlorn bonedancer|frostlorn guard|frostlorn hooded skull|frostlorn mystical necro staff|frostlorn warrior|frostval artisan beard|frostval artisan cap|frostval artisan hat|frostval barbarian armor|frostval barbarian sword|frostval giftkeeper battle pet|frostvale ushanka helm|frosty barbarian's helm|frosty barbarian's horns|frosty chinchilla pet|frozen arabesque goatee and horns|frozen arabesque hair and horns|fury fiend's crossed blades|fury fiend's shadow horns|galactic battlemage blades|galactic battlemage morph locks+scarf|galactic void katana|galatea head|galatea mech|galaxy outfit|garnet dragon plate helm|garnet dragon plate sword|garnet plate wings|gauntlets|gaze of forgotten tongues|gaze of the cosmic void|general neesha's claws|general neesha's horned locks|general neesha's majestic tail|general neesha's majestic visage|general neesha's majestic wings and tail|general neesha's techno tail|geodic warrior's dagger|ghastly creeper pumpkinlord cape|ghastly pumpkinlord cape|giftwrapped bludgeons|gigante core fiendblades|gigante force fiendblades|glacial hail guns|glacial warrior helmet|gloam of the fall|goggle-less bearded chronolord top hat|goggle-less chronolady top hat|goggle-less chronolord top hat|gold and roses|gold dragon surfboard|gold dragon's parrot pet|gold m4tr1x of shadowfall|golden brightwing staff|golden commander's resting parrot|golden dragon's baby companion|golden dragonlord's flintlocks|golden dragonlord's sabres|golden egg|golden eternal flame|golden key|golden rune cape|golden warmage wrap|golden x silver flintlocks|goldenstag warrior's helmet|goldenstag warrior's sabers|good king quibbleclaus pet|good omen warhammer|gothic frostval suit|gothy guava grandes|grave altar blades|grave monolith swords|gravefang's furled wings|gravefang's wings|great sawblades of eminence|greater death drives|greatswords of castillonnais|green dragon's parrot pet|green m4tr1x of swordhaven|grid iron death team|grief armor|grief hood|grim dungeon master|grim dungeon master morph|grim dungeon master visage|grim lionheart blades|grimblight commander's cutlasses|grimblight's battlegear|grimoires of the dark seas|grimskull's survival knives|grounds|grímnismál fiend blades|guaranteed demise|guncraft commander's gunwings|guncraft commander's parrot|gunlance|guns|gurgle|gutters of duality|hadopelagic grade handguns|hammer of infinite space|handguns|happy house|happy whoopie|harbinger of destruction swords|harpies away team|harpies rush team|harpies team|havoc sage's reavers|havoc sage's shadowed jingasa|havoc scythe of nulgath|hei gong ji|hei gong ji banners cape|hei gong ji fan|hei gong ji fans|hei gong ji locks|hei gong ji mask|hellion beast cleavers|hellion frogzard|hellion shuriken cyclones|hellion tuskbreaker maces|helmets & hoods|hero of steel|hero of steel mace|hinokami katana pet|hinokami katanas|hipster sweatervest|hollowborn carrion carvers|hollowborn judge guardian battle pet|hollowborn shadow shaper|hollowborn water guns|hongbaoshi blades|hood of malevolence|hood of the dark eclipse|hooded voidfire visage|horcish naval accoutrements|horned cyberspace dragon of time hair|horned cyberspace dragon of time locks|horned matrix hanzo void|horned paladinslayer helmet|horns of the jaan|hypefiend's facemask|hypefiend's locks+facemask|icicle imp battle pet|icy blades of doom|icy claws hood|icy claws suit|immortal lionslayer|immortal sacrificer macanas|immortal sacrificer shield|immortal void blades|immortal void helm|immortal void swords|incendiary cutlasses|incendiary rapiers|inculpable underworld kitty|infernal hunter batons|infernal hunter rocket launchers|infernal regina flintlocks|infernal void katana|inferno soul ronin morph|insatiable death drives|insectoid broodfiend antennae|inverted elegaic mage|inverted naval moglin|ionic daggers|iridescent nereidian hair|iridescent nereidian locks|iridescent nereidian majesty|ironwood's helm|ironwood's tail|irredeemable fiend blades|isidore's shielded temperance|island retreat lad's hat|island retreat lass' hat|islander quibble pet|jaan sentinel|jaan sentinel helm|jaan's ward blade|jagged fiend sneer of nulgath|jimmy the shark's eye|joyous traveler longswords|joyous traveler's lyre|justified life rings|justified summer crown morph|justified summer diadem visage|justified summer locks and shades|justified summer lounger|justified summer shades|kaminari focus cape|karmic retribution|kathoolian pincers|kathoolian rippers|kawaii cupid locks|kawaii cupid shag|kawaii school uniform|kezeroth the worldsaver|kezeroth's armor|kezeroth's cape|kezeroth's helm|kindred spirithunter|king altemog|king alteon surfboard|king of the court cape|la's sleeveless brawling gear|lady of the woods|lady rotting naval top hat|laken the evil|laser hanzo void katana|laser hanzo void katanas|lassy icy naval top hat|lazer blade of times|league competitor's cap morph|league competitor's capped locks morph|league competitor's emblazoned garb|league competitor's gun|league competitor's guns|left sock sheathed cutlasses|legacy nation blade|legacy nation blades|legacy nation cloak|legion beast carvers|legion evocatus's spadas|legion shadowcats armor|legion war wraith swords|legion war wraith's horns|leia mogana|leonides guard captain|leonides helm|leonides lord commander|leviathan slayer's morph|light thief pistols|lightning backblades|lightning clawshood|lightning clawsuit|lightning knuckle daggers|lightning knuckle sword|lightning santa cutie|lightning santa hunk|lightovian lycan castle|lionslayer's soul whip|lolosian corsairs|lolosian corsairs away team|lolosian corsairs rush team|looking glass cutlasses|lord of the forest|lord soul blades|loremaster mogya|lovely hood of the eclipse|loyalist away gear|loyalist away team|loyalist rush team|loyalist team|luck dragon pet|lucky red monkey babies|luminous warrior's hood|lunam domini captain's skull|lunar sand crest|lunar sand knight|lunar sand spear|lunar sand sword|lunar sand wave|lunar thief pistols|lycan of nulgath|lycan of nulgath helm|lycan of nulgath sword|ma'am's monocle top hat|maces|mad pirate-smith's tricorn classic morph|mad pirate-smith's tricorn+classic hair|mad weapon smithing tools|magia keras visage|magical hammers of time|magical mermariner|magical superstar|magitech clawblades|magna draconic regalia blades|magna draconic regalia daggers|magna draconic regalia swords|magus of nulgath catalyst|male galactic naval top hat|male rotting naval top hat|malefic curse pistols|mallet of vindication|mammoth team|man of steal|maned nemean slayer helm|maraca of doom+15|maraud of the minotaur|mariachi memet|marvel-ous dual photon guns|masque of red death|master twang pet|matrix hanzo void|matrix hanzo void cape|matrix hanzo void helm|matrix hanzo void katana|matrix hanzo void katana cape|mawa|maz mogata|mecha gear: mediator|mecha leprechaun suit|mecha mana blasters|mediator visor|mediator wings|melting snowman pet|memet kigu|memet kigu hair|memet kigu locks|memet kigu tail|memet's dream surfboard|men's emblazoned back jacket|merry silver pistols|michet pet|midnight drosselmeyer pet|midnight hanzo cape|midnight hanzo void|midnight nutcracker|miners away team|miners rush team|miners team|mini aranx pet|minotaur of war!|mirrored eternal dragon celebration outfit|misc. items|miss galactic naval top hat|miss legion naval top hat|miss red naval top hat|missy scallywag top hat|mistique phoenix blades|mochi mochi|mockingslayer|moglitech|molten destruction blade|monster grin morph|monster queen commander's cutlasses|monster queen commander's hat+locks|monstrous claws|moonbeast cutlasses|moonpetal & starlight|mortimer the mischievous|mr. chaos naval top hat|mr. monocle top hat|mr. red naval top hat|mr. scallywag top hat|mrs. platinum naval top hat|muenster monsters team|mutant pumpkin lord|mutative broodfiend daggers|mutative broodfiend talons|mysterious skew pet|mystic water floaties|mystical eternal flame|mystical holiday trick blades|mystical oceanic butterflies+wrap|mystical sentinel's katana|mystical ward|na'al's cutlasses|nachtdurst cape and wings|narwhalslayer swords|nation cloak|nation dragonbane blades|nation dragonbane cleavers|nation phalanx|nation phalanx arm blades|nation phalanx blades|nation phalanx daggers|nation phalanx visage|nation phalanx visage+locks|nation vampire mask|nation vampire mask+locks|nation's draconic soldier|nation's draconic soldier broadswords|nation's draconic soldier's sword|nation's draconic spiked tail|nation's draconic visage|natural druid|naval dark caster eyepatch cap|naval dark caster eyepatch hat|naval dark caster scarf eyepatch+locks|nebula dragonslayer|nebula dragonslayer blade|nebula dragonslayer boosters|nebula dragonslayer helm|necklaces|necro crewmember's cutlasses|necro paragon broadsword battlepet|necro paragon minion battlepet|necrofleet on your back|necrofleet pet|necromancer fiend|necromancer fiend helm|necromancer fiend hood|necromancer fiend spikes|necromancer fiend staff|necronaut head pet|necronyancer claws|nemean slayer accoutrements|netherworld howl and shield|neveya's laser blade of joy|nightfall fledgling morph|nightfall fledgling visage|nightfall heir eyepatch|nightfall heir patch|nightstalker's potion pet|nightwatch samurai|noble naval commander mask|noble naval commander masked bicorne|nocturnal ravagers|noel marauder axes|noel marauder bearded helm|noel marauder cape|noel marauder staff|noel maurader|non-euclidean tentacles|northern aurora|northern aurora crown|northern aurora hair|northern twilight|northern twilight crown|northern twilight hair|noxious cloud of gas|nubble pet|nulgath|nulgath face morph|nully claws|nully claws morph|nyx zweihanders|oathkeeper array|oathkeeper halo|oathkeeper shroud|obsidian aerodux warmage|obsidian centaur beard|obsidian centaur warlord's cloak|obsidian centurion commander helm|obsidian cryomancer hat|obsidian dragonlord's horns|obsidian frostreaver|obsidian icemancer|obsidian mini-taur battle pet|obsidian rhiannon's blades|obsidian void blades|obsidian void katana|obsidian void katanas|obsidian warmage wrap|obsidian wyvernlord wings|ocean water moglin|octarine scythe|oishii's li'l helper dragon|oni to kijo|onryo malison cutlasses|onyx doomfire warlord|onyx dragon of time|onyx shinobi katana+sheath|open lunar sandwings|orange dragon's parrot pet|ornate adherent mask|otherworldly chibifar0 doll|overclocked blade of abezeth|overclocked f13nd blades|overclocked f13nd hammers|oversoul gravelyn locks|paintbender|paintbender horns+hair|paintbender horns+locks|paladin pirate captain's cutlasses|paladin pirate captain's rapiers|paladin slayer captain's morph|paladin slayer captain's visage|paladinslayer's rotted cape|paragon juggernaut's war hammers|parasitic decay blades|parasitic necro nymph|parasitic spine rippers|party pulse shakes|passaro de fogo moglin|pastel skyguard captain|pawa|peg leg pirate pet|peppermint lights-out bats|petrified fiend battle pet blade|petrified fiend mace|pets|pikadragon pet|pink chibi tiger|pink werepyre slayer|pink werepyre slayer helm|pink werepyre wings|pink witch armor|pinkomancer skeleton|plasma pyro|plasma pyro blade|plasma pyro cape|plasma pyro helm|plate of the garnet dragon|platinum celestial templar guardian|platinum eternal champion|platinum eternal champion's horns|pluma de boitata staff|polar beast blades|polearms|pomegranate twist|possessed grave altar blades|possessed spiritual cleavers|pretty eternal flame|prisma bubble wand|prisma pop|prisma pop hair|prisma pop locks|prismatic double wings|prismatic moon's hair'do|prismatic neon shadow|prismatic neon shadow morph|prismatic revontheus cultist horns|prismatic revontheus cultist horns+locks|prismatic shadow of the dragon|pronged warforge blades|proto dark caster combat runes|pumpkin lord armor|pumpkinlord creeper vines|purified archfiend's blade|purple dragon's parrot pet|purple m4tr1x of swordhaven|pyroclastic female visage|pyroclastic male visage|pyroclastic water guns|pyromancer evolution|pyromancer evolution helm|quatropedes|queen iona's mourning morph|queen victoria surfboard|rabid's helm|rabid's tail|radiant blood fiend crest|radiant phoenix blades|rage against the scythe|rainbow crocodile|rampage blademaster|rampage blademaster arms|rampage lady arms|rare deathhunter armor|raven death wings|raven king & queen|raven queen scythe|ravenlord commander's cutlasses|ravenlord commander's pet|ravenlord commander's sabers|ravenous reaver|ravenous reaver blade|ravenous reaver daggers|ravenous reaver helm|ravenous reaver spines|raziel's chevalier wings|razorkiss head|razorkiss mech|reality breaker beanie visage|red dragon's parrot pet|red iron dragonforge blades|red tide dragon|red-hot swank hair|red-hot swank locks|red-hot swank sword cane|red-hot swank valentine|regal rimeblossom crowned hood|reincarnated fiend's orb pet|relentless pursuer battle companion|renaissance courtier mask|renaissance courtier masked locks|resplendent polaris blades|resting hellion cleaver|restless stone cleavers|reversed aletsch glacier daggers|reversed seabutcher's twinblades|revontheus legacy battle master|revontheus legacy patch|rifles|rimeblossom sidhe house guest|rings of power|riptide blades|rockstar amp pet|rockstar stage set pet|rogue fiend katana of nulgath|rogue fiend of nulgath|rose flaming fists|rose warrior coif|roses and gold flame|rosy royal wedding garb|royal beach tent|royal serpent fan|royal wings of brightfall|ruler of light justice blades|ruler of shadows doomblades|runes of the void witch|s.s. doom captain monstrous morph|s.s. doom captain's pistols|s.s. phantom backup cutlass|sakura blossom morph|sakura blossom morph+locks|sakura dragon's parrot pet|samurai fiend cloak|sand buddy pet|sandsea enchanter|sandsea enchanter sword|sanguine vampire|sanguine vampire cape|sanguine vampire tophat|sanguine vampire tophat+locks|santa ferret|sapphire beach jacket|sapphire beach parasol|sapphire bunny ears+locks|sapphire glasses+hair|sapphire locks+accessories|sapphire star wizard hat|satyrs away team|satyrs rush team|satyrs team|savage sword bandana|savage sword tresses|scarred infernal flintlocks|scion of embers|scourge overlord|scourge overlord morph|scythe of the celestial guard|sea guard diver morph|sea guard diver visage|sea guard flotation boards|sea guard pulse guns|sea guard ripple guns|sea steel cutlasses|sea steel machetes|seabutcher's twinblades|seahorcs away gear|seahorcs team|sentinel's blazing blade of destiny|seraphic flag|seraphic gunslinger|seraphic naval commander's cutlasses|seraphic naval commander's parrot|seraphic pistol and cannon|seraphic water rifles|shadow aristocrat cane|shadow aristocrat fan|shadow autumnal dragon battle pet|shadow dragon's parrot pet|shadow duelist's doom rapiers|shadow fox companion|shadow inbunche|shadow laser colt pistols|shadow magus short sword|shadow nightmare j6|shadow ninja battle guardian|shadow ninja battle warden|shadow of the dragon|shadow oni mask, hair+tricorn|shadow oni mask, locks+tricorn|shadow oni's cutlasses|shadow oni's lamp cape|shadow oni's mystical cutlasses|shadow oni's pistols|shadow solar-edge armblade|shadow solar-edge armblades|shadow solrac's legacy|shadow solrac's legacy locks|shadow solrac's shaved head|shadow soulseeker battle pet|shadow void of nulgath|shadow werepyre slayer|shadow werepyre slayer helm|shadow werepyre slayer sword|shadow werepyre slayer swords|shadow witch|shadow witch helm|shadow witch locks|shadow witch wand|shadow witch wrap|shadow zorbak pet|shadow's costume|shadow's guard blade|shadowball pet|shadowcats away gear|shadowcats gear|shadowed drow helm|shadowed gothika|shadowed tentacle growth|shadowfire eternal flame|shadowfire staff|shadowflame commander's bright rune|shadowflame commander's cutlasses|shadowflame commander's dark cutlasses|shadowflame commander's dark rapiers|shadowflame commander's morph+scarf|shadowflame commander's rapiers|shadowflame dragon helm|shadowflame dragon pet|shadowflame dragon spear|shadowlord commander's battle morph|shadowlord commander's cutlasses|shadowlord commander's dark cutlasses|shadowlord commander's dark rapiers|shadowlord commander's rapiers|shadowlord commander's scarf+tricorn|shadowmech battle boosters|shadowmech battleaxes|shadowmech faceguard|shadowscythe flame|shadowstrike mystic morph|shattered glass cutlasses|shattered spellblade|sheathed androktasia|sheathed argent ace|shining blade of glory|shinobi kao|shinobi senshi|shrouded chaos fiend head|sienna fall cane|silent angel of revontheus|silent deathwing morph|silent deathwing visage|silent void blades|silent void katanas|silent wanderer blood emperor butterfly|silver shotgun on your back|silver tentacle wings|silverstag warrior's helmet|silverstag warrior's sabers|sinister life rings|sinister summer shades|sinister summer shades and locks|sir legion naval top hat|sir platinum naval top hat|skull and googles|skull spider|skullbound bun+horns|skullbound shag+horns|skullmask|skyguard commander's cane|skyguard infernal hunter|skyguard infernal hunter hair|skyguard infernal hunter locks|skyguard infernal hunter visor|skyguard solar colonel morph|skyguard solar colonel visage|slasher's top hat|slasher's top hat+locks|sleek gothic locks and shades|smell so bad|smelly flies|smitten noble morph|smooth billionaire suit|smooth billionaire tophat|smooth billionaire tophat+moustache|sneevil boombox pilot pet|sneevil head pilot|sneevil pilot's paper planes|snowshade carrion carvers|sol dominus captain's skull|solar dragon rapiers|solar entity|solar morph|solstice pulse blades|soul devouring katanas|soul devouring sickles|soul weaver's battle morph+dreads|soul weaver's battle morph+hair|soul weaver's battle morph+locks|souldevourer cloak+blade|soulreaper's katanas|soulsworn of eos morph|soulsworn of eos visage|soulweaver naval ponytail|soulweaver naval swoop|space marine|space marine helm|space voyager twig|spellblade backblade|spellsword daggers|spellsword's hair+scarf|spellsword's locks+scarf|spider witch|spirit of conquest|spirit of death|spirit of famine|spirit of war|spookeasy chops|spookeasy locks|spookeasy morph+beard|spookeasy morph+locks|spookeasy nightmare|spruce's helm|spruce's tail|staffs|stealth ops cold steel kukris|stellar battlemage blades|stellar battlemage locks+scarf|stellar battlemage scarf|stellar battlemage visor+scarf|sternlord's aurum blades|stinky cheese suit|stygian navigator's lanterns|stygian navigator's rapiers|summer seraph hair and shades|summer zilla floaties|sunrise heliconius wings|sunset cottage|supernova fortress guard|supernova octarine orb|surprise whoopie|swanky top hat|swanky white top hat|sweet chinchilla|sweet star sword breaker|sweet star sword breakers|sweet treat twig|swordhaven pirate captain rapier|swords|swords of isthmia|tainted naval hook+cutlass|tainted naval wave blades|talon grip octarine staff|talon grip staff|tana's autographed board|tarnished guardian wings|tattered pumpkinlord shroud|tattooed electric guitar cape|techno armored spear|techno dragon spear|techno natural wings|techno neesha's claws|techno werepyre wings|techtronic bike helmet|techtronic biker|thalassarathic armaments|thalassarathic rippers|the brutalizer|the mini doomed voyager|the moon's bearer|the seekers of chaos|thorn guard of nulgath|thorn of nulgath|thorn of renunciation battle pet|tidewalker's hair morph|tidewalker's locks morph|tidewalker's wrapped spear|tidewalker's wrapped trident|tigers away team|tigers team|timeseeker|tiny chaos fluffy pet|tome of the dark seas|top hat 'n tresses|toxic commander's anchor cape|toxic naval commander's cutlass|toy soldier morph|toy soldier visage|tribal chieftains away team|tribal chieftains rush team|tribal chieftains team|tridents of isthmia|trollic naval accoutrements|tuba lord bard|twig's voyager battle gear|twig's voyager battle helm|twig's voyager space saber|twig's voyager thrusters|twilight monarch wings|twilight victory laurel|twisted blade of the pumpkinlord|ultima vordread axes|ultimate chaos demolisher helm|ultimate destroyer's dual axes|ultra elemental warrior armor|ultra flame titan spirit pet|ultra sneevil package specialist|uma pyromaniac far0|umbral claws|undead adept assassin backblades|undead adept assassin daggers|undead adept assassin horns|undead adept assassin mask|undead guard (l)|undead guard (r)|undead leader sword battle pet|undead leader swords|undead leperchaun|undead lord chuckles mask|undead paladinslayer|undead trophyhunter|underfiend trophy skulls|underglade scavenger|underglade scavenger horns|underglade scavenger morph|underglade scavenger reaver|underglade scavenger reavers|underglade scavenger wings|underworld adept assassin|underworld angelos spear|underworld deathfiend's gaze|underworld deathfiend's morningstars|underworld eminence cloak|underworld fury blaze blades|underworld horc morph|underworld leviathan slayer|underworld leviathan slayer's blade|underworld leviathan wings+tail|underworld lone wolf rider|underworld prisoner's companion|underworld robber|underworld sacrificer|underworld shadowscythe cloak|underworld soul ally|underworld soul weaver's spear|underworld stealth breach ops|underworld wrathfire katanas|unlucky exploding kitten|unlucky leperchaun|unlucky pirate moglin|use items|uw3017 shield|uw3017 shield helm|vampire bat companion|vampire pirate captain's rapiers|vampiric noble's cape|vanta shadow knight's axes|vanta shadow knight's back blade+cloak|vanta shadow knight's katanas|vanta shadow knight's swords|vanta shadow knight's vengeances|venom liquidator firearms|vigilante baseball bat|vigilante golf bag|vigilante mask|villain of steel|vindicator naval's claymore|vindicator naval's hilts|void broodfiend|void broodfiend pincers|void commander face|void commander sword battle pet|void dragon defender|void dusk glaives|void gate cape|void gatekeeper's crossed runed blade|void gatekeeper's horned hair|void gatekeeper's horned locks|void gatekeeper's spear|void guardian (shop)|void oni sedge hat|void paladin slayer blade battle pet|void quibble pet|void walker|void walker helm|void walker horns morph|void walker spear|void walker sword|void witch|void witch's hat|void witch's orb|voidfiend symbiote horned morph|voidfiend symbiote's battle helm|voidfire blades|volleyball pet|wands|war's helm|warhorses team|wayward warrior's blades|werepyrate battle pet|westion commander's flintlocks|whips|white dragon's parrot pet|white horsehead cane|white tailcoat|white top hat 'n tresses|willbreaker's implements|winged abraxas angel cowl|winged abraxas angel hood|winged helm of aerodu|wings of hope|wings of infinity|wings of the pain|winter hexer|winter spirit companion|wolf's honor rapiers|women's emblazoned back jacket|world's core blade battle pet|world's core blades|wrapped pearl of light staff|wrathful lich's orb pet|wretched helmet|wretched widowmaker|xan's flaming skull|xl party pulse shakes|yeti destroyer|yeti destroyer horned hair|yeti destroyer horned locks|yokai oni mask, hair+tricorn|yokai oni mask, locks+tricorn|yokai oni's cutlasses|yokai oni's guardian cutlasses|yokai oni's lamp cape|yokai oni's mystical cutlasses|yokai oni's pistols|zombie dragon pet|zorbak b huffy";

/* Generated from assets/wikidot-theme.css by tools/make-theme-js.py.
   boot.js lays this down before first paint so the wiki can never
   render bare - do not edit by hand, refresh the css and rerun. */
const AQWE_WIKIDOT_CSS = "/* AQW Wiki Enhanced - bundled copy of the wiki's own three theme sheets\n   (base, shiny, live-theme; fetched 2026-07-11 from the page's @import URLs).\n   boot.js injects this as the documentElement's FIRST child on every page,\n   so the page's own sheets sit later in document order and win every tie -\n   the bundle only ever shows through when the originals die (mixed content,\n   CDN hiccup, cache weirdness), and the wiki never loses its skin. Refresh\n   by re-saving the three URLs and rerunning tools/make-theme-js.py; keep\n   the banner @import as the first rule. It points at wdfiles because the\n   wikidot.com module URL answers 302 text/html - only the wdfiles mirror\n   serves real text/css on both schemes. */\n@import url('https://aqwwiki.wdfiles.com/css:banner/code/1');\nbody{\n\tmargin: 0px;\n\tpadding: 0px;\n}\n\n\n/* general font settings */\nbody\n{\n\tfont-family: verdana,arial,helvetica,sans-serif;\n\tfont-size: 0.82em;\n}\n\n\n\n\n/* HEADINGS */\n\nh1,h2,h3,h4,h5,h6{\n\tfont-family: \"Trebuchet MS\", Trebuchet, Verdana, Arial, Helvetica;\n}\n\nh1{\n\tfont-size: 190%;\n\tfont-weight: normal;\n}\nh2{\n\tfont-weight: normal;\n\tfont-size: 150%;\n}\nh3{\n\tfont-weight: bold;\n\tfont-size: 130%;\n}\nh4{\n\tfont-weight: bold;\n\tfont-size: 120%;\n}\nh5 {\n\tfont-weight: bold;\n\tfont-size: 100%;\n}\nh6 {\n\tfont-weight: bold;\n\tfont-size: 90%;\n}\n\nimg{\n\tborder-width: 0px;\n}\n\nblockquote{\n\tborder: 1px dashed #999;\n\tpadding: 0 1em;\n\tbackground-color: #f4f4f4;\n}\n\ntable {\n\tempty-cells: show;\n}\ntd {\n\ttext-align: left;\n}\n\na{\n\tcolor: #00A;\n}\na:hover{\n\tbackground-color: #EEE;\n}\n\nh1 a{\n\ttext-decoration: none;\n}\n\nbody.wait, body.wait *{\n\tcursor: wait;\n}\n\nform{\n\tmargin: 0; padding: 0;\n}\n\na.newpage{\n\tcolor: #933;\n}\n\n\n/*\n* \t\tLAYOUT \n*/\n\n#container-wrap-wrap {\n\tposition: relative;\n}\n\n#page-content{\n\t\n}\n\n#container {\n\tmargin: 0;\n\tpadding: 0;\n}\n\n/* header */\n\n#header {\n\tposition: relative;\n\tz-index: 30;\n\theight: 7em;\n}\n\n#header h1{\n\tmargin: 0;\n\tpadding: 0;\n}\n#header h2{\n\tmargin: 0;\n\tpadding: 0;\n}\n\n#content-wrap{\n\tpadding:0; margin:0;\n}\n\n/* fixes the peekaboo bug in most of the themes (ie6, ie7)*/\n#content-wrap {\n\t_height: 1%;\n\tmin-height: 1px;\n}\n\n\n\n/* side-bar */\n\n#side-bar{\n\tfloat: left;\n\twidth: 14em;\n\tpadding: 1em;\n\tmargin: 0 0 1em 0;\n\tclear: left;\n\t\n}\n\n#side-bar ul{\n\tpadding: 0 0 0 2em; margin: 0.5em 0;\n/*\tpadding-left: 2em; margin-left: 0;*/\n}\n\n\n\n#page-title{\n\tmargin: 0 0 0.5em 0;\n\tpadding-top: 0.5em; /* Firefox bug? */\n\tfont-size: 200%;\n\tborder-bottom: 1px solid #666;\n}\n\n#breadcrumbs{\n\tmargin-top: -0.5em;\n}\n\n#main-content{\n\tmargin-left: 17em;\n\tpadding: 0 1em;\n}\n\n/* * html #main-content {height: 1%;} */\n\n/*#main-content {position: relative;}*/\n\n/* replaces in-line style of the element */\n#page-info-break {\n    clear: both;\n    height: 1px;\n    font-size:1px;\n}\n\n#page-info{\n\tclear: both;\n\ttext-align: right;\n\tfont-size: 87%;\n\tmargin: 2px 2px;\n}\n\n.page-tags{\n\tclear: both;\n\ttext-align: left;\n\tmargin: 10px 0 0 0; padding: 0 2px;\n}\n.page-tags a{\n\tmargin: 0 3px;\n}\n\n.page-tags span{\n\tpadding-top: 2px;\n\tborder-top: 1px solid #BBB;\n\tfont-size: 85%;\n}\n\n/* footer */ \n\n#footer{\n\tmargin-top: 5px;\n\tpadding: 3px 10px;\n\tclear: both; \n\toverflow: hidden; \n}\n\n#footer .options{\n\tfloat: right;\n\tfont-size: 90%;\n\tpadding: 1px 0;\n\t\n}\n\n#footer p {\n\tmargin: 0.2em 0;\n\tpadding: 0;\t\n}\n\n#license-area {\n\tpadding: 0.5em 0;\n\tcolor: #555;\n\ttext-align: center;\n}\n\n\n/*\n*\t\tNAVIGATION ELEMENTS\n*/\n\n/* top-bar elements */\n\n#search-top-box{\n\tposition: absolute;\n\tright: 1em;\n\ttop: 3em;\n\tz-index:10;\n\t\n}\n\n#search-top-box input.empty{\n\tcolor: #AAA;\n}\n\n\n\n#login-status{\n\tposition: absolute;\n\tright: 10px;\n\ttop: 10px;\n\toverflow: visible;\n\tz-index:25;\n}\n\n@-webkit-keyframes blinker {\n    from { opacity: 1.0; }\n    to { opacity: 0.0; }\n}\n\n#login-status > a > strong {\n    /* Firefox/Opera */\n    text-decoration: blink;\n\n    /* WebKit */\n    -webkit-animation-name: blinker;  \n    -webkit-animation-iteration-count: infinite;  \n    -webkit-animation-timing-function: cubic-bezier(1.0, 0, 0, 1.0);\n    -webkit-animation-duration: 1s; \n}\n\n#account-options{\n\tposition: absolute;\n\tbox-sizing: border-box;\n\t-moz-box-sizing: border-box;\n\twidth: 15em;\n\tright: 0;\n\tpadding: 0;\n\tz-index: 40;\n\tbackground-color: white;\n\tdisplay: none;\n\tborder: 1px solid #888;\n}\n\n#account-options ul{\n\tdisplay: block;\n\tmargin: 0; padding: 0;\n\tlist-style: none;\n}\n#account-options li{\n\tdisplay: block;\n\tmargin: 0; padding: 0;\n\t/*width: 100%;*/\n}\n#account-options li a{\n\tdisplay: block;\n\tbox-sizing: border-box;\n\t-moz-box-sizing: border-box;\n\tpadding: 2px 5px;\n\tz-index: 40;\n\t/*width: 100%;*/\n}\n\n#account-options li a:hover{\n\tcolor: black;\n}\n#account-topbutton{\n\tfont-size: 80%;\n\tfont-weight: bold;\n\tpadding: 0 5px;\n\tborder: 1px solid #888;\n\tmargin-left: 5px;\n\ttext-decoration: none;\n\tbackground-color: #FFF;\n}\n\n/* top-bar menu (inside #header) */\n\n#top-bar{\n\tposition: absolute;\n\tright: 1em;\n\tbottom: 0px;\n\tz-index:0;\n}\n\n\n#top-bar ul{\n\tdisplay: block;\n\tmargin:0; padding:0;\n\tlist-style:none;\n}\n#top-bar li{\n\tlist-style: none;\n\tfloat:left;\n\tmargin: 0 5px;\n\tpadding:0;\n\t\n}\n#top-bar li ul{\n\tpadding: 0;\n\tmargin: 0;\n\twidth: 12em;\n\tborder: 1px solid #EEE;\n}\n\n#top-bar  li ul li{\n\tpadding: 0;\n\tmargin: 0;\n\t/*width: 12em;*/\n\tdisplay: block;\n\tfloat: none;\n}\n\n\n\n#top-bar li a{\n\ttext-align: center;\n\tdisplay: block;\n\tmargin: 0;\n\tpadding: 1px 1em;\n\ttext-decoration: none;\n}\n#top-bar a:hover {\n\tbackground-color: #FFF;\n\ttext-decoration: underline;\n}\t\n\n#top-bar li ul li a{\n\twidth: 10em;\n\ttext-align: left;\n\tbackground-color: #FFF;\n\tborder: none;\n}\n#top-bar li ul li a:hover{\n\n}\n\n#top-bar li ul {\n\tposition: absolute;\n\t/*left: -999em;*/\n\tvisibility: hidden;\n}\n\n#top-bar li:hover ul, #top-bar li.sfhover ul {\n\t/*left: auto;*/\n\tvisibility: visible;\n}\n\n/* side-bar */\n\n\n/* \n*\t\tINTERFACE ELEMENTS \n*/\n\n.edit-section-button{\n\tmargin-top: 0.7em;margin-right: 0.5em;\n\tpadding: 0 0.5em;\n\tfloat:right;\n\t\n\tbackground-color: #FFF;\n}\n\n#edit-section-content{\n\tborder: 1px solid #66A;\n\tpadding: 0 1em;\n}\n\n.page-options-bottom{\n\tmargin: 4px 0;\n\ttext-align: right;\n\theight: 1%; /* for shitty IE opacity */\n\tline-height: 150%;\n\n}\n.page-options-bottom a{\n\tmargin: 2px 2px;\n\tfont-size: 95%;\n\tpadding: 0 8px;\n}\n\n.page-watch-options{\n\tfont-size: 95%;\n\ttext-align: right;\n}\n\n.page-watch-options a{\n\ttext-decoration: none;\t\n}\n\n.page-watch-options a:hover{\n\ttext-decoration: underline;\t\n}\n\n.change-textarea-size{\n\tfloat: right;\n\ttext-align: right;\n\tpadding-right: 7em;\n\tpadding-left: 1em;\n}\n.change-textarea-size a{\n\tcolor: black;\n\tbackground-color: #EEE;\n\tborder: 1px solid #BBB;\n\tborder-width: 0 1px 1px 1px;\n\tpadding: 2px 4px;\n\tfont-size: 120%;\n\ttext-decoration: none;\n}\n\n\n.edit-help-34{\n\tmargin-top: 2px;\n}\n\n.preview-message{\n\tposition: absolute;\n\tright: 2em;\n\tborder: 1px dashed #888;\n\tpadding: 0.5em 1em;\n\tbackground-color: #FDD;\n\tmax-width: 20em;\n\topacity: 0.9;\n\tfilter: alpha(opacity=90);\n        z-index: 1;\n}\n\n#page-version-info{\n\tposition: absolute;\n\tright: 2em;\n\tborder: 1px dashed #888;\n\tpadding: 0.5em 1em;\n\tbackground-color: #EEF;\n\tmax-width: 20em;\n\topacity: 0.95;\n\tfilter: alpha(opacity=95);\n}\n\n#lock-info{\n\tbackground-color: #F3F3F3;\n\tborder: 1px solid #CCC;\n\tpadding: 0.5em 1em;\n\tmargin: 1em 0;\n}\n\n#action-area{\n\twidth: 100%;\n\tpadding: 0 0 1em 0;\n}\n\na.action-area-close{\n\tfloat: right;\n\tmargin: 2px 2px;\n\tfont-size: 95%;\n\tpadding: 0 0.7em;\n}\n\na.action-area-close:hover{\n\tbackground-color: #DDD;\n}\n\n/* FUNCTIONAL ELEMENTS */\n\n.odate{\n\tdisplay: none;\n}\n\n.wiki-email{\n\tvisibility: hidden;\n}\n\n\n\n/* \n*\t\tWIKI-SPECIFIC ELEMENTS \n*/\n\n\ntable.wiki-content-table{\n\tborder-collapse: collapse;\n\tborder-spacing: 0;\n\tmargin: 0.5em auto;\n}\ntable.wiki-content-table td{\n\tborder: 1px solid #888;\n\tpadding: 0.3em 0.7em;\n}\ntable.wiki-content-table th{\n\tborder: 1px solid #888;\n\tpadding: 0.3em 0.7em;\n\tbackground-color: #EEE;\n}\n\n\n\n\n#toc{\n\tmargin: 1em auto 1em 0;\n\tpadding: 0em 0.5em;\n\tborder: 1px dashed gray;\n\tbackground-color: #F7F7F7;\n\tdisplay: table;\n\t\n}\n\n#toc .title {\n\tfont-weight: bold;\n\tmargin: 0.2em 0  ;\n\tpadding: 0 2em;\n\ttext-align: center;\n}\n\n#toc #toc-action-bar{\n\tpadding: 2px;\n}\n\n#toc-list{\n\tmargin: 0.5em 0;\n}\n#toc.floatright{\n\tfloat: right;\n\tmargin: 1em;\n}\n#toc.floatleft{\n\tfloat: left;\n\tmargin: 1em;\n}\n\ntt{\n\tfont-family: 'Andale Mono', 'Courier New', Courier, monospace; \n\tfont-size: 98%;\n}\n\n\npre{\n\tfont-family: 'Andale Mono', 'Courier New', Courier, monospace;\n}\n\n.code { \n\tborder: 1px dashed #DDD;\n\tbackground-color: #F7F7F7;\n\tfont-family: 'Andale Mono', 'Courier New', Courier, monospace;\n\tpadding: 0 1em;\n\tmargin: 0.4em 0;\n\toverflow: auto;\n}\n\ncode {\n\tfont-family: 'Andale Mono', 'Courier New', Courier, monospace;\n}\n\n.math-equation{\n\ttext-align: center;\n\tpadding: 0.5em 0;\n\theight: 1%; /* for IE to blink ;-) */\n    display: none;\n}\n.equation-number{\n\tfloat: right;\n\tmargin-top: 1em;\n\tfont-size: 110%;\n}\n.math-inline {\n    display: none;\n}\n\n#MathJax_Message {\n    display: none !important;\n}\n\n.math-inline span.merror {\n    color: red !important;\n}\n\na.inline-math-error {\n    padding: 0 0.5em;\n    font-weight: bold;\n}\n\na.math-equation-error {\n    padding: 0 2em;\n    font-weight: bold;\n}\n\ndiv.wiki-note{\n\twidth: auto;\n\tmargin: 0.5em 5em;\n\tborder: 1px solid #999;\n\ttext-align: center;\n}\n\n.footnote .f-heading, .equation .e-heading, .reference .r-heading{\n    font-weight: bold;\n}\n.footnote .f-content, .reference .r-content{\n    margin: 0.5em 0;\n}\n.footnote .f-footer, .equation .e-footer, .reference .r-footer{\n    font-size: 90%;\n}\n\n.footnotes-footer{\n\tmargin: 0; padding: 0.5em 0;\n\t/*border-top: 1px solid #CCC;*/\n\theight: 1%;\n}\n.footnotes-footer .title{\n\tmargin: 0.5em 0;\n\tfont-size: 130%;\n\tfont-weight: bold;\n}\na.footnoteref{\n\tdisplay: inline-block;\n}\n\n.bibitems{\n\tmargin: 0; padding: 0.5em 0;\n\t/*border-top: 1px solid #CCC;*/\n}\n.bibitems .title{\n\tmargin: 0.5em 0;\n\tfont-size: 130%;\n\tfont-weight: bold;\n}\n\n.bibitem{\n\theight: 1%; /* for IE to blink ;-) */\n}\n\na.bibcite{\n\tdisplay: inline-block;\n}\t\n\n.image-container{\n\tpadding: 1em;\n}\n\n\n.image-container.aligncenter{\n\ttext-align: center;\n}\n\n.image-container.alignright{\n\tpadding-right: 0;\n\ttext-align: right;\n}\n.image-container.alignleft{\n\tpadding-left: 0;\n\ttext-align: left;\n}\n.image-container.floatright{\n\tpadding-right: 0;\n\tfloat: right;\n}\n.image-container.floatleft{\n\tpadding-left: 0;\n\tfloat: left;\n}\n\n.gallery-box{\n\toverflow: hidden;\n\twidth: 98%;\n}\n\n.gallery-item{\n\tfloat: left;\n\tmargin: 5px;\n\tborder: 1px solid #BBB;\n}\n.gallery-item table{\n\twidth: 100%;\n\theight: 100%;\n}\n\n.gallery-item td{\n\ttext-align: center;\n}\n\n.gallery-item.square {\n\twidth: 85px;\n\theight: 85px;\n}\n\n.gallery-item.thumbnail {\n\twidth: 120px;\n\theight: 120px;\n}\n\n.gallery-item.small {\n\twidth: 280px;\n\theight: 280px;\n}\n\n.gallery-item.medium {\n\twidth: 550px;\n\theight: 550px;\n}\n\n\n\n.gallery-item.thumbnail td{\n\t\n}\n\n.gallery-box .gallery-item table, .gallery-box .gallery-item .td{\n\tmargin: 0; padding: 0;\n\tborder-collapse: collapse;\n\tborder-spacing: 0;\n}\n\n.new-page-box{\n\ttext-align: center; \n\tmargin: 1em 0;\n}\n\n\n\n/* history elements */\n\n#revision-list .pager{\n\tmargin: 1em 0;\n\ttext-align: center;\n}\n\ntable.page-history td.optionstd a{\n\tborder: 1px solid #BBB;\n\tpadding: 0 3px;\n\ttext-decoration: none;\n}\n\n.diff-table{\n\twidth: 97%;\n}\n.diff-table td.from, .diff-table td.to{\n\twidth: 45%;\n\tborder: 1px dashed #BBB;\n\tvertical-align: top;\n\tpadding: 1em;\n}\n\n.diff-table td.action{\n\tpadding: 0.5em;\n\twidth: 10%;\n\tvertical-align: middle;\n\ttext-align: center;\n\tfont-weight: bold;\n}\n\n.inline-diff ins{\n\tbackground-color: #DDF;\n\twhite-space: pre-wrap;\n}\n.inline-diff del{\n\tbackground-color: #FCC;\n\twhite-space: pre-wrap;\n}\n\n/* --------------------------------------------------------------------------------------------- \n\n.Differences {\n\twidth: 100%;\n\tborder-collapse: collapse;\n\tborder-spacing: 0;\n\tempty-cells: show;\n}\n\n.Differences thead th {\n\ttext-align: left;\n\tborder-bottom: 1px solid #000;\n\tbackground: #aaa;\n\tcolor: #000;\n\tpadding: 4px;\n}\n.Differences tbody th {\n\ttext-align: right;\n\tbackground: #ccc;\n\twidth: 4em;\n\tpadding: 1px 2px;\n\tborder-right: 1px solid #000;\n\tvertical-align: top;\n\tfont-size: 13px;\n}\n\n.Differences td {\n\tpadding: 1px 2px;\n\tfont-family: Consolas, monospace;\n\tfont-size: 13px;\n}\n\n.DifferencesSideBySide .ChangeInsert td.Left {\n\tbackground: #dfd;\n}\n\n.DifferencesSideBySide .ChangeInsert td.Right {\n\tbackground: #cfc;\n}\n\n.DifferencesSideBySide .ChangeDelete td.Left {\n\tbackground: #f88;\n}\n\n.DifferencesSideBySide .ChangeDelete td.Right {\n\tbackground: #faa;\n}\n\n.DifferencesSideBySide .ChangeReplace .Left {\n\tbackground: #fe9;\n}\n\n.DifferencesSideBySide .ChangeReplace .Right {\n\tbackground: #fd8;\n}\n\n.Differences ins, .Differences del {\n\ttext-decoration: none;\n}\n\n.DifferencesSideBySide .ChangeReplace ins, .DifferencesSideBySide .ChangeReplace del {\n\tbackground: #fc0;\n}\n\n.Differences .Skipped {\n\tbackground: #f7f7f7;\n}\n\n.DifferencesInline .ChangeReplace .Left,\n.DifferencesInline .ChangeDelete .Left {\n\tbackground: #fdd;\n}\n\n.DifferencesInline .ChangeReplace .Right,\n.DifferencesInline .ChangeInsert .Right {\n\tbackground: #dfd;\n}\n\n.DifferencesInline .ChangeReplace ins {\n\tbackground: #9e9;\n}\n\n.DifferencesInline .ChangeReplace del {\n\tbackground: #e99;\n}\n\npre {\n\twidth: 100%;\n\toverflow: auto;\n}\n\n --------------------------------------------------------------------------------------------- */\n\ntable.page-compare{\n\tborder-collapse: collapse;\n\tborder-spacing: 0;\n\tmargin: 1em auto;\n}\ntable.page-compare td, table.page-compare th{\n\tpadding: 0.2em 1em;\n\tborder: 1px solid #CCC;\n}\n\n.page-source{\n\tborder: 1px dashed #AAA;\n\tpadding: 1em 2em;\n\t/*overflow: auto;*/\n\t/*white-space: pre-wrap;*/\n\n}\n\n.page-source pre{\n\twhite-space: wrap;\n}\n\n.wiki-parse-error{\n\tcolor: red;\n\tpadding: 0.2em 0;\n}\n\n.spantip{\n\tcursor: help;\n\ttext-decoration: underline;\n}\n\n.pager{\n\tmargin: 0.5em 0;\n    text-align: center;\n}\n\n.pager-no{\n\tpadding: 0.2em 1em;\n}\n\n.pager .dots{\n\tpadding: 0 7px;\n\tmargin: 0 3px;\n}\n.pager a{\n\tpadding: 0 7px;\n\tmargin: 0 3px;\n\tborder: 1px solid #CCC;\n\ttext-decoration: none;\n}\n.pager .current{\n\tpadding: 0 7px;\n\tmargin: 0 3px;\n\tfont-weight: bold;\n\tbackground-color: #888;\n\tcolor: #FFF;\n\tborder: 1px solid #333;\n}\n.pager .target {\n\t\n}\n\n/* page files & files upload */\n\ntable.page-files {\n\tmargin: 1em auto;\n\tborder-collapse: collapse;\n\tborder-spacing: 0;\n}\ntable.page-files td{\n\tpadding: 2px 5px;\n}\ntable.page-files .highlight{\n\tbackground-color: #EEE;\n}\ntable.page-files .options{\n\ttext-align: right;\n}\n\n/* print user */\n.printuser{\n}\n\n.printuser a{\n\tmargin-right: -1px;\n}\n\n.printuser img.small{\n\tvertical-align: -0.3em;\n\tmargin: 0;\n\twidth: 16px;\n\theight: 16px;\n\tz-index:0;\n\tpadding: 1px 9px 1px 8px;\n\tbackground-repeat: no-repeat;\n\tbackground-position: center left;\n}\n\n.printuser.anonymous img.small{\n\tpadding: 1px;\n}\n\na.avatar-hover,  a.avatar-hover:hover {\n\tbackground: none;\n\tbackground-image: url(../images/background/opacity2.png);\n\tpadding: 8px;\n\ttext-decoration: none;\n\tfont-size: 130%;\n\tcolor: black;\n\tfont-weight: bold;\n}\n\na.avatar-hover img{\n vertical-align: middle;\n}\n\na.avatar-hover div{\n\tposition: relative;\n}\n\na.avatar-hover div div{\n\tposition: absolute;\n\tleft: 48px;\n\ttop: 0;\n\theight: 48px;\n\tright: 0px;\n\twidth: 100%;\n\tbackground-color: white;\n\topacity: 0.9;\n\tfilter: alpha(opacity=90);\n\t\n}\n\na.avatar-hover div span{\n\tpadding: 0.5em 1em;\n\tmargin: 0 1em;\n\t\n\tbackground-color: white;\n\topacity: 0.9;\n\tfilter: alpha(opacity=90);\n\tz-index: 30;\n\n}\n\n\n\n.printuser a:hover img.large{\n\tdisplay: block;\n}\n\n.printuser .ip{\n\tfont-size: 90%;\n}\n\n/* inline widgets */\n\n.wait-block{\n\tpadding-left: 20px; \n\tbackground-repeat: no-repeat;\n\tbackground-image: url(../images/progress/progresscircle.gif)\n}\n\n.error-inline{\n\tcolor: red;\n\tborder: 1px solid red;\n}\n\n.error-block{\n\tcolor: #B00;\n\tpadding: 1em;margin: 1em;\n\tborder: 1px solid #FAA;\n}\n\n.error-block  .title{\n\tfont-size: 120%;\n\tfont-weight: bold;\n\tmargin-bottom: 0.5em;\n}\n\n.warning-block{\n\tcolor: #444;\n\tpadding: 1em;margin: 1em;\n\tborder: 2px solid yellow;\n}\n\n.warning-block  .title{\n\tfont-size: 120%;\n\tfont-weight: bold;\n\tmargin-bottom: 0.5em;\n}\n\n.help-block{\n\tborder: 1px solid #AFA;\n\tcolor: #030;\n\tpadding: 1em;margin: 1em;\n}\n\n.wait-icon{\n\theight: 40px;\n\tbackground-repeat: no-repeat;\n\tbackground-position: center center;\n\tbackground-image: url(http://www.napyfab.com/ajax-indicators/images/indicator_medium.gif);\n}\n\n.wait-progress{\n\theight: 20px;\n\tbackground-repeat: no-repeat;\n\tbackground-position: center center;\n\tbackground-image: url(../images/progress/progressbar.gif);\n}\n\n/* FORMS */\n\ntable.form{\n\tmargin: 0 auto;\n}\n\ntable.form.alignleft{\n\tmargin: 0 auto 0 0;\n}\n\ntable.form td, table.form th{\n\tvertical-align: top;\n\tpadding: 0.2em 1em;\n}\n\ntable.form > tr> td:first-child{\n\ttext-align: right;\n}\n\ntable.form.grid{\n\tborder-collapse: collapse;\n\tborder-spacing: 0;\n}\ntable.form.grid td, table.form.grid th{\n\tborder: 1px solid #DDD;\n\tpadding: 0.5em 1em;\n}\n\ntable.form td  div.sub, form div.sub{\n\tfont-size: 90%;\n\tcolor: #777;\n}\n\ntable.form tr.invalid-value-row td{\n\tbackground-color: #fdff95;\n}\n\ntable.form  div.field-error-message{\n\tdisplay: none;\n\tcolor: #D00;\n}\ntable.form  tr.invalid-value-row div.field-error-message{\n\tdisplay: none;\n\tcolor: #D00;\n}\n\ntable.form tr.invalid-value-row td div.field-error-message{\n\tdisplay: block;\n}\n\nhr{\n \tmargin: 1em 2em;\n\tpadding: 0;\n\theight: 1px;\n\tborder: none;\n\t/*color: #555545;*/\n\tcolor: #DDD;\n\tbackground-color: #AAA;\n\t/*background-color: #555545;*/\n}\n\n* html hr {\n\tmargin: 2px 2em;\n}\n\n/* from elements */\n\ninput {\n\tfont-size: 100%; /* ie6 sucks so much... */\n}\n\ndiv.buttons{\n\ttext-align: center;\n\tpadding: 1em 0;\n}\n\ndiv.buttons.alignleft{\n\ttext-align: left; \n}\n\ndiv.buttons input, input.button, button, file, a.button{\n\tmargin: 0 2px;\n\tpadding: 0px 0.5em;\n\ttext-decoration: none;\n\tbackground-color: #F4F4F4;\n\tborder: 1px solid #AAA;\n\tcolor: #000;\n}\ndiv.buttons input:hover, input.button:hover, button:hover,  a.button:hover{\n\tbackground-color: #DDD;\n\tcolor: #000;\n}\n\ninput.button.disabled, div.buttons input.disabled{\n\tbackground-color: #F7F7F7;\n\tcolor: #BBB;\n}\ninput.button.disabled:hover, div.buttons input.disabled:hover{\n\tbackground-color: #F7F7F7;\n\tcolor: #BBB;\n}\n\n\ninput.checkbox{\n\tbackground-color: #FFF;\n\tcolor: #000;\n}\n\ninput.text{\n\tborder: 1px solid #777;\n\tmargin: 0 1px;\n\tpadding: 1px 2px;\n\tbackground-color: #FFF;\n\tcolor: #000;\n}\n\ninput.text.invalid{\n\tborder-color: red;\n}\n\ntextarea{\n\tfont-family: verdana,arial,helvetica,sans-serif;\n\tpadding: 2px;\n\tfont-size: 100%;\n\tborder: 1px solid #777;\n\tbackground-color: #FFF;\n\tcolor: #000;\n}\n\ndiv.note{\n\tfont-size: 90%;\n\tmargin: 1em; padding: 0 1em;\n\tborder: 1px solid #EEE;\n\tbackground-color: #F4F4F4;\n}\n\ndiv.note-block{\n\tpadding: 0 1em;margin: 0.5em 0 ;\n\tborder: 1px solid #EAA;\n}\n\n/* a few usefull elements */\n\ndiv.sites-list {}\n\ndiv.site-list-item {\n\tmargin: 0.5em 0;\n\tpadding: 0.3em;\n}\n\ndiv.site-list-item:hover{\n\tbackground-color: #F6F6F6;\n}\n\ndiv.site-list-item .name{\n\tfont-size: 120%;\n\tfont-weight: bold;\n}\ndiv.site-list-item .subtitle{\n}\t\ndiv.site-list-item .description{\n\tfont-style: italic;\n\tpadding-left: 2em;\n}\n\ndiv.site-list-item .options {\n/*\tposition: absolute;\n\tmargin-left: 300px; */\n\n\tfloat: right;\n\tmargin-right: 100px;\n}\n\n.search-highlight{\n\tbackground-color: yellow;\n}\n\n\n.self-ads{\n\twidth: 700px;\n\tmargin: 1em auto;padding: 10px 10px;\n\tborder: 1px solid #888;\n\n}\n.self-ads .title{\n\tfont-size: 1.5em;\n\tpadding-bottom: 5px;\n}\n.self-ads .image{\n\tfloat: right;\n\tpadding-left: 1em;\n}\n\ndiv.wd-adunit {\n  text-align: center;\n  margin: 20px auto;\n}\n\ndiv.wd-adunit-side_slide {\n    position: fixed;\n    right: 10px;\n    width: 160px;\n    z-index: 990;\n}\n\ndiv.wd-adunit-mobile_anchor {\n    position: fixed;\n    left: 0;\n    width:320px;\n    height:60px;\n    bottom: 0;\n    z-index: 990;\n    transform-origin: 0 60px 0;\n    margin: 0;\n    padding: 0;\n    background-color: #000;\n}\n\ndiv.bsa_linkbox {\n\tmargin: 0 auto;\n}\n\niframe[id^=revmob-ad-] {\n\tposition: fixed !important;\n\tmax-width: 100% !important;\n\tmin-width: 100% !important;\n}\n\n#house-ad-1 {\n    font-family: \"Helvetica Neue\", Helvetica, Arial, sans-serif;\n\tbackground: #FFF;\n    color: #222;\n    text-align: center;\n    border: 1px solid #CCC;\n    padding: 10px;\n    -webkit-border-radius: 5px;\n    -moz-border-radius: 5px;\n    border-radius: 5px;\n}\n\n#house-ad-1 .close {\n\tfloat: right;\n    font-size: 16px;\n    padding: 5px;\n    display: block;\n    color: #FFF;\n    background: #CCC;\n    -webkit-border-radius: 5px;\n    -moz-border-radius: 5px;\n    border-radius: 5px;\n    text-decoration: none;\n}\n\n#house-ad-1 .close:hover {\n\ttext-decoration: none;\n\tbackground: #555;\n}\n\n#house-ad-1 p {\n    font-size: 16px;\n    padding: 0;\n    margin: 5px;\n    font-weight: 200;\n}\n\n#house-ad-1 .button-wrap {\n\tpadding: 20px 0px 15px 0px;\n}\n\n#house-ad-1 .button-wrap a {\n\tfont-size: 14px;\n    color:#ffffff;\n    background-color:#f0ad4e;\n    border-color:#eea236;\n    -webkit-border-radius: 5px;\n    -moz-border-radius: 5px;\n    border-radius: 5px;\n    padding: 10px;\n    text-decoration: none;\n}\n\n#house-ad-1 .button-wrap a:hover {\n    color:#ffffff;\n    background-color:#ed9c28;\n    border-color:#d58512;\n    text-decoration: none;\n}\n\n.hubzo-ad {\n\ttext-align: center;\n\tfont-size: 20px;\n\tline-height: 23px;\n}\n\n.hubzo-ad .link a {\n\tfont-size: 13px;\n\tcolor: #4A4;\n}\n\n.hubzo-ad .network {\n\tfont-size: 10px;\n\topacity: 0.5;\n}\n\n.ext-au {\n\toverflow: hidden;\n\tmax-width: 400px;\n\ttext-align: left;\n\tmargin: 0 auto;\n\tcursor: pointer;\n}\n\n.ext-au img.image {\n\theight: 68px;\n\tfloat: left;\n}\n\n.ext-au .title {\n\tmargin-left: 80px;\n\tfont-weight: bold;\n\tfont-size: 110%;\n}\n.ext-au .description {\n\tmargin-left: 80px;\n\tpadding: 5px 0;\n\topacity: 0.8;\n}\n.ext-au .link {\n\tmargin-left: 80px;\n}\n\n\n\n\n.rss-icon{\n\t/*width: 14px; height: 14px;*/\n\t/*\n\tbackground-image: url(../images/feed/feed-icon-14x14.png);\n\tcontent: '&nbsp';\n*/\n\tvertical-align: -10%;\n}\n\n/* FOLDABLE LISTS */\n/*\ndiv.foldable-list-container li.folded{\n\tcolor: red;\n}\ndiv.foldable-list-container li.unfolded{\n\tcolor: blue;\n}*/\n\n#side-bar div.foldable-list-container ul li ul li{\n\tfont-size: 90%;\n}\n\n/* hack for the login iframe */\n#login-iframe{\n\theight: 24em;\n}\n\n\n\n/* OTHER WIDGETS */\n\n/* tabview */\n/*\nCopyright (c) 2007, Yahoo! Inc. All rights reserved.\nCode licensed under the BSD License:\nhttp://developer.yahoo.net/yui/license.txt\nversion: 2.3.1\n*/\n/* default space between tabs */\n.yui-navset .yui-nav li,\n.yui-navset .yui-navset-top .yui-nav li,\n.yui-navset .yui-navset-bottom .yui-nav li {\n    margin:0 0.5em 0 0; /* horizontal tabs */\n}\n.yui-navset-left .yui-nav li,\n.yui-navset-right .yui-nav li {\n    margin:0 0 0.5em; /* vertical tabs */\n}\n\n/* default width for side tabs */\n.yui-navset .yui-navset-left .yui-nav,\n.yui-navset .yui-navset-right .yui-nav,\n.yui-navset-left .yui-nav,\n.yui-navset-right .yui-nav { width:6em; }\n\n.yui-navset-top .yui-nav,\n.yui-navset-bottom .yui-nav {\n    width:auto;\n}\n.yui-navset .yui-navset-left,\n.yui-navset-left { padding:0 0 0 6em; } /* map to nav width */\n.yui-navset-right { padding:0 6em 0 0; } /* ditto */\n\n.yui-navset-top,\n.yui-navset-bottom {\n    padding:auto;\n}\n/* core */\n\n.yui-nav,\n.yui-nav li {\n    margin:0;\n    padding:0;\n    list-style:none;\n}\n.yui-navset .yui-nav li em { font-style:normal; }\n\n.yui-navset {\n    position:relative; /* contain absolute positioned tabs (left/right) */\n    zoom:1;\n}\n\n.yui-navset .yui-content { zoom:1; }\n\n.yui-navset .yui-nav li,\n.yui-navset .yui-navset-top .yui-nav li, /* in case nested */\n.yui-navset .yui-navset-bottom .yui-nav li {\n    display:inline-block;\n    display:-moz-inline-stack;\n    *display:inline; /* IE */\n    vertical-align:bottom; /* safari: for overlap */\n    cursor:pointer; /* gecko: due to -moz-inline-stack on anchor */\n    zoom:1; /* IE: kill space between horizontal tabs */\n}\n\n.yui-navset-left .yui-nav li,\n.yui-navset-right .yui-nav li {\n    display:block;\n}\n\n.yui-navset .yui-nav a { position:relative; } /* IE: to allow overlap */\n\n.yui-navset .yui-nav li a,\n.yui-navset-top .yui-nav li a,\n.yui-navset-bottom .yui-nav li a {\n    display:block;\n    display:inline-block;\n    vertical-align:bottom; /* safari: for overlap */\n    zoom:1;\n}\n\n.yui-navset-left .yui-nav li a,\n.yui-navset-right .yui-nav li a {\n    display:block;\n}\n\n.yui-navset-bottom .yui-nav li a {\n    vertical-align:text-top; /* for inline overlap (reverse for Opera border bug) */\n}\n\n.yui-navset .yui-nav li a em,\n.yui-navset-top .yui-nav li a em,\n.yui-navset-bottom .yui-nav li a em { display:block; }\n\n/* position left and right oriented tabs */\n.yui-navset .yui-navset-left .yui-nav,\n.yui-navset .yui-navset-right .yui-nav,\n.yui-navset-left .yui-nav,\n.yui-navset-right .yui-nav {\n   position:absolute;\n   z-index:1; \n}\n\n.yui-navset-top .yui-nav,\n.yui-navset-bottom .yui-nav {\n    position:static;\n}\n.yui-navset .yui-navset-left .yui-nav,\n.yui-navset-left .yui-nav { left:0; right:auto; }\n\n.yui-navset .yui-navset-right .yui-nav,\n.yui-navset-right .yui-nav { right:0; left:auto; }\n\n\n/*\nCopyright (c) 2007, Yahoo! Inc. All rights reserved.\nCode licensed under the BSD License:\nhttp://developer.yahoo.net/yui/license.txt\nversion: 2.3.1\n*/\n/* .yui-navset defaults to .yui-navset-top */\n.yui-navset .yui-nav,\n.yui-navset .yui-navset-top .yui-nav { /* protect nested tabviews from other orientations */\n    border:solid #2647a0; /* color between tab list and content */\n    border-width:0 0 5px;\n    Xposition:relative;\n    zoom:1;\n}\n\n.yui-navset .yui-nav li,\n.yui-navset .yui-navset-top .yui-nav li {\n    margin:0 0.16em 0 0; /* space between tabs */\n    padding:1px 0 0; /* gecko: make room for overflow */\n    zoom:1;\n}\n\n.yui-navset .yui-nav .selected,\n.yui-navset .yui-navset-top .yui-nav .selected { \n    margin:0 0.16em -1px 0; /* for overlap */\n}\n\n.yui-navset .yui-nav a,\n.yui-navset .yui-navset-top .yui-nav a {\n    background:#d8d8d8 url(../../../common--javascript/yahooui/assets/sprite.png) repeat-x; /* tab background */\n    border:solid #a3a3a3;\n    border-width:0 1px;\n    color:#000;\n    position:relative;\n    text-decoration:none;\n}\n\n.yui-navset .yui-nav a em,\n.yui-navset .yui-navset-top .yui-nav a em {\n    border:solid #a3a3a3;\n    border-width:1px 0 0;\n    cursor:hand;\n    padding:0.25em .75em;\n    left:0; right: 0; bottom: 0; /* protect from other orientations */\n    top:-1px; /* for 1px rounded corners */\n    position:relative;\n}\n\n.yui-navset .yui-nav .selected a,\n.yui-navset .yui-nav .selected a:focus, /* no focus effect for selected */\n.yui-navset .yui-nav .selected a:hover { /* no hover effect for selected */\n    background:#2647a0 url(../../../common--javascript/yahooui/assets/sprite.png) repeat-x left -1400px; /* selected tab background */\n    color:#fff;\n}\n\n.yui-navset .yui-nav a:hover,\n.yui-navset .yui-nav a:focus {\n    background:#bfdaff url(../../../common--javascript/yahooui/assets/sprite.png) repeat-x left -1300px; /* selected tab background */\n    outline:0;\n}\n\n.yui-navset .yui-nav .selected a em {\n    padding:0.35em 0.75em; /* raise selected tab */\n}\n\n.yui-navset .yui-nav .selected a,\n.yui-navset .yui-nav .selected a em {\n    border-color:#243356; /* selected tab border color */\n}\n\n.yui-navset .yui-content {\n    background:#f4f5ff; /* content background color */\n}\n\n.yui-navset .yui-content,\n.yui-navset .yui-navset-top .yui-content {\n    border:1px solid #808080; /* content border */\n    border-top-color:#243356; /* different border color */\n    padding:0.25em 0.5em; /* content padding */\n}\n\n/* left and right orientations */\n.yui-navset-left .yui-nav,\n.yui-navset .yui-navset-left .yui-nav,\n.yui-navset .yui-navset-right .yui-nav,\n.yui-navset-right .yui-nav {\n    border-width:0 5px 0 0;\n    Xposition:absolute; /* from tabview-core; have to reiterate for skin-sam due to pos:rel on skin-sam yui-nav */\n    top:0; bottom:0; /* stretch to fill content height */\n}\n\n.yui-navset .yui-navset-right .yui-nav,\n.yui-navset-right .yui-nav {\n    border-width:0 0 0 5px;\n}\n\n.yui-navset-left .yui-nav li,\n.yui-navset .yui-navset-left .yui-nav li,\n.yui-navset-right .yui-nav li {\n    margin:0 0 0.16em; /* space between tabs */\n    padding:0 0 0 1px; /* gecko: make room for overflow */\n}\n\n.yui-navset-right .yui-nav li {\n    padding:0 1px 0 0; /* gecko: make room for overflow */\n}\n\n.yui-navset-left .yui-nav .selected,\n.yui-navset .yui-navset-left .yui-nav .selected { \n    margin:0 -1px 0.16em 0;\n}\n\n.yui-navset-right .yui-nav .selected { \n    margin:0 0 0.16em -1px;\n}\n\n.yui-navset-left .yui-nav a,\n.yui-navset-right .yui-nav a {\n    border-width:1px 0;\n}\n\n.yui-navset-left .yui-nav a em,\n.yui-navset .yui-navset-left .yui-nav a em,\n.yui-navset-right .yui-nav a em {\n    border-width:0 0 0 1px;\n    padding:0.2em .75em;\n    top:auto;\n    left:-1px; /* for 1px rounded corners */\n}\n\n.yui-navset-right .yui-nav a em {\n    border-width:0 1px 0 0;\n    left:auto;\n    right:-1px; /* for 1px rounded corners */\n}\n\n.yui-navset-left .yui-nav a,\n.yui-navset-left .yui-nav .selected a,\n.yui-navset-left .yui-nav a:hover,\n.yui-navset-right .yui-nav a,\n.yui-navset-right .yui-nav .selected a,\n.yui-navset-right .yui-nav a:hover,\n.yui-navset-bottom .yui-nav a,\n.yui-navset-bottom .yui-nav .selected a,\n.yui-navset-bottom .yui-nav a:hover {\n    background-image:none; /* no left-right or bottom-top gradient */\n}\n\n.yui-navset-left .yui-content {\n    border:1px solid #808080; /* content border */\n    border-left-color:#243356; /* different border color */\n}\n\n/* bottom orientation */\n.yui-navset-bottom .yui-nav,\n.yui-navset .yui-navset-bottom .yui-nav {\n    border-width:5px 0 0; /* color between tab list and content */\n}\n\n.yui-navset .yui-navset-bottom .yui-nav .selected,\n.yui-navset-bottom .yui-nav .selected { \n    margin:-1px 0.16em 0 0; /* for overlap */\n}\n\n.yui-navset .yui-navset-bottom .yui-nav li,\n.yui-navset-bottom .yui-nav li { \n    padding:0 0 1px 0; /* gecko: make room for overflow */\n    vertical-align:top;\n}\n\n.yui-navset .yui-navset-bottom .yui-nav li a,\n.yui-navset-bottom .yui-nav li a { \n}\n\n.yui-navset .yui-navset-bottom .yui-nav a em,\n.yui-navset-bottom .yui-nav a em {\n    border-width:0 0 1px;\n    top:auto;\n    bottom:-1px; /* for 1px rounded corners */\n}\n\n.yui-navset-bottom .yui-content,\n.yui-navset .yui-navset-bottom .yui-content {\n    border:1px solid #808080; /* content border */\n    border-bottom-color:#243356; /* different border color */\n}\n\n/***** INCLUDED FILES *******/\n\n/* text_highlighter.css */\n.hl-default {\n    color: #000;\n}\n.hl-code {\n    color: #000;\n}\n.hl-brackets {\n    color: #000;\n}\n.hl-comment {\n    color: #494;\n}\n.hl-quotes {\n    color: #009;\n}\n.hl-string {\n    color: #009;\n}\n.hl-identifier {\n    color: #000;\n}\n.hl-builtin {\n    color: Teal;\n}\n.hl-reserved {\n    color: #55D;\n}\n.hl-inlinedoc {\n    color: Blue;\n}\n.hl-var {\n    color: #494;\n}\n.hl-url {\n    color: Blue;\n}\n.hl-special {\n    color: Navy;\n\tfont-weight: bold;\n}\n.hl-number {\n    color: Maroon;\n}\n.hl-inlinetags {\n    color: #949;\n\tfont-weight: bold;\n}\n.hl-main { \n   /* background-color: White;*/\n}\n.hl-gutter {\n    background-color: #999999;\n    color: White\n}\n.hl-table {\n  \n}\n\n/* autocomplete.css */\n\n.autocomplete-container{\n\tposition:relative;\n\twidth:100%;\n\tmargin:0;\n\t/*z-index: 100;*/\n}\n.autocomplete-input{\n\tposition:relative;\n\twidth:100%;\n/*\theight:1.2em;*/\n\tdisplay:block;\n}\n\n.autocomplete-list{\n\ttext-align: left;\n\tpadding: 0;\n\tposition:absolute;\n\tleft:0px;\n\twidth: 100%;\n\t/*border:1px solid #404040;\n\tbackground:#fff;*/\n\t/*font-size:95%;*/\n\toverflow:hidden;\n/*\tdisplay:none;*/\n\tz-index: 100;\n}\n\n.yui-ac-content{\n\tborder:1px solid #404040;\n\tbackground:#fff;\n}\n\n.autocomplete-list ul{\n\t/*position:relative;*/\n\tmargin:0;\n\twidth:100%;\n\tpadding:2px 0;\n\tlist-style:none;\n}\n.autocomplete-list li{\n\tpadding:0 0.5em;\n\tcursor:default;\n\twhite-space:nowrap;\n\t/*display:list-item;*/\n}\n.autocomplete-list li.yui-ac-highlight {\n\tbackground-color: #DDD;\n}\n\n/* forum.css */\n\n.forum-breadcrumbs{\n\tmargin-top: -0.7em;\n}\n.forum-breadcrumbs a{\n\n}\n\n.forum-group{\n\tmargin: 0.5em 0;\n}\n\n.forum-group div.head{\n\tbackground-color: #666;\n\tcolor: #FFF;\n\tpadding: 0.5em 1em;\n\tmargin: 0;\n\tborder: 1px solid #333;\n}\n\n.forum-group div.head .title{\n\tfont-weight: bold;\n}\n\n.forum-group table{\n\twidth: 100%;\n\tborder-collapse: separate;\n\tborder-spacing: 1px;\n}\n.forum-group  table td{\n\tborder: 1px solid #DDD;\n\tpadding: 2px 10px;\n}\n\n.forum-group  table td.name .description{\n\tcolor: #777;\n\tfont-size: 87%;\n}\n.forum-group  table td.name .title{\n\tfont-weight: bold;\n}\n\n.forum-group  table td.last{\n\twidth: 17em;\n\tfont-size: 85%;\n\ttext-align: center;\n}\n.forum-group  table td.posts{\n\twidth: 5em;\n\ttext-align: center;\n}\n.forum-group  table td.threads{\n\twidth: 5em;\n\ttext-align: center;\n}\n\n\n.forum-group table tr.head td{\n\ttext-align: center;\n\tfont-size: 85%;\n\tbackground-color: #EEE;\n}\n\n\n\n\n/* category-view */\n\n.forum-category-box{\n\tmargin: 0.5em 0;\n}\n\n.forum-category-box  .description-block{\n\tborder: 1px solid #CCC;\n\tmargin: 1em 4em;\n\tpadding: 0.5em;\n\tbackground-color: #F5F5F5;\n\theight: 100%;\n\toverflow: hidden;\n}\n\n\n.forum-category-box  .description-block .statistics{\n\tpadding: 0 0.5em;\n\tfont-size: 85%;\n\tcolor: #666;\n\ttext-align: right;\n\tfloat: right;\n}\n\n.forum-category-box .options{\n\ttext-align: right;\n\tmargin: 1em 4em;\n}\n\n.forum-category-box table{\n\twidth: 100%;\n\t\n\tborder-collapse: separate;\n\tborder-spacing: 1px;\n\tborder: 1px solid #BBB;\n\tmargin: 10px 0; padding:0;\n}\n\n.forum-category-box table td{\n\tborder: 1px solid #DDD;\n\tpadding: 5px 10px;\n}\n.forum-category-box table tr.head td{\n\ttext-align: center;\n\tfont-size: 90%;\n\tbackground-color: #EEE;\n}\n\n.forum-category-box  table td.name .description{\n\tcolor: #777;\n\tfont-size: 87%;\n}\n.forum-category-box table td.name .title{\n\tfont-weight: bold;\n}\n\n.forum-category-box  table td.last{\n\twidth: 16em;\n\tfont-size: 87%;\n\ttext-align: center;\n}\n.forum-category-box table td.posts{\n\twidth: 5em;\n\ttext-align: center;\n}\n.forum-category-box table td.started{\n\twidth: 17em;\n\ttext-align: center;\n\tfont-size: 87%;\n}\n\n.forum-category-box .pager{\n\tmargin: 1em 0;\n\ttext-align: center;\n}\n\n/* new thread */\n\n.forum-new-thread-box  .description{\n\tborder: 1px solid #CCC;\n\tmargin: 1em 4em;\n\tpadding: 0.5em;\n\tbackground-color: #F5F5F5;\n\toverflow: auto;\n}\n\n\n.forum-new-thread-box  .description .statistics{\n\tpadding: 0 0.5em;\n\tfont-size: 87%;\n\tcolor: #666;\n\ttext-align: right;\n\tfloat: right;\n}\n\n\n/* thread view */\n\n.forum-thread-box{\n\tmargin: 0.5em 0;\n\t\n}\n\n.forum-thread-box  .description-block{\n\tborder: 1px solid #CCC;\n\tmargin: 1em 4em;\n\tpadding: 0.5em;\n\tbackground-color: #F5F5F5;\n\toverflow: hidden;\n\theight: 100%;\n}\n\n.forum-thread-box  .description-block .head{\n\tcolor: #777;\n\tfont-size: 87%;\n}\n\n.forum-thread-box  .description-block .statistics{\n\tmargin: 0.5em 0;\n\tpadding: 0 0.5em;\n\tfont-size: 87%;\n\tcolor: #666;\n\ttext-align: right;\n\tfloat: right;\n}\n\n.forum-thread-box .options{\n\ttext-align: right;\n\tmargin: 0.2em 4em;\n}\n\n.forum-thread-box  .action-area{\n\tmargin: 1em 4em; padding: 0.5em 1em;\n\tborder: 1px solid #EEE;\n\n}\n\n.thread-container .post{\n\tpadding: 10px 0 10px 0;\n\twidth: 99%; /* I love you IE */\n}\n\n.thread-container .post .options a{\n\tmargin:0; padding:0;\n\tcolor: #77A;\n}\n\n.thread-container .post .head{\n\tpadding: 0.2em 0.5em;\n\tbackground-color: #EEE;\n}\n.thread-container .post  .long  .head .options{\n\tfloat: right;\t\n\tmargin:0; padding: 0;\n}\n\n.thread-container .post  .long  .head .title{\n\tfont-weight: bold;\n\tfont-size: 1.2em;\n}\n\n.thread-container .post  .long  .head .info{\n}\n\n.thread-container .post  .long  .content{}\n\n.thread-container .post  .long  .content p{\n\t/*margin: 5px 0;*/\n}\n\n.thread-container .post  .long  .changes{\n\tfont-size: 85%;\n\tcolor: #777;\n\ttext-align: right;\n\tmargin-bottom: 4px;\n}\n.thread-container .post  .long  .changes a {\n\tcolor: #77A;\n}\n\n.thread-container .post  .long  .revisions {\n\ttext-align: right;\n\tpadding: 0.5em;\n\tfont-size: 90%;\n}\n\n.thread-container .post  .long  .revisions  .title{\n\tfont-weight: bold;\n\tfont-size: 110%;\n\tpadding-bottom: 0.3em;\n}\n\n.thread-container .post  .long  .revisions table {\n\tmargin: 0 0 0 auto;\n\tfont-size: 90%;\n}\n\n.thread-container .post  .long  .revisions table tr.active td{\n\tbackground-color: #EEE;\n}\n\n.thread-container .post  .long  .options{\n\ttext-align: right;\n\tmargin: 0; padding: 0;\n\theight: 1%;\n}\n\n.thread-container .post  .short{ display: none;\n\tbackground-color: #F4F4F4;\n\tpadding: 0.2em 0.5em;\n}\n\n.thread-container .post  .short  .options{\n\tcolor: #77A;\n\tfloat: right;\n\tmargin:0; padding:0;\n}\t\n\n.thread-container .post .signature {\n\tfont-size: 85%;\t\n}\n.thread-container .post .signature hr.signature-separator {\n\tmargin: 2px auto 2px 0;\n\tpadding: 0;\n\twidth: 15em;\t\n}\n\n\n.thread-container .post.folded   .long{ display: none;}\n.thread-container .post.folded   .short{ display: block;}\n\n/* structured layout */\n\n.post-container .post-container{\n\tmargin-left: 5%;\n}\n\n.post-container.fordelete{\n\tborder: 2px solid #E44;\n\tpadding: 0.5em;\n}\n\ndiv.new-post{\n\ttext-align: left;\n\tmargin: 20px 0;\n}\ndiv.new-post a{\n\tborder: 1px solid #999;\n\tbackground-color: #F7F7F7;\n\tpadding: 5px 10px;\n\tfont-size: 100%;\n\tfont-weight: bold;\n}\n\n\n/* recent posts */\n\n.forum-recent-posts-box .pager{\n\tmargin: 1em 0;\n\ttext-align: center;\n}\n\n/* classes for mini-stats */\n\n.forum-mini-stat{\n\tmargin: 0.5em 0;\n}\n\n.forum-mini-stat .item .info{\n\tcolor: #777;\n\tfont-size: 80%;\t\n}\n\n/* editor.css */\n\n.wd-editor-toolbar-panel{\n}\n\n.wd-editor-toolbar-panel div{\n\theight: 30px;\n}\n\n.wd-editor-toolbar-panel a{\n\tmargin: 0;\n\t/*padding: 0.1em 0.2em;*/\n\tborder: 1px transparent;\n\t/*float: left;*/\n\tbackground-color: #FFF;\n}\n.wd-editor-toolbar-panel a:hover{\n\t/*background-color: #EEE;*/\n\tborder-color: #333;\n}\n\n.wd-editor-toolbar-panel ul{\n\tpadding: 0; margin: 0;\n\n\tfloat: left;\n\tlist-style: none;\n}\t\n.wd-editor-toolbar-panel ul li{\n\tpadding: 0; margin: 1px;\n\tfloat: left;\n/*background-color: #DDD;*/\n}\n.wd-editor-toolbar-panel ul li ul {\n\tposition: absolute;\n\t/*width: 10em;*/\n\t/*width: 22px;*/\n\tleft: -999em;\n/*\tbackground-color: #FFF;*/\n\tz-index: 30;\n}\n\n.wd-editor-toolbar-panel ul li ul li a{\n\tfloat: none;\n\t/*width: 10em;*/\n}\n.wd-editor-toolbar-panel ul li ul li{\n\tmargin: 0;\n}\n.wd-editor-toolbar-panel ul li ul li a{\n\tdisplay: block;\n\tfloat: none;\n}\n\n.wd-editor-toolbar-panel ul li:hover ul, .wd-editor-toolbar-panel ul li.sfhover ul {\n\tleft: auto;\n\tbackground-color: black;\n\tborder: 2px solid #555;\n}\n\n.wd-editor-toolbar-panel li.hseparator{\n\twidth: 2px;\n\theight: 28px;\n\tmargin: 0 5px;\n\tbackground-color: #333;\n}\n\n.wd-editor-toolbar-panel ul li a{\n\theight: 22px;\n\twidth: 22px;\n\tpadding: 0; margin: 0;\n\tdisplay: block;\n\n}\n\n.wd-editor-toolbar-panel ul li a span{\n\tdisplay: none;\n}\n\n.wd-editor-toolbar-panel a {\n\tbackground-image: url(../images/editor/icons1.png);\n}\n\n.wd-editor-toolbar-panel a:hover {\n\tbackground-image: url(../images/editor/icons3.png);\n}\n\n\na.weditor-bold{\n\tbackground-position: -132px 0;\n}\na.weditor-italic{\n\tbackground-position: -154px 0;\n}\na.weditor-underline{\n\tbackground-position: -176px 0;\n}\na.weditor-strikethrough{\n\tbackground-position: -198px 0;\n}\na.weditor-teletype{\n\tbackground-position: -220px 0;\n}\t\na.weditor-quote{\n\tbackground-position: -242px 0;\n}\t\na.weditor-superscript{\n\tbackground-position: -264px 0;\n}\na.weditor-subscript{\n\tbackground-position: -286px 0;\n}\t\na.weditor-raw{\n\tbackground-position: -308px 0;\n}\na.weditor-hr{\n\tbackground-position: -330px 0;\n}\na.weditor-div{\n\tbackground-position: -352px 0;\n}\na.weditor-clearfloat{\n\tbackground-position: -374px 0;\n}\na.weditor-clearfloatleft{\n\tbackground-position: -396px 0;\n}\na.weditor-clearfloatright{\n\tbackground-position: -418px 0;\n}\na.weditor-divwiz{\n\tbackground-position: -440px 0;\n}\na.weditor-table{\n\tbackground-position: -440px 0;\n}\na.weditor-toc{\n\tbackground-position: -462px 0;\n}\na.weditor-uri{\n\tbackground-position: -484px 0;\n}\na.weditor-uriwiz{\n\tbackground-position: -506px 0;\n}\na.weditor-pagelink{\n\tbackground-position: -528px 0;\n}\na.weditor-pagelinkwiz{\n\tbackground-position: -550px 0;\n}\na.weditor-image{\n\tbackground-position: -572px 0;\n}\na.weditor-imagewiz{\n\tbackground-position: -594px 0;\n}\na.weditor-video{\n\tbackground-position: -616px 0;\n}\na.weditor-audio{\n\tbackground-position: -638px 0;\n}\na.weditor-code{\n\tbackground-position: -660px 0;\n}\na.weditor-codewiz{\n\tbackground-position: -682px 0;\n}\na.weditor-numlist{\n\tbackground-position: -704px 0;\n}\na.weditor-bullist{\n\tbackground-position: -726px 0;\n}\na.weditor-incindent{\n\tbackground-position: -748px 0;\n}\na.weditor-decindent{\n\tbackground-position: -770px 0;\n}\na.weditor-deflist{\n\tbackground-position: -792px 0;\n}\na.weditor-footnote{\n\tbackground-position: -814px 0;\n}\na.weditor-math{\n\tbackground-position: -836px 0;\n}\na.weditor-mathinline{\n\tbackground-position: -858px 0;\n}\na.weditor-eqref{\n\tbackground-position: -880px 0;\n}\na.weditor-bib{\n\tbackground-position: -902px 0;\n}\na.weditor-bibcite{\n\tbackground-position: -924px 0;\n}\na.weditor-h1{\n\tbackground-position: 0px 0;\n}\na.weditor-h2{\n\tbackground-position: -22px 0;\n}\na.weditor-h3{\n\tbackground-position: -44px 0;\n}\na.weditor-h4{\n\tbackground-position: -66px 0;\n}\na.weditor-h5{\n\tbackground-position: -88px 0;\n}\na.weditor-h6{\n\tbackground-position: -110px 0;\n}\n\na.weditor-html{\n  background-position: -946px 0;\n}\n\n/* odialog.css */\n.odialog-shader, .odialog-shader-iframe {\n    position: fixed;\n    top: 0;\n    left: 0;\n    width: 100%;\n    height: 100%;\n    z-index: 40;\n}\n\n.odialog-shader {\n    background-color: #222;\n    filter: alpha(opacity=80);\n    opacity: 0.8;\n}\n\n.odialog-shader-iframe {\n    filter: alpha(opacity=0);\n    opacity: 0;\n}\n\ntable#odialog-box-container{\n\tposition: absolute;\n\twidth: 100%;\n\tmargin: 0;\n\tleft: 0;\n}\ntable#odialog-box-container td{\n\twidth: 100%; height: 100%;\n\ttext-align: center;\n\tvertical-align: middle;\n\t/*border: 2px solid red;*/\n}\n\ntable#odialog-box-container td div{\n\tmargin: 0 auto;\n}\n\n#odialog-wrapper{\n\ttext-align: center;\n}\n\n#odialog-container{\n/*\tbackground-color: red;*/\n\tposition: absolute;\n\ttop:0;\n\theight: 100%;\n\tz-index: 50;\n\twidth: 100%;\n}\n\n\n.owindow{\n\tbackground-color: white;\n\twidth: 50em;\n\tborder: 2px solid #BBB;\n\ttext-align: left;\n\tposition: absolute;\n}\n\n.owindow .close{\n\tfloat: right;\n\tpadding: 0.2em 0.4em;\n\tfont-size: 85%;\n\tcursor: pointer; cursor: hand;\n}\n\n.owindow .title{\n\tcursor: move;\n\tfont-size: 120%;\n\tfont-weight: bold;\n\tpadding: 0.2em 1em;\n\tbackground-color: #F5F5F5;\n\theight: 1%;\n}\n\n.owindow .content{\n\tpadding: 0.5em 1em;\n\t/*overflow: hidden;*/\n}\n\n.owindow .button-bar{\n\ttext-align: right;\n\tpadding: 0.2em 1em;\n\tmargin: 0.5em;\n}\n\n.owindow .button-bar input{\n\tpadding: 0 0.5em;\n}\n\n.owindow .button-bar a{\n\tmargin: 0.2em 0.2em;\n\tpadding: 0.1em 1em;\n\ttext-decoration: none;\n\tbackground-color: #F4F4F4;\n\tborder: 1px solid #AAA;\n}\n.owindow .button-bar a:hover{\n\tbackground-color: #DDD;\n}\n\n\n/** different boxes/dialogs **/\n\n.owindow.owait {\n\twidth: auto;\n}\n.owindow.owait .content{\n\t\n\tmargin: 10px;\n\tpadding: 0 50px 20px 50px;\n\tbackground-repeat: no-repeat;\n\tbackground-position: bottom center;\n\tbackground-image: url(../images/progress/progressbar.gif);\n}\n.owindow.osuccess {\n\twidth: auto;\n}\n.owindow.osuccess .content{\n\tmargin: 10px;\n\tpadding: 0 50px;\n}\n\n.box444{\n\tbackground-color: white;\n\twidth: 40%;\n\ttop: 10px; left: 10px;\n}\n\n.box444 .button-bar{\n\tbackground-color: #DDD;\n\ttext-align: right;\n\tpadding: 0.3em 1em;\n}\n\n.hovertip{\n\tdisplay: none; /* hide by default */\n\twidth: 20em; /* default */\n\tborder: 2px solid #888;\n\tbackground-color: #F3F3F3;\n\tz-index: 100;\n}\n\n.hovertip .title{\n\tfont-weight: bold;\n\tpadding: 0.2em 0.5em;\n\tfont-size: 110%;\n}\n\n.hovertip .content{\n\tpadding: 0.2em 0.5em;\n}\n\n\n/* JQUERY LIGHTBOX */\n\n#jquery-overlay {\n\tposition: absolute;\n\ttop: 0;\n\tleft: 0;\n\tz-index: 90;\n\twidth: 100%;\n\theight: 500px;\n}\n\n#jquery-lightbox {\n\tposition: absolute;\n\ttop: 0;\n\tleft: 0;\n\twidth: 100%;\n\tz-index: 100;\n\ttext-align: center;\n\tline-height: 0;\n}\n\n#jquery-lightbox a img { border: none; }\n\n#lightbox-container-image-box {\n\tposition: relative;\n\tbackground-color: #fff;\n\twidth: 250px;\n\theight: 250px;\n\tmargin: 0 auto;\n}\n\n#lightbox-container-image { padding: 10px; }\n\n#lightbox-loading {\n\tposition: absolute;\n\ttop: 40%;\n\tleft: 0%;\n\theight: 25%;\n\twidth: 100%;\n\ttext-align: center;\n\tline-height: 0;\n}\n\n#lightbox-nav {\n\tposition: absolute;\n\ttop: 0;\n\tleft: 0;\n\theight: 100%;\n\twidth: 100%;\n\tz-index: 10;\n}\n\n#lightbox-container-image-box > #lightbox-nav { left: 0; }\n\n#lightbox-nav a { outline: none;}\n\n#lightbox-nav-btnPrev, #lightbox-nav-btnNext {\n\twidth: 49%;\n\theight: 100%;\n\tzoom: 1;\n\tdisplay: block;\n}\n\n#lightbox-nav-btnPrev { \n\tleft: 0; \n\tfloat: left;\n}\n\n#lightbox-nav-btnNext { \n\tright: 0; \n\tfloat: right;\n}\n\n#lightbox-container-image-data-box {\n\tfont: 10px Verdana, Helvetica, sans-serif;\n\tbackground-color: #fff;\n\tmargin: 0 auto;\n\tline-height: 1.4em;\n\toverflow: auto;\n\twidth: 100%;\n\tpadding: 0 10px 0;\n}\n\n#lightbox-container-image-data {\n\tpadding: 0 10px; \n\tcolor: #666; \n}\n\n#lightbox-container-image-data #lightbox-image-details { \n\twidth: 70%; \n\tfloat: left; \n\ttext-align: left; \n}\t\n\n#lightbox-image-details-caption { font-weight: bold; }\n\n#lightbox-image-details-currentNumber {\n\tdisplay: block; \n\tclear: left; \n\tpadding-bottom: 1.0em;\t\n}\t\t\t\n\n#lightbox-secNav-btnClose {\n\twidth: 66px; \n\tfloat: right;\n\tpadding-bottom: 0.7em;\t\n}\n\n/* Navi bar */\n\n#navi-bar-shadow {\n\theight: 25px;\n\t/* only ie6: */\n\t_display: none;\n}\n\n#navi-bar {\n\tfont-size: 12px;\n\tfont-family: verdana, arial, helvetica;\n\theight: 24px;\n\tbackground-color: #CCC;\n\tbackground-image: url(../../../common--theme/base/images/shade2_n.png);\n\tbackground-position: bottom;\n\tborder-bottom: 1px solid #444;\n\tcolor: #000;\n\tposition:fixed;\n    top:0px;\n    width:100%;\n    z-index:9999;\n    overflow:hidden;\n}\n\n#navi-bar a {\n\tcolor: #119;\n\tbackground: transparent;\n\tpadding:0; margin:0;\n\ttext-decoration: none;\n}\n\n#navi-bar a:hover {\n\tbackground-color: transparent;\n\ttext-decoration: none;\n}\n\n#navi-bar a.logo {\n\tposition: absolute;\n\tleft: 13px;\n\ttop: 2px;\n\twidth: 71px;\n\theight: 20px;\n\tbackground-image: url(../../../common--images/navibar/logo20.png);\n\tfilter:progid:DXImageTransform.Microsoft.AlphaImageLoader(enabled='true', sizingMethod='scale', src='../../../common--images/navibar/logo20.png');\n\tz-index: 999;\n}\n\n#navi-bar a.logo span {\n\tdisplay: none;\n}\n\n#navi-bar .new-site {\n\tposition: absolute;\n\tleft: 120px;\n\ttop: 3px;\n}\n\n#navi-bar .new-site input.text{\n\twidth: 120px;\n\ttext-align: center;\n}\n\n#navi-bar .new-site input.empty{\n\tcolor: #666;\n}\n\n#navi-bar .share {\n\tposition: absolute;\n\tleft: 370px;\n\ttop: 4px;\n}\n\n#navi-bar .share span {\n\tvertical-align: 3px;\n}\n\n#navi-bar .share img {\n\twidth: 16px;\n\theight: 16px;\n}\n\n#navi-bar .action-buttons {\n\tdisplay: block;\n\tposition: absolute;\n\ttop: 2px;\n\tright: 120px;\n\theight: 14px;\n\tpadding: 2px;\n\tcolor: #000;\n}\n\n#navi-bar .action-buttons a {\n\tpadding: 0 3px;\n\tcolor: #000;\n}\n\n#navi-bar .join {\n\tdisplay: block;\n\tposition: absolute;\n\tleft: 570px;\n\ttop: 4px;\n\tcolor: #000;\n\tfont-weight: bold;\n}\n\n#navi-bar .random-site {\n\tdisplay: block;\n\tposition: absolute;\n\ttop: 2px;\n\tright: 50px;\n\theight: 14px;\n\tpadding: 2px;\n\t/*border: 1px solid #444;\n\tbackground-color: #F5F5F5;\n\tbackground-image: url(../../../common--theme/base/images/shade2_n.png);\n\tbackground-position: center 50px;*/\n\tcolor: #000;\n}\n\n#navi-bar .random-site:hover {\n\tborder-color: #000;\n}\n\n#navi-bar .close {\n\tposition: absolute;\n\tright: 5px;\n\ttop: 5px;\n}\n\n/* Promotional footer */\n\n#footer-bar {\n\tmax-width: 750px;\n\tmargin: 10px auto 0;\n\tpadding-top: 10px;\n\toverflow: hidden;\n\tborder-top: 1px solid #AAA;\n}\n\n#footer-bar h2 {\n\tfont-size: 130%;\n\tpadding: 5px 0;\n\tmargin: 0;\n\ttext-align: center;\n\tfont-weight: bold;\n}\n\n#footer-bar .units {\n  overflow: hidden;\n}\n\n#footer-bar .unit {\n\tfloat: left;\n\twidth: 185px;\n}\n\n#footer-bar .unit .inner {\n\tpadding: 5px 10px;\n\ttext-align: center;\n}\n\n#footer-bar .unit .image {\n\tdisplay: block;\n\theight: 60px;\n\toverflow: hidden;\n\ttext-decoration: none;\n}\n\n#footer-bar h3 {\n\tmargin: 0; padding: 5px 0 3px;\n\tfont-size: 100%;\n\tfont-weight: bold;\n}\n\n#footer-bar a {\n\ttext-decoration: none;\n\tbackground: transparent;\n\topacity: 1;\n}\n\n#footer-bar a:hover {\n\ttext-decoration: none;\n\tbackground: transparent;\n}\n\n#footer-bar .desc {\n\tfont-size: 80%;\n}\n\n#footer-bar .close {\n\tfloat:right;\n\tmargin: 5px;\n}\n\n#footer-bar .ads-here {\n  text-align: center;\n  padding: 5px;\n}\n\n/* DataForm default styles */\n\n.form-table .form-value {\n    display: block;\n}\n\n.form-table .form-error {\n    border: 1px dotted red;\n}\n\n.form-table .form-hinted {\n    color: #666;\n}\n\n.form-table .form-message {\n    color: green;\n    display: block;\n}\n\n/* [[html]] block iframes */\niframe.html-block-iframe {\n    width: 100%;\n    margin: 0;\n    padding: 0;\n    border: 0;\n    height: 0;\n    background: transparent;\n}\n\n/* Ad-related stuff */\n#boonity_free_site_bottom {\n    margin: 0 auto !important;\n}\n\n/*  \nawesome buttons are based on a blog post by ZERB\nRead there blog post for more information:\n\"Super awesome Buttons with CSS3 and RGBA\":http://www.zurb.com/article/266/super-awesome-buttons-with-css3-and-rgba \n\nthis buttons are even more awesome, as the need only one color for all three states,\nand have an super awesome onclick state\n*/\n\n/* set an awesome color for the buttons, feel free to add new colors like an .awesome.green or .awesome.secondary */\n.awesome, .awesome:hover {\n    background-color: #111;\n    color: #fff;\n}\n\n/* the awesome size gets set here. Feel Free to add new sizes, like .awesome.small or .awesome.large   */\n.awesome        { padding: 5px 10px 6px; font-size: 13px; }\n.awesome:active\t{ padding: 6px 10px 5px; }\n\n/* Touch the rest at your onw risk. */\n.awesome { \n    border: 0 !important; \n    cursor: pointer !important; \n    font-style: normal !important; \n    font-weight: bold !important; \n    line-height: 1 !important; \n    position: relative !important; \n    text-align: cente !important;\n    text-decoration: none !important; \n\n    /* vertical margin is the oposite of button's awesomeness */\n    margin-top: 0 !important;\n    margin-bottom: 0 !important;\n\n    /* not all browser support these, but who cares? */\n    text-shadow: 0 -1px 1px rgba(0,0,0,0.25), -2px 0 1px rgba(0,0,0,0.25) !important; \n\n    border-radius: 6px; \n    -moz-border-radius: 6px;\n    -webkit-border-radius: 6px;\n    box-shadow: 0 1px 2px rgba(0,0,0,0.5);\n    -moz-box-shadow: 0 1px 2px rgba(0,0,0,0.5);\n    -webkit-box-shadow: 0 1px 2px rgba(0,0,0,0.5);\n\n    /* who needs images these days? IE :D */\n    background-image: url(../images/cool-button-gradient.png);\n    background-position: center center;\n    background-repeat: repeat-x;\n\n    /* those guys don't need images: */\n    background-image: linear-gradient(top, rgba(255,255,255,.2), rgba(150,150,150,.2), rgba(0,0,0,.0)) !important;\n    background-image: -moz-linear-gradient(top, rgba(255,255,255,.2), rgba(150,150,150,.2), rgba(0,0,0,.0)) !important;\n    background-image: -webkit-gradient(linear, 0% 0%, 0% 100%, from(rgba(255,255,255,.2)), color-stop(0.5, rgba(150,150,150,.2)), to(rgba(0,0,0,.0))) !important;\n\n    /* cross browser inline block hack \n    see http://blog.mozilla.com/webdev/2009/02/20/cross-browser-inline-block/ */\n    display: -moz-inline-stack;\n    display: inline-block;\n    vertical-align: middle !important;\n    *display: inline !important;\n    position: relative;\n\n    /*disable text selection (Firefox only)*/\n    -moz-user-select: none;\n}\n\n/* OPERA only\nif there is no border set, Opera shows a transparent background-color if border-radius is set. */\n@media all and (-webkit-min-device-pixel-ratio:10000),not all and (-webkit-min-device-pixel-ratio:0) {\n    input.awesome {\n        border: 1px solid RGBa(0,0,0,0) !important;\n    }\n}\n\n/* hide selection background color */\n.awesome::selection {\n    background: transparent;\n}\n\n.awesome {\n    outline: 0; /*remove dotted line, works for links only*/\n}\n.awesome::-moz-focus-inner {\n    border: none; /* remove dotted lines for buttons */\n}\n.awesome:focus,\n.awesome:hover {\n    background-image: linear-gradient(top, rgba(255,255,255,.4), rgba(150,150,150,.3), rgba(0,0,0,.0)) !important;\n    background-image: -moz-linear-gradient(top, rgba(255,255,255,.4), rgba(150,150,150,.3), rgba(0,0,0,.0)) !important;\n    background-image: -webkit-gradient(linear, 0% 0%, 0% 100%, from(rgba(255,255,255,.4)), color-stop(0.5, rgba(150,150,150,.3)), to(rgba(0,0,0,.0))) !important;\n}\n.awesome:active\t{ \n    background-image: linear-gradient(top, rgba(0,0,0,.2), rgba(150,150,150,.2), rgba(255,255,255,.2)) !important;\n    background-image: -moz-linear-gradient(top, rgba(0,0,0,.2), rgba(150,150,150,.2), rgba(255,255,255,.2)) !important;\n    background-image: -webkit-gradient(linear, 0% 0%, 0% 100%, from(rgba(0,0,0,.2)), color-stop(0.5, rgba(150,150,150,.2)), to(rgba(255,255,255,.2))) !important;\n\n    box-shadow: inset 0 1px 2px rgba(0,0,0,0.7) !important;\n    -moz-box-shadow: inset 0 1px 2px rgba(0,0,0,0.7) !important; \n    -webkit-box-shadow: inset 0 1px 2px rgba(0,0,0,0.7) !important;\n}\n\n.awesome.blue, .awesome.blue:hover {\n    background-color: #0A50FF;\n}\n.awesome.darkblue, .awesome.darkblue:hover {\n    background-color: #0A50AA;\n}\n.awesome.red, .awesome.red:hover {\n    background-color: #e33100;\n}\n.awesome.green, .awesome.green:hover {\n    background-color: #3ACC00;\n}\n.awesome.grey, .awesome.grey:hover {\n    background-color: #777;\n}\n\n/* Safari doesn't support inset box shadow, so we better remove it */\n@media screen and (-webkit-min-device-pixel-ratio:0){\n    .awesome:active\t{ \n        -webkit-box-shadow: none;\n    }\n}\n\n.awesome.small \t        { padding: 4px 7px 5px; font-size: 10px; }\n.awesome.small:active\t{ padding: 5px 7px 4px; }\n.awesome.medium         { /* default */ }\n.awesome.medium:active\t{ padding: 6px 10px 5px; }\n.awesome.large \t        { padding: 8px 14px 9px; font-size: 14px; }\n.awesome.large:active\t{ padding: 9px 14px 8px; }\n.awesome.larger \t    { padding: 10px 17px 11px; font-size: 16px; }\n.awesome.larger:active\t{ padding: 11px 17px 10px; }\n.awesome.huge \t        { padding: 12px 22px 13px; font-size: 18px; }\n.awesome.huge:active\t{ padding: 13px 22px 12px; }\n\n/* guest commenting mode */\ntable.guest-commenting {\n    border-collapse: collapse;\n    border: 0;\n    padding: 0;\n    margin-bottom: 2px;\n}\n\ntable.guest-commenting td {\n    padding: 2px 6px 0 0;\n}\n\ntable.guest-commenting td input {\n    margin: 0;\n}\n\ntable.guest-commenting td label.hint {\n    color: #666;\n}\n\n/* Wikidot Hybrid Modules */\n.wikidot-hybrid-module-loading {\n    padding-top: 20px;\n    background: no-repeat center center url('../images/progress/progressbar.gif');\n}\n\n/* TipTip CSS - Version 1.2 */\n\n#tiptip_holder {\n\tdisplay: none;\n\tposition: absolute;\n\ttop: 0;\n\tleft: 0;\n\tz-index: 99999;\n}\n\n#tiptip_holder.tip_top {\n\tpadding-bottom: 5px;\n}\n\n#tiptip_holder.tip_bottom {\n\tpadding-top: 5px;\n}\n\n#tiptip_holder.tip_right {\n\tpadding-left: 5px;\n}\n\n#tiptip_holder.tip_left {\n\tpadding-right: 5px;\n}\n\n#tiptip_content {\n\tfont-size: 11px;\n\tcolor: #fff;\n\ttext-shadow: 0 0 2px #000;\n\tpadding: 4px 8px;\n\tborder: 1px solid rgba(255,255,255,0.25);\n\tbackground-color: rgb(25,25,25);\n\tbackground-color: rgba(25,25,25,0.92);\n\tbackground-image: -webkit-gradient(linear, 0% 0%, 0% 100%, from(transparent), to(#000));\n\tborder-radius: 3px;\n\t-webkit-border-radius: 3px;\n\t-moz-border-radius: 3px;\n\tbox-shadow: 0 0 3px #555;\n\t-webkit-box-shadow: 0 0 3px #555;\n\t-moz-box-shadow: 0 0 3px #555;\n}\n\n#tiptip_arrow, #tiptip_arrow_inner {\n\tposition: absolute;\n\tborder-color: transparent;\n\tborder-style: solid;\n\tborder-width: 6px;\n\theight: 0;\n\twidth: 0;\n}\n\n#tiptip_holder.tip_top #tiptip_arrow {\n\tborder-top-color: #fff;\n\tborder-top-color: rgba(255,255,255,0.35);\n}\n\n#tiptip_holder.tip_bottom #tiptip_arrow {\n\tborder-bottom-color: #fff;\n\tborder-bottom-color: rgba(255,255,255,0.35);\n}\n\n#tiptip_holder.tip_right #tiptip_arrow {\n\tborder-right-color: #fff;\n\tborder-right-color: rgba(255,255,255,0.35);\n}\n\n#tiptip_holder.tip_left #tiptip_arrow {\n\tborder-left-color: #fff;\n\tborder-left-color: rgba(255,255,255,0.35);\n}\n\n#tiptip_holder.tip_top #tiptip_arrow_inner {\n\tmargin-top: -7px;\n\tmargin-left: -6px;\n\tborder-top-color: rgb(25,25,25);\n\tborder-top-color: rgba(25,25,25,0.92);\n}\n\n#tiptip_holder.tip_bottom #tiptip_arrow_inner {\n\tmargin-top: -5px;\n\tmargin-left: -6px;\n\tborder-bottom-color: rgb(25,25,25);\n\tborder-bottom-color: rgba(25,25,25,0.92);\n}\n\n#tiptip_holder.tip_right #tiptip_arrow_inner {\n\tmargin-top: -6px;\n\tmargin-left: -5px;\n\tborder-right-color: rgb(25,25,25);\n\tborder-right-color: rgba(25,25,25,0.92);\n}\n\n#tiptip_holder.tip_left #tiptip_arrow_inner {\n\tmargin-top: -6px;\n\tmargin-left: -7px;\n\tborder-left-color: rgb(25,25,25);\n\tborder-left-color: rgba(25,25,25,0.92);\n}\n\n/* Webkit Hacks  */\n@media screen and (-webkit-min-device-pixel-ratio:0) {\t\n\t#tiptip_content {\n\t\tpadding: 4px 8px 5px 8px;\n\t\tbackground-color: rgba(45,45,45,0.88);\n\t}\n\t#tiptip_holder.tip_bottom #tiptip_arrow_inner { \n\t\tborder-bottom-color: rgba(45,45,45,0.88);\n\t}\n\t#tiptip_holder.tip_top #tiptip_arrow_inner { \n\t\tborder-top-color: rgba(20,20,20,0.92);\n\t}\n}\n\n.gallery-image-size-small {\n  max-width: 240px;\n  max-height: 240px;\n}\n.gallery-image-size-medium  {\n  max-width: 500px;\n  max-height: 500px;\n}\n.gallery-image-size-thumbnail {\n  max-width: 100px;\n  max-height: 100px;\n}\n.gallery-image-size-square {\n  max-width: 75px;\n  max-height: 75px;\n}\n\n#new-post-div input.text {\n  font-weight:bold;\n  font-size: 130%;\n  width: 95%;\n}\n\n#new-post-div textarea#np-text {\n  width: 95%;\n}\n\n.flag-user-ok {\n  color: #4B4;\n  font-size: 150%;\n  border: 1px solid #000;\n  padding: 3px;\n  margin: 5px;\n}\n.flag-user-abusive {\n  color: #CCC;\n  font-size: 150%;\n  border: 1px solid #DDD;\n  padding: 3px;\n  margin: 5px;\n  text-decoration: none;\n}\n\n.unflag-user-ok {\n  color: #CCC;\n  font-size: 150%;\n  border: 1px solid #DDD;\n  padding: 3px;\n  margin: 5px;\n  text-decoration: none;\n}\n\n.unflag-user-abusive {\n  color: #B44;\n  font-size: 150%;\n  border: 1px solid #000;\n  padding: 3px;\n  margin: 5px;\n}\n\n/* Moved from FileUploadModule.css */\n\n#upload-file-list table .progress .progress-bar {\n\twidth: 200px;\t\n\tleft:0;margin:0;\n\tposition: relative;\n\theight: 1.5em;\n\tz-index: 1;\n}\n\n#upload-file-list table .progress .progress-bar span{\n\tz-index: 2;\n\tposition: relative;\n\tdisplay: block;\n\ttext-align: center;\n\tmargin: 0 auto;\n}\n\n#upload-file-list table .progress .progress-bar{\n\tbackground-color: #DDD;\n\twidth: 0;\n\theight: 1.5em;\n\tz-index: 1;\n}\n\n/* END of FileUploadModule.css fragment */\n\n\n/* GLOBAL WIDTH */\n\n#header, #top-bar {\n\twidth: 804px;\n\tmargin: 0 auto;\n}\n\nbody {\n\tbackground-color: #fff;\n\tfont-size: 0.80em;\n\tcolor: #333;\n}\n\ndiv#container-wrap {\n\tbackground-image: url(../images/body_bg.png);\n\tbackground-repeat: repeat-x;\n}\n\n\n\n/* HEADER */\n\n#header {\n\theight: 140px;\n\tposition: relative;\n\tz-index: 10;\n\tpadding-bottom: 22px; /* FOR MENU */\n}\n\n#search-top-box {\n\tposition: absolute;\n\ttop: 79px;\n\tright: 9px;\n\twidth: 250px;\n\ttext-align: right;\n}\n\n#login-status {\n\tcolor: #aaa;\n\tfont-size: 90%;\n\tz-index: 30;\n}\n\n#login-status a {\n\tbackground: transparent;\n\tcolor: #ddd;\n}\n\n#login-status ul a {\n\tcolor: #700;\n\tbackground: transparent;\n}\n\n#account-topbutton {\n\tbackground: #ccc;\n\tcolor: #700;\n}\n\n.printuser img.small {\n\tmargin-right: 1px;\n}\n\n#header h1 {\n\tmargin: 0;\n\tpadding: 0;\n\tfloat: left;\n\tmax-height: 105px;\n}\n\n#header h2 {\n\tmargin: 0;\n\tpadding: 0;\n\tclear: left;\n\tfloat: left;\n\tfont-size: 105%;\n\tmax-height: 38px;\n}\n\n#header h1 a {\n\tdisplay: block;\n\tmargin: 0;\n\tpadding: 80px 0 25px;\n\tline-height: 0px;\n\tmax-height: 0px;\n\tcolor: #eee;\n\tbackground: transparent;\n\tfont-size: 180%;\n\ttext-decoration: none;\n}\n\n#header h2 span {\n\tdisplay: block;\n\tmargin: 0;\n\tpadding: 19px 0;\n\tline-height: 0px;\n\tmax-height: 0px;\n\tcolor: #a02;\n\tfont-weight: bold;\n}\n\n\n\n/* TOP MENU */\n\n#top-bar {\n\tposition: absolute;\n\tz-index: 50;\n\ttop: 140px;\n\tright: 0;\n\theight: 21px;\n\tline-height: 18px;\n\tpadding: 0;\n\tz-index: 20;\n\tfont-size: 90%;\n}\n\n#top-bar ul {\n\tfloat: right;\n}\n\n#top-bar a {\n\tcolor: #fff;\n\tbackground: transparent;\n}\n\n#top-bar ul li, #top-bar ul li ul {\n\tborder-width: 1px 0 0;\n\tborder-color: #444;\n\tborder-style: solid;\n}\n\n#top-bar ul li a {\n\tborder-style: solid;\n\tborder-color: #444;\n\tborder-width: 0 0 0 1px;\n\ttext-decoration: none;\n\tpadding-top: 10px;\n\tpadding-bottom: 10px;\n\tline-height: 1px;\n\tmax-height: 1px;\n\toverflow: hidden;\n}\n\n#top-bar ul li.sfhover a,\n#top-bar ul li:hover a {\n\tbackground: #eee;\n\tcolor: #a01;\n}\n\n#top-bar ul li.sfhover ul li a,\n#top-bar ul li:hover ul li a {\n\tborder-width: 0;\n\twidth: 150px;\n\tborder-top: 1px solid #ddd;\n\tline-height: 160%;\n\theight: auto;\n\tmax-height: none;\n\tpadding-top: 0;\n\tpadding-bottom: 0;\n}\n\n#top-bar ul li.sfhover a:hover,\n#top-bar ul li:hover a:hover {\n\tbackground: #fff;\n\ttext-decoration: none;\n}\n\n#top-bar ul li ul {\n\tborder-width: 0 1px 1px 1px;\n\twidth: auto;\n}\n\n#top-bar ul li ul li, #top-bar ul li ul li.sfhover,\n#top-bar ul li ul li, #top-bar ul li ul li:hover {\n\tborder-width: 0;\n}\n\n#top-bar ul li ul li a {\n\tborder-width: 0;\n}\n\n#top-bar ul li ul a, #top-bar a:hover {\n\tcolor: #a01;\n}\n\n/* IE7 HACK */ \n#top-bar ul > li > ul {  \n\t*margin-top: -4px; \n}\n\n\n/* SIDE MENU */\n\n#side-bar {\n\tclear: both;\n\tpadding: 10px;\n\tmargin: 0 0 0 2em;\n\twidth: 15em;\n\tborder: 1px solid #dedede;\n}\n\n\n\n/* CONTENT */\n\n#main-content {\n\tmargin: 0 4em 0 23em;\n}\n\n\n\n/* YUI-TABS */\n\n.yui-navset .yui-content{\n\tbackground-color: #f5f5f5;\n}\n\n.yui-navset .yui-nav a,\n.yui-navset .yui-navset-top .yui-nav a {\n\tbackground-color:#d8d8d8;\n\tbackground-image: url(../images/yuitabs.png);\n}\n\n.yui-navset .yui-nav .selected a,\n.yui-navset .yui-nav .selected a:focus, /* no focus effect for selected */\n.yui-navset .yui-nav .selected a:hover { /* no hover effect for selected */\n\tbackground:#700 url(../images/yuitabs.png) repeat-x left -1400px; /* selected tab background */\n\tcolor:#fff;\n}\n\n.yui-navset .yui-nav a:hover,\n.yui-navset .yui-nav a:focus {\n\tbackground:#d88 url(../images/yuitabs.png) repeat-x left -1300px;\n\ttext-decoration: none;\n}\n\n.yui-navset .yui-nav,\n.yui-navset .yui-navset-top .yui-nav {\n\tborder-color: #444;\n}\n\n.yui-navset .yui-nav,\n.yui-navset .yui-navset-top .yui-nav {\n\tborder-color: #444;\n}\n\n.yui-navset li {\n\tline-height: normal;\n}\n\n\n\n/* FOOTER */\n\n#footer {\n\tclear: both;\n\tfont-size: 77%;\n\tbackground: #444;\n\tcolor: #bbb;\n\tmargin-top: 15px;\n\tpadding: 3px 10px;\n}\n\n#footer .options {\n\tvisibility: visible;\n\tdisplay: block;\n\tfloat: right;\n\twidth: 50%;\n\tfont-size: 100%;\n\ttext-align: right;\n}\n\n#footer a {\n\tcolor: #fff;\n\tbackground: transparent;\n}\n\n\n\n/* COMMON */\n\n#content-wrap {\n\tmargin-top: 2em;\n}\n\nh1, #page-title {\n\tcolor: #901;\n\tpadding: 0 0 0.25em;\n\tmargin: 0 0 0.6em;\n\tfont-weight: normal;\n}\n\nh1 {\n\tmargin-top: 0.7em;\n\tpadding: 0;\n\tfont-weight: bold;\n}\n\nh2, h3, h4, h5, h6, h7 {\n\tmargin: 0.5em 0 0.4em;\n\tpadding: 0;\n\tletter-spacing: 1px;\n}\n\n#page-title {\n\tborder-color: #bbb;\n}\n\nul {\n\t/*list-style-image: url(../images/bullet.gif);*/\n\tlist-style: square;\n}\n\n#top-bar ul {\n/*\tlist-style-image: none; /* IE ONLY! IF list-style-image IS SET */\n}\n\n\nli, p {\n\tline-height: 141%;\n}\n\n\na {\n\tcolor: #b01;\n\ttext-decoration: none;\n}\n\n\na.newpage {\n\tcolor: #d61;\n\ttext-decoration: none;\n}\n\na:hover {\n\ttext-decoration: underline;\n}\n\n\n\n/* SOME NICE BOXES */\n\ndiv.sexy-box {\n\tbackground: #eee;\n\tborder: 1px solid #ccc;\n\tpadding: 0 10px 12px;\n\tmargin: 7px 4px 12px;\n\toverflow: hidden;\n}\n\ndiv.sexy-box div.image-container img {\n    margin: 5px;\n    padding: 2px;\n    border: 1px solid #999;\n}\n\n/* GLOBAL WIDTH */\n\n#top-bar {\n\twidth: 854px;\n\tmargin: 0 auto;\n\tright: -450px;\n}\n\nbody {\n\tbackground-color: #eeeeee;\n\tfont-size: 0.80em;\n\tcolor: #333;\n}\n\n/* HEADER */\n\n#header {\n\theight: 140px;\n\tposition: relative;\n\tright: 400px;\n\tpadding-bottom: 22px; /* FOR MENU */\n        display: none\n\twidth: 804px;\n\tmargin: 0 auto;\n}\n\n#search-top-box {\n\tposition: absolute;\n\ttop: 79px;\n\tright: 9px;\n\twidth: 250px;\n\ttext-align: right;\n\tright: -450px;\n        visibility: hidden;\n}\n\n#account-topbutton {\n\tbackground: #ccc;\n\tcolor: #700;\n}\n\n.printuser img.small {\n\tmargin-right: 1px;\n}\n\n#header h1 {\n\tmargin: 0;\n\tpadding: 0;\n\tfloat: left;\n\tmax-height: 105px;\n}\n\n#header h2 {\n\tmargin: 0;\n\tpadding: 0;\n\tclear: left;\n\tfloat: left;\n\tfont-size: 105%;\n\tmax-height: 38px;\n        display: none;\n}\n\n#header h1 a {\n        display:none;\n}\n\n#header h2 span {\n\tdisplay: block;\n\tmargin: 0;\n\tpadding: 19px 0;\n\tline-height: 0px;\n\tmax-height: 0px;\n\tcolor: transparent;\n\tfont-weight: bold;\n}\n\n\n\n/* TOP MENU */\n\n#top-bar {\n\tposition: absolute;\n\tz-index: 50;\n\ttop: 140px;\n\tright: -450;\n\theight: 21px;\n\tline-height: 18px;\n\tpadding: 0;\n\tz-index: 20;\n\tfont-size: 90%;\n}\n\n#top-bar ul {\n\tfloat: right;\n}\n\n#top-bar a {\n\tcolor: #fff;\n\tbackground: transparent;\n}\n\n#top-bar ul li, #top-bar ul li ul {\n\tborder-width: 0px 0 0;\n\tborder-color: #2F1E1A;\n\tborder-style: solid;\n}\n\n#top-bar ul li a {\n\tborder-style: solid;\n\tborder-color: #2F1E1A;\n\tborder-width: 0 0 0 0px;\n\ttext-decoration: none;\n\tpadding-top: 10px;\n\tpadding-bottom: 10px;\n\tline-height: 1px;\n\tmax-height: 1px;\n\toverflow: hidden;\n}\n\n#top-bar ul li.sfhover a,\n#top-bar ul li:hover a {\n\tbackground: #eee;\n\tcolor: #a01;\n}\n\n#top-bar ul li.sfhover ul li a,\n#top-bar ul li:hover ul li a {\n\tborder-width: 0;\n\twidth: 150px;\n\tborder-top: 1px solid #ddd;\n\tline-height: 160%;\n\theight: auto;\n\tmax-height: none;\n\tpadding-top: 0;\n\tpadding-bottom: 0;\n}\n\n#top-bar ul li.sfhover a:hover,\n#top-bar ul li:hover a:hover {\n\tbackground: #fff;\n\ttext-decoration: none;\n}\n\n#top-bar ul li ul {\n\tborder-width: 0 1px 1px 1px;\n\twidth: auto;\n}\n\n#top-bar ul li ul li, #top-bar ul li ul li.sfhover,\n#top-bar ul li ul li, #top-bar ul li ul li:hover {\n\tborder-width: 0;\n}\n\n#top-bar ul li ul li a {\n\tborder-width: 0;\n}\n\n#top-bar ul li ul a, #top-bar a:hover {\n\tcolor: #a01;\n}\n\n/* IE7 HACK */ \n#top-bar ul > li > ul {  \n\t*margin-top: -4px; \n}\n\n\n/* SIDE MENU */\n\n#side-bar {\n\tclear: both;\n\tpadding: 2px;\n\tmargin: 0 2em 0 2em;\n\twidth: 15em;\n\tborder: none; /* reset border */\n        border-right: 1px solid #dedede;\n}\n\n/* PAGE TAGS */\n\n.page-tags span {\ndisplay: block;\n}\n\n/* CONTENT */\n\n#main-content {\n\tmargin: 0 4em 0 23em;\n}\n\n/* YUI-TABS */\n\n.yui-navset .yui-content{\n\tbackground-color: #f5f5f5;\n}\n\n.yui-navset .yui-nav a,\n.yui-navset .yui-navset-top .yui-nav a {\n\tbackground-color:#d8d8d8;\n\tbackground-image: url(../images/yuitabs.png);\n}\n\n.yui-navset .yui-nav .selected a,\n.yui-navset .yui-nav .selected a:focus, /* no focus effect for selected */\n.yui-navset .yui-nav .selected a:hover { /* no hover effect for selected */\n\tbackground:#700 url(../images/yuitabs.png) repeat-x left -1400px; /* selected tab background */\n\tcolor:#fff;\n}\n\n.yui-navset .yui-nav a:hover,\n.yui-navset .yui-nav a:focus {\n\tbackground:#d88 url(../images/yuitabs.png) repeat-x left -1300px;\n\ttext-decoration: none;\n}\n\n.yui-navset .yui-nav,\n.yui-navset .yui-navset-top .yui-nav {\n\tborder-color: #444;\n}\n\n.yui-navset .yui-nav,\n.yui-navset .yui-navset-top .yui-nav {\n\tborder-color: #444;\n}\n\n.yui-navset li {\n\tline-height: normal;\n}\n\n\n\n/* FOOTER */\n\n#footer {\n\tclear: both;\n\tfont-size: 77%;\n\tbackground: #2E1F1A;\n\tcolor: #bbb;\n\tmargin-top: 15px;\n\tpadding: 3px 10px;\n}\n\n#footer .options {\n\tvisibility: visible;\n\tdisplay: block;\n\tfloat: right;\n\twidth: 50%;\n\tfont-size: 100%;\n\ttext-align: right;\n}\n\n#footer a {\n\tcolor: #fff;\n\tbackground: transparent;\n}\n\n\n\n/* COMMON */\n\n#content-wrap {\n\tmargin-top: 2em;\n}\n\nh1, #page-title {\n\tcolor: #901;\n\tpadding: 0 0 0.25em;\n\tmargin: 0 0 0.6em;\n\tfont-weight: normal;\n}\n\nh1 {\n\tmargin-top: 0.7em;\n\tpadding: 0;\n\tfont-weight: bold;\n}\n\nh2, h3, h4, h5, h6, h7 {\n\tmargin: 0.5em 0 0.4em;\n\tpadding: 0;\n\tletter-spacing: 1px;\n}\n\n#page-title {\n\tborder-color: #bbb;\n}\n\nul {\n\t/*list-style-image: url(../images/bullet.gif);*/\n\tlist-style: square;\n}\n\n#top-bar ul {\n/*\tlist-style-image: none; /* IE ONLY! IF list-style-image IS SET */\n}\n\n\nli, p {\n\tline-height: 141%;\n}\n\n\na {\n\tcolor: #b01;\n\ttext-decoration: none;\n}\n\n\na.newpage {\n\tcolor: #d61;\n\ttext-decoration: none;\n}\n\na:hover {\n\ttext-decoration: underline;\n}\n\n\n\n/* SOME NICE BOXES */\n\ndiv.sexy-box {\n\tbackground: #eee;\n\tborder: 1px solid #ccc;\n\tpadding: 0 10px 12px;\n\tmargin: 7px 4px 12px;\n\toverflow: hidden;\n}\n\ndiv.sexy-box div.image-container img {\n    margin: 5px;\n    padding: 2px;\n    border: 1px solid #999;\n}\n";

const WIKI_CSS = "/* AQW Wiki Enhanced - wiki theme layer (v0.1)\n   Tokens mirror design/tokens.css. Dark = Evil is the flagship. */\n\nhtml.aqwe {\n    --aqwe-surface-page: #EDEDEA;\n    --aqwe-surface: #FBFBFA;\n    --aqwe-raised: #FFFFFF;\n    --aqwe-sunken: #E3E3DF;\n    --aqwe-text: #26251F;\n    --aqwe-text-2: #55534A;\n    --aqwe-muted: #85817A;\n    --aqwe-accent: #9E1D24;\n    --aqwe-gold: #A97E2F;\n    --aqwe-gold-bright: #C9A254;\n    --aqwe-owned: #1F7A31;\n    --aqwe-owned-soft: rgba(31, 122, 49, 0.10);\n    --aqwe-bank: #9A6F1D;\n    --aqwe-bank-soft: rgba(154, 111, 29, 0.13);\n    --aqwe-quest: #7B2CBF;   /* time-gated quests: the Legend purple family, never the bank gold */\n    --aqwe-gift: #C0417E;    /* friendship hearts are pink in the game */\n    --aqwe-merge: #1F6E74;   /* its own teal - gray read as just more text */\n    --aqwe-border: rgba(38, 37, 31, 0.14);\n    --aqwe-shadow: 0 4px 12px rgba(38, 37, 31, 0.12), 0 16px 40px rgba(38, 37, 31, 0.18);\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] {\n    --aqwe-surface-page: #1B1C21;\n    --aqwe-surface: #232429;\n    --aqwe-raised: #2A2B31;\n    --aqwe-sunken: #17181C;\n    --aqwe-text: #E9E5DC;\n    --aqwe-text-2: #B5AFA2;\n    --aqwe-muted: #837D71;\n    --aqwe-accent: #D8433B;\n    --aqwe-gold: #D4A853;\n    --aqwe-gold-bright: #E8C57A;\n    --aqwe-owned: #5FBF6E;\n    --aqwe-owned-soft: rgba(95, 191, 110, 0.14);\n    --aqwe-bank: #D4A853;\n    --aqwe-bank-soft: rgba(212, 168, 83, 0.16);\n    --aqwe-quest: #B98AE8;\n    --aqwe-gift: #E88BC0;\n    --aqwe-merge: #6FC3CB;\n    --aqwe-border: rgba(233, 229, 220, 0.12);\n    --aqwe-shadow: 0 4px 12px rgba(0, 0, 0, 0.40), 0 16px 40px rgba(0, 0, 0, 0.50);\n}\n\n/* ---------------- Evil: readable dark wiki core ---------------- */\n\nhtml.aqwe[data-aqwe-theme=\"evil\"] {\n    /* the browser's own furniture follows the theme: scrollbars, form\n       controls and dropdowns render dark on every wiki page */\n    color-scheme: dark;\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] body {\n    background-color: var(--aqwe-surface-page);\n    color: var(--aqwe-text);\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] #main-content,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #container-wrap-wrap,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #content-wrap {\n    background-color: var(--aqwe-surface-page);\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] #page-content,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #page-content p,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #page-content li,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #page-content td,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #main-content h1,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #main-content h2,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #main-content h3 {\n    color: var(--aqwe-text);\n    background-color: transparent;\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] #page-title { color: var(--aqwe-accent); border-color: var(--aqwe-border); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] a { color: #E06A5E; background: transparent; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] a:hover { color: #F08074; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] #side-bar {\n    background: transparent;\n    border-right: 1px solid var(--aqwe-border);\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] #side-bar a,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #side-bar p,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #side-bar h1,\nhtml.aqwe[data-aqwe-theme=\"evil\"] #side-bar h2 { color: var(--aqwe-text-2); background: transparent; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .yui-navset .yui-content { background-color: var(--aqwe-surface); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .yui-navset .yui-nav a { background: var(--aqwe-sunken); color: var(--aqwe-text-2); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .yui-navset .yui-nav .selected a { background: var(--aqwe-accent); color: #fff; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] table.wiki-content-table td,\nhtml.aqwe[data-aqwe-theme=\"evil\"] table.wiki-content-table th {\n    background: var(--aqwe-surface);\n    border-color: var(--aqwe-border);\n    color: var(--aqwe-text);\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] blockquote,\nhtml.aqwe[data-aqwe-theme=\"evil\"] div.sexy-box,\nhtml.aqwe[data-aqwe-theme=\"evil\"] .code {\n    background: var(--aqwe-surface);\n    border-color: var(--aqwe-border);\n    color: var(--aqwe-text);\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] #footer { background: #141519; color: var(--aqwe-muted); }\n/* The homepage: its own module paints every section cell and news post\n   in salmon (#f2e0d4 cells, #f0d5ca post frames) - unreadable under\n   Evil's light text. They move onto ember-warmed darks mixed from our\n   own tokens, so the homepage keeps its warmth in Shadowfall: cells\n   and post bodies share one tone, post frames run one step warmer,\n   exactly the layering the wiki designed in pink. */\nhtml.aqwe[data-aqwe-theme=\"evil\"] .info-cell { background-color: color-mix(in srgb, var(--aqwe-accent) 7%, var(--aqwe-surface)); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .post { background-color: color-mix(in srgb, var(--aqwe-accent) 13%, var(--aqwe-raised)); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .post-body { background-color: color-mix(in srgb, var(--aqwe-accent) 7%, var(--aqwe-surface)); color: var(--aqwe-text); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .post .avatarhover img.small { background-color: color-mix(in srgb, var(--aqwe-accent) 9%, var(--aqwe-raised)) !important; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] #u-welcome hr { background-color: var(--aqwe-border); }\n/* The homepage buttons ARE anchors painted by background-color, and the\n   blanket Evil link rule (background: transparent) erased them - restate\n   their own design: solid reds work on dark as-is, the outline search\n   buttons swap their black ink for ours, socials keep their brand colors */\nhtml.aqwe[data-aqwe-theme=\"evil\"] .release-buttons a,\nhtml.aqwe[data-aqwe-theme=\"evil\"] .social-buttons a { background-color: var(--dark-red); color: #fff; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .release-buttons a:hover,\nhtml.aqwe[data-aqwe-theme=\"evil\"] .social-buttons a:hover { background-color: var(--darker-red); color: #fff; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .search-buttons a { background-color: transparent; color: var(--aqwe-text); border: 2px solid var(--dark-red); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .search-buttons a:hover { background-color: var(--darker-red); color: #fff; border-color: var(--darker-red); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] a.twitter-logo { background-color: var(--twitter-blue); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] a.twitter-logo:hover { background-color: var(--twitter-blue-hover); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] a.discord-logo { background-color: var(--discord-blurple); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] a.discord-logo:hover { background-color: var(--discord-blurple-hover); }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .category-list li a { background-color: #770c0c; color: #fff; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] .category-list li a:hover { background-color: #a82828; }\n/* the announcements list scrolls - it wears the popup's thin themed bar */\nhtml.aqwe[data-aqwe-theme=\"evil\"] #u-post-list {\n    scrollbar-width: thin;\n    scrollbar-color: color-mix(in srgb, var(--aqwe-text-2) 45%, transparent) transparent;\n}\nhtml.aqwe[data-aqwe-theme=\"evil\"] #u-post-list::-webkit-scrollbar { width: 8px; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] #u-post-list::-webkit-scrollbar-track { background: transparent; }\nhtml.aqwe[data-aqwe-theme=\"evil\"] #u-post-list::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--aqwe-text-2) 45%, transparent); border-radius: 999px; border: 2px solid transparent; background-clip: padding-box; }\n\n/* Nav tabs over the banner: readable in BOTH themes (WCAG AA) */\nhtml.aqwe #top-bar a {\n    color: #F0ECE4;\n    background: rgba(20, 21, 25, 0.85);\n    border-radius: 4px;\n}\nhtml.aqwe #top-bar ul li:hover a, html.aqwe #top-bar ul li.sfhover a {\n    background: rgba(20, 21, 25, 0.96);\n    color: #E8C57A;\n}\nhtml.aqwe #top-bar ul li ul { border-color: rgba(255,255,255,0.12); }\n\n/* ---------------- Ownership ---------------- */\n\nhtml.aqwe a.aqwe-owned, html.aqwe #page-title.aqwe-owned { color: var(--aqwe-owned) !important; }\nhtml.aqwe a.aqwe-bank, html.aqwe #page-title.aqwe-bank { color: var(--aqwe-bank) !important; }\n/* the pill centers its icon by construction: fixed 16px height, grid\n   centering - no more baseline drift sitting the bank 1px low */\nhtml.aqwe .aqwe-glyph {\n    display: inline-grid;\n    place-items: center;\n    height: 16px;\n    margin-left: 5px;\n    padding: 0 6px;\n    border-radius: 999px;\n    vertical-align: -1px;   /* measured to the shared midline of tick, name, chips and quantity */\n    background: var(--aqwe-owned-soft);\n    color: var(--aqwe-owned);\n    border: 1px solid currentColor;\n}\nhtml.aqwe .aqwe-glyph svg { width: 12px; height: 12px; display: block; }\n/* title-level icons: equal height, centered on the title's midline */\nhtml.aqwe #page-title .aqwe-glyph,\nhtml.aqwe #page-title .aqwe-goal-star {\n    display: inline-grid;\n    place-items: center;\n    height: 30px;\n    vertical-align: middle;\n    margin-top: -4px;\n}\nhtml.aqwe #page-title .aqwe-glyph { padding: 0 10px; }\nhtml.aqwe #page-title .aqwe-glyph svg { width: 18px; height: 18px; vertical-align: 0; }\nhtml.aqwe #page-title .aqwe-goal-star { font-size: 17px; line-height: 1; padding: 0 13px; }\nhtml.aqwe .aqwe-bank .aqwe-glyph { background: var(--aqwe-bank-soft); color: var(--aqwe-bank); }\n\n/* ---------------- Farm Goal star ---------------- */\n\nhtml.aqwe .aqwe-goal-star {\n    appearance: none;\n    margin-left: 10px;\n    padding: 1px 10px;\n    font-size: 0.62em;\n    vertical-align: 4px;\n    border-radius: 8px;\n    border: 1px solid var(--aqwe-border);\n    background: var(--aqwe-raised);\n    color: var(--aqwe-muted);\n    cursor: pointer;\n}\nhtml.aqwe .aqwe-goal-star:hover { color: var(--aqwe-gold-bright); border-color: var(--aqwe-gold); }\nhtml.aqwe .aqwe-goal-star.set { color: var(--aqwe-gold-bright); background: rgba(212, 168, 83, 0.14); border-color: var(--aqwe-gold); }\n\n/* ---------------- Boost banner chip ---------------- */\n\nhtml.aqwe .aqwe-boost {\n    display: inline-block;\n    margin-left: 12px;\n    padding: 2px 12px;\n    font-size: 0.55em;\n    font-weight: 700;\n    vertical-align: 6px;\n    border-radius: 999px;\n    letter-spacing: 0.02em;\n}\nhtml.aqwe .aqwe-boost-xp { color: #8FB8BD; background: rgba(143, 184, 189, 0.13); border: 1px solid rgba(143, 184, 189, 0.4); }\nhtml.aqwe .aqwe-boost-class { color: #E06A5E; background: rgba(224, 106, 94, 0.13); border: 1px solid rgba(224, 106, 94, 0.4); }\nhtml.aqwe .aqwe-boost-rep { color: #58C978; background: rgba(88, 201, 120, 0.13); border: 1px solid rgba(88, 201, 120, 0.4); }\nhtml.aqwe .aqwe-boost-gold, html.aqwe .aqwe-boost-all { color: #D1AB3C; background: rgba(209, 171, 60, 0.13); border: 1px solid rgba(209, 171, 60, 0.4); }\nhtml.aqwe[data-aqwe-theme=\"good\"] .aqwe-boost-xp { color: #272D2E; }\nhtml.aqwe[data-aqwe-theme=\"good\"] .aqwe-boost-class { color: #660000; }\nhtml.aqwe[data-aqwe-theme=\"good\"] .aqwe-boost-rep { color: #006600; }\nhtml.aqwe[data-aqwe-theme=\"good\"] .aqwe-boost-gold { color: #8F6D14; }\n\n/* ---------------- How to Obtain recipe panel ---------------- */\n\nhtml.aqwe .aqwe-recipe {\n    margin: 10px 0;\n    max-width: 560px;\n    border: 1px solid var(--aqwe-border);\n    border-radius: 12px;\n    background: var(--aqwe-surface);\n    overflow: hidden;\n    font-family: \"Segoe UI\", system-ui, sans-serif;\n    /* OUR rhythm, on every page: wikidot ships per-page line-height\n       modules (141% on most item pages, absent on others) and an\n       inherited line box made the same panel measure differently from\n       page to page - rows are 19px lines, source lines 16px, everywhere */\n    line-height: 19px;\n}\nhtml.aqwe .aqwe-recipe-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 12px;\n    padding: 9px 14px;\n    background: var(--aqwe-sunken);\n    border-bottom: 1px solid var(--aqwe-border);\n    font-weight: 700;\n    font-size: 13px;\n    color: var(--aqwe-text);\n}\nhtml.aqwe .aqwe-meter { display: flex; align-items: center; gap: 8px; font-size: 11.5px; font-weight: 600; color: var(--aqwe-muted); }\nhtml.aqwe .aqwe-bar {\n    width: 110px; height: 6px;\n    border-radius: 999px;\n    background: var(--aqwe-surface-page);\n    border: 1px solid var(--aqwe-border);\n    overflow: hidden;\n    display: inline-block;\n}\nhtml.aqwe .aqwe-bar > span { display: block; height: 100%; background: linear-gradient(90deg, var(--aqwe-accent), var(--aqwe-gold)); border-radius: 999px; }\nhtml.aqwe .aqwe-recipe-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    padding: 7px 14px;\n    font-size: 13px;\n    border-top: 1px solid var(--aqwe-border);\n}\nhtml.aqwe .aqwe-recipe-row:first-of-type { border-top: 0; }\nhtml.aqwe .aqwe-qty { font-weight: 600; font-variant-numeric: tabular-nums; color: var(--aqwe-muted); }\nhtml.aqwe .aqwe-recipe-row.ok .aqwe-qty { color: var(--aqwe-owned); }\nhtml.aqwe .aqwe-recipe-row.part .aqwe-qty { color: var(--aqwe-gold); }\nhtml.aqwe .aqwe-raw-recipe { display: none; }\n/* Shop pages: the tab box hugs its table instead of spanning the whole\n   content column - on wide screens the empty right half read as a giant\n   hollow frame (wiki.js sets the class off the Shops breadcrumb) */\nhtml.aqwe.aqwe-shops .yui-navset .yui-content { width: fit-content; min-width: 320px; max-width: 100%; }\n\n/* ---------------- Hover preview ---------------- */\n\nhtml.aqwe .aqwe-hover { justify-content: center;\n    position: fixed;\n    z-index: 99999;\n    max-width: 640px;   /* wide art needs 620 + frame */\n    border-radius: 12px;\n    border: 1px solid var(--aqwe-border);\n    background: var(--aqwe-raised);\n    box-shadow: var(--aqwe-shadow);\n    overflow: hidden;\n    pointer-events: none;\n    display: flex;\n    flex-wrap: wrap;\n}\nhtml.aqwe .aqwe-hover img { display: block; width: auto; height: auto; margin: 0 auto; }\n/* Category-true proportions: armor > cape > weapon > helm, squares never shrink */\nhtml.aqwe .aqwe-hover.ctg-weapon img { max-width: 620px; max-height: 360px; }\nhtml.aqwe .aqwe-hover.ctg-helm img { max-width: 320px; max-height: 320px; }\nhtml.aqwe .aqwe-hover.ctg-cape img { max-width: 400px; max-height: 410px; }\nhtml.aqwe .aqwe-hover.ctg-armor img { max-width: 340px; max-height: 430px; }\nhtml.aqwe .aqwe-hover.ctg-other img { max-width: 380px; max-height: 360px; }\n/* pairs sit side by side, never stacked: the container must fit 2 x 285px */\nhtml.aqwe .aqwe-hover.pair { max-width: 620px; }\nhtml.aqwe .aqwe-hover.pair img { max-width: 285px !important; max-height: 400px !important; }\nhtml.aqwe .aqwe-hover-name { font-weight: 700; color: var(--aqwe-accent); font-size: 13px; margin-bottom: 3px; }\nhtml.aqwe .aqwe-hover-name.aqwe-name-inv { color: var(--aqwe-owned); }\nhtml.aqwe .aqwe-hover-name.aqwe-name-bank { color: var(--aqwe-bank); }\nhtml.aqwe .aqwe-f { display: inline-block; min-width: 62px; font-weight: 700; font-size: 10.5px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--aqwe-gold); margin-right: 6px; }\nhtml.aqwe .aqwe-hover-desc { margin-top: 4px; font-style: italic; color: var(--aqwe-text-2); border-left: 2px solid var(--aqwe-gold); padding-left: 8px; }\nhtml.aqwe .aqwe-hover-cap {\n    flex-basis: 100%;\n    padding: 8px 13px;\n    font: 500 12px/1.55 \"Segoe UI\", system-ui, sans-serif;\n    color: var(--aqwe-text);\n    border-top: 1px solid var(--aqwe-border);\n    background: var(--aqwe-surface);\n}\n\n/* ---------------- Material sources (the quest chain, on demand) ---------------- */\nhtml.aqwe .aqwe-sub { font-weight: 500; font-size: 11.5px; color: var(--aqwe-muted); letter-spacing: 0.01em; }\nhtml.aqwe .aqwe-rate {\n    margin-left: 8px;\n    font-size: 10.5px;\n    font-weight: 700;\n    line-height: 14px;   /* own box, same reason as the kind chips */\n    padding: 1px 8px;\n    border-radius: 999px;\n    color: var(--aqwe-accent);\n    background: color-mix(in srgb, var(--aqwe-accent) 10%, transparent);\n    border: 1px solid color-mix(in srgb, var(--aqwe-accent) 35%, transparent);\n    white-space: nowrap;\n}\n/* The obtain block: a quiet rail branches out of the row's status icon,\n   one line per way, the kind labels colored by their family. Quantities\n   and \"+N more\" ride as plain muted text so the LINKS carry the weight. */\nhtml.aqwe .aqwe-src {\n    margin: -2px 14px 8px 22px;\n    padding: 2px 0 2px 10px;\n    border-left: 2px solid var(--aqwe-border);\n    font-size: 12px;\n    line-height: 16px;   /* the pinned rhythm: one look on every page */\n    color: var(--aqwe-muted);\n}\n/* hanging indent: a wrapped merge line continues under its own CONTENT\n   column (label width 58 + 6 gap), never under the label - long recipes\n   wrap gracefully with nothing hidden */\nhtml.aqwe .aqwe-src > div { margin: 3px 0; padding-left: 64px; text-indent: -64px; }\nhtml.aqwe .aqwe-src > div > * { text-indent: 0; }\nhtml.aqwe .aqwe-src a { color: var(--aqwe-text-2); }\n/* linkless CONTENT (a gold cost, a price value, the note's words) wears\n   the links' ink - only quantities and \"+N more\" stay muted meta */\nhtml.aqwe .aqwe-src-plain { color: var(--aqwe-text-2); }\nhtml.aqwe .aqwe-src-kind {\n    display: inline-block;\n    min-width: 58px;\n    font-weight: 700;\n    font-size: 10px;\n    letter-spacing: 0.06em;\n    text-transform: uppercase;\n    color: var(--aqwe-gold);\n    margin-right: 6px;\n}\nhtml.aqwe .aqwe-src-kind.k-drop { color: var(--aqwe-accent); }\nhtml.aqwe .aqwe-src-kind.k-quest { color: var(--aqwe-quest); }\nhtml.aqwe .aqwe-src-kind.k-merge { color: var(--aqwe-merge); }\nhtml.aqwe .aqwe-src-kind.k-gift { color: var(--aqwe-gift); }\nhtml.aqwe .aqwe-src-kind.k-location { color: var(--aqwe-muted); }\nhtml.aqwe .aqwe-src-kind.k-note { color: var(--aqwe-muted); }   /* the wiki's own words, quietly */\n/* \"+N more\" opens the rest in a card cut from the hover preview's cloth */\nhtml.aqwe .aqwe-more-wrap { position: relative; display: inline-block; }\nhtml.aqwe .aqwe-more { color: var(--aqwe-muted) !important; font-weight: 600; text-decoration: none; }\nhtml.aqwe .aqwe-more:hover { color: var(--aqwe-accent) !important; }\n/* fixed positioning (set by JS at the button) so no panel overflow can\n   ever clip it; the scrollbar wears the popup's own thin themed style */\nhtml.aqwe .aqwe-pop {\n    display: none;\n    position: fixed;\n    z-index: 99998;\n    min-width: 180px;\n    max-width: 300px;\n    max-height: 240px;\n    overflow-y: auto;\n    padding: 8px 12px;\n    border-radius: 10px;\n    border: 1px solid var(--aqwe-border);\n    background: var(--aqwe-raised);\n    box-shadow: var(--aqwe-shadow);\n    scrollbar-width: thin;\n    scrollbar-color: color-mix(in srgb, var(--aqwe-text-2) 45%, transparent) transparent;\n}\nhtml.aqwe .aqwe-pop::-webkit-scrollbar { width: 8px; }\nhtml.aqwe .aqwe-pop::-webkit-scrollbar-track { background: transparent; }\nhtml.aqwe .aqwe-pop::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--aqwe-text-2) 45%, transparent); border-radius: 999px; border: 2px solid transparent; background-clip: padding-box; }\nhtml.aqwe .aqwe-pop.open { display: block; }\nhtml.aqwe .aqwe-pop > span { display: block; padding: 2px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\nhtml.aqwe .aqwe-pop-note { color: var(--aqwe-muted); font-size: 11px; }\n\n/* ---------------- Recipe rows v4: status, kind tags, real quantities ---------------- */\nhtml.aqwe .aqwe-st {\n    width: 18px; height: 18px;\n    flex: none;\n    display: inline-grid;\n    place-items: center;\n    border-radius: 50%;\n    margin-right: 2px;\n}\nhtml.aqwe .aqwe-st svg { width: 10px; height: 10px; }\nhtml.aqwe .aqwe-st.ok { background: var(--aqwe-owned-soft); color: var(--aqwe-owned); }\nhtml.aqwe .aqwe-st.bank { background: var(--aqwe-bank-soft); color: var(--aqwe-bank); }\nhtml.aqwe .aqwe-st.no { background: color-mix(in srgb, var(--aqwe-muted) 14%, transparent); color: var(--aqwe-muted); }\n/* Gold and temp rows: an icon instead of a verdict - neither a gold\n   balance nor a temp inventory is readable, so the row states the cost\n   and stays out of the meter. Their quantities stay muted like every\n   other number (gold ink on the amount read as \"banked\"). Temp icons\n   wear the quest purple: these materials only exist inside the quest,\n   the same family that marks Daily and Weekly gates. */\nhtml.aqwe .aqwe-st.gold { background: color-mix(in srgb, var(--aqwe-gold) 13%, transparent); color: var(--aqwe-gold); }\nhtml.aqwe .aqwe-st.temp { background: color-mix(in srgb, var(--aqwe-quest) 12%, transparent); color: var(--aqwe-quest); }\n/* N/A: an empty ring - the quest asks for nothing */\nhtml.aqwe .aqwe-st.na { background: color-mix(in srgb, var(--aqwe-muted) 14%, transparent); color: var(--aqwe-muted); }\n/* the only all-caps title we render: caps ink sits a pixel low in the\n   Segoe box while mixed-case reads centered - optical lift */\nhtml.aqwe .aqwe-na-name { position: relative; top: -1px; }\n/* the quiet property suffix on a title: \" · Temporary Item · Stacks up to 13\" */\nhtml.aqwe .aqwe-mat-sub { color: var(--aqwe-muted); }\nhtml.aqwe .aqwe-recipe-row { justify-content: flex-start; }\nhtml.aqwe .aqwe-recipe-row .aqwe-qty { margin-left: auto; }\n/* the chip rail: one flex line so every chip's center IS the row's center */\nhtml.aqwe .aqwe-kinds { display: inline-flex; align-items: center; gap: 8px; margin-left: 8px; }\nhtml.aqwe .aqwe-kinds:empty { margin-left: 0; }\nhtml.aqwe .aqwe-kinds .aqwe-kind, html.aqwe .aqwe-kinds .aqwe-rate { margin-left: 0; }\nhtml.aqwe .aqwe-kind {\n    font-size: 9.5px;\n    font-weight: 700;\n    letter-spacing: 0.05em;\n    text-transform: uppercase;\n    line-height: 13px;   /* own box: a chip must never outgrow the row's 19px line */\n    padding: 1px 7px;\n    border-radius: 5px;\n    margin-left: 8px;\n    white-space: nowrap;\n    color: var(--aqwe-gold);\n    background: color-mix(in srgb, var(--aqwe-gold) 11%, transparent);\n    border: 1px solid color-mix(in srgb, var(--aqwe-gold) 38%, transparent);\n}\nhtml.aqwe .aqwe-kind.quest { color: var(--aqwe-quest); background: color-mix(in srgb, var(--aqwe-quest) 10%, transparent); border-color: color-mix(in srgb, var(--aqwe-quest) 35%, transparent); }\nhtml.aqwe .aqwe-kind.drop { color: var(--aqwe-accent); background: color-mix(in srgb, var(--aqwe-accent) 9%, transparent); border-color: color-mix(in srgb, var(--aqwe-accent) 32%, transparent); }\nhtml.aqwe .aqwe-kind.merge { color: var(--aqwe-text-2); background: color-mix(in srgb, var(--aqwe-text-2) 9%, transparent); border-color: color-mix(in srgb, var(--aqwe-text-2) 30%, transparent); }\nhtml.aqwe .aqwe-kind.gift { color: var(--aqwe-owned); background: var(--aqwe-owned-soft); border-color: color-mix(in srgb, var(--aqwe-owned) 32%, transparent); }\nhtml.aqwe .aqwe-recipe-row .aqwe-glyph { margin-left: 6px; }\n";
const HOVER_CSS = "/* AQW Wiki Enhanced - hover preview styles (CharPage etc.). Theme-aware. */\n:root {\n    --hv-raised: #FFFFFF; --hv-surface: #FBFBFA; --hv-text: #26251F; --hv-text2: #55534A;\n    --hv-border: rgba(38, 37, 31, 0.2); --hv-accent: #9E1D24; --hv-gold: #A97E2F;\n    --hv-owned: #1F7A31; --hv-bank: #9A6F1D;\n    --hv-shadow: 0 4px 12px rgba(38, 37, 31, 0.12), 0 16px 40px rgba(38, 37, 31, 0.18);\n}\n[data-aqwe-theme=\"evil\"] {\n    --hv-raised: #2A2B31; --hv-surface: #232429; --hv-text: #E9E5DC; --hv-text2: #B5AFA2;\n    --hv-border: rgba(233, 229, 220, 0.2); --hv-accent: #E06A5E; --hv-gold: #D4A853;\n    --hv-owned: #5FBF6E; --hv-bank: #D4A853;\n    --hv-shadow: 0 4px 12px rgba(0, 0, 0, 0.4), 0 16px 40px rgba(0, 0, 0, 0.5);\n}\n.aqwe-hover {\n    position: fixed; z-index: 99999; max-width: 640px;   /* wide art needs 620 + frame */\n    border-radius: 12px; border: 1px solid var(--hv-border);\n    background: var(--hv-raised); box-shadow: var(--hv-shadow);\n    overflow: hidden; pointer-events: none; display: flex; flex-wrap: wrap; justify-content: center;\n}\n.aqwe-hover img { display: block; width: auto; height: auto; margin: 0 auto; }\n/* Size caps mirror wiki.css exactly - the wiki look is the approved reference */\n.aqwe-hover.ctg-weapon img { max-width: 620px; max-height: 360px; }\n.aqwe-hover.ctg-helm img { max-width: 320px; max-height: 320px; }\n.aqwe-hover.ctg-cape img { max-width: 400px; max-height: 410px; }\n.aqwe-hover.ctg-armor img { max-width: 340px; max-height: 430px; }\n.aqwe-hover.ctg-other img { max-width: 380px; max-height: 360px; }\n/* pairs sit side by side, never stacked: the container must fit 2 x 285px */\n.aqwe-hover.pair { max-width: 620px; }\n.aqwe-hover.pair img { max-width: 285px !important; max-height: 400px !important; }\n.aqwe-hover-cap { flex-basis: 100%; padding: 8px 13px; font: 500 12px/1.55 \"Segoe UI\", system-ui, sans-serif; color: var(--hv-text); border-top: 1px solid var(--hv-border); background: var(--hv-surface); }\n.aqwe-hover-name { font-weight: 700; color: var(--hv-accent); font-size: 13px; margin-bottom: 3px; }\n.aqwe-hover-name.aqwe-name-inv { color: var(--hv-owned); }\n.aqwe-hover-name.aqwe-name-bank { color: var(--hv-bank); }\n.aqwe-f { display: inline-block; min-width: 62px; font-weight: 700; font-size: 10.5px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--hv-gold); margin-right: 6px; }\n.aqwe-hover-desc { margin-top: 4px; font-style: italic; color: var(--hv-text2); border-left: 2px solid var(--hv-gold); padding-left: 8px; }\n";
const PAGES = {"popup":{"attrs":[["lang","en"],["data-theme","evil"]],"head":"\n<meta charset=\"UTF-8\">\n<title>AQW Wiki Enhanced</title>\n<style>\n* { margin: 0; padding: 0; box-sizing: border-box; }\n@font-face { font-family: \"Inter\"; src: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/fonts/inter.woff2\") format(\"woff2\"); font-weight: 100 900; }\n@font-face { font-family: \"Roboto Condensed\"; src: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/fonts/roboto-condensed.woff2\") format(\"woff2\"); font-weight: 100 900; }\n@font-face { font-family: \"Cinzel\"; src: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/fonts/cinzel.woff2\") format(\"woff2\"); font-weight: 700; }\n:root, [data-theme=\"good\"] {\n    --surface-page: #EDEDEA; --surface: #FBFBFA; --raised: #FFFFFF; --sunken: #E3E3DF;\n    --text: #26251F; --text-2: #55534A; --muted: #85817A;\n    --accent: #9E1D24; --accent-soft: rgba(158,29,36,0.08);\n    --gold: #A97E2F; --gold-bright: #C9A254; --gold-soft: rgba(169,126,47,0.12);\n    --owned: #1F7A31; --owned-soft: rgba(31,122,49,0.10);\n    --border: rgba(38,37,31,0.13); --border-strong: rgba(38,37,31,0.25);\n    --shadow-s: 0 1px 2px rgba(38,37,31,0.05), 0 1px 6px rgba(38,37,31,0.05);\n    --hero-img: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/artix-good.png\");\n    --hero-pos: 104px -31px; --hero-size: auto 300px; --hero-tint: #E9E2CE; --hero-fade: 42%;\n    --boost-xp: #272D2E; --boost-class: #660000; --boost-rep: #006600; --boost-gold: #8F6D14;\n    --boost-all: #5E2E91; --boost-uni: #4C4C55; --boost-dage: #1F3E8F; --boost-dungeon: #97921F; --boost-void: #7E2352; --boost-event: #C06B2B;\n}\n[data-theme=\"evil\"] {\n    --surface-page: #1B1C21; --surface: #232429; --raised: #2A2B31; --sunken: #17181C;\n    --text: #E9E5DC; --text-2: #B5AFA2; --muted: #837D71;\n    --accent: #D8433B; --accent-soft: rgba(216,67,59,0.12);\n    --gold: #D4A853; --gold-bright: #E8C57A; --gold-soft: rgba(212,168,83,0.12);\n    --owned: #5FBF6E; --owned-soft: rgba(95,191,110,0.12);\n    --border: rgba(233,229,220,0.10); --border-strong: rgba(233,229,220,0.20);\n    --shadow-s: 0 1px 2px rgba(0,0,0,0.30), 0 1px 6px rgba(0,0,0,0.25);\n    --hero-img: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/artix-evil.png\");\n    --hero-pos: 132px -30px; --hero-size: auto 240px; --hero-tint: #26201E; --hero-fade: 30%;\n    --boost-xp: #8FB8BD; --boost-class: #E06A5E; --boost-rep: #58C978; --boost-gold: #D1AB3C;\n    --boost-all: #B78FE0; --boost-uni: #A7ABB8; --boost-dage: #86A6EC; --boost-dungeon: #E0D468; --boost-void: #D26C9B; --boost-event: #E8945A;\n}\nhtml { width: 380px; overflow: hidden; scrollbar-width: none; }\nhtml::-webkit-scrollbar, body::-webkit-scrollbar { display: none; width: 0; }\nbody {\n    width: 380px;\n    font: 13px/1.5 \"Inter\", \"Segoe UI\", system-ui, sans-serif;\n    background: var(--surface);\n    color: var(--text);\n}\n.hero {\n    position: relative;\n    min-height: 92px;\n    padding: 12px 20px 4px;\n    overflow: hidden;\n    background: var(--hero-img) var(--hero-pos) / var(--hero-size) no-repeat,\n                linear-gradient(105deg, var(--surface) var(--hero-fade), var(--hero-tint) 100%);\n}\n.hero::after { content: \"\"; position: absolute; inset: 0; background: linear-gradient(90deg, var(--surface) 34%, transparent 62%); pointer-events: none; }\n.hero > * { position: relative; z-index: 1; }\n.hero-row { display: flex; align-items: center; gap: 12px; }\n/* the lockup's box spans the emblem's full 46px and centers its own two\n   lines inside, then rides 2px low: Cinzel carries its visual weight above\n   the baseline, so true center reads high next to the emblem art */\n.hero-row > div:last-child { height: 46px; display: flex; flex-direction: column; justify-content: center; padding-top: 4px; }\n.emblem { width: 46px; height: 46px; flex: none; border-radius: 12px; border: 1px solid var(--gold); background: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/icon.png\") center / cover; box-shadow: var(--shadow-s); }\n.wordmark { font-family: \"Cinzel\", \"Palatino Linotype\", serif; font-weight: 700; font-size: 15.5px; letter-spacing: 0.01em; line-height: 1.15; white-space: nowrap; }\n.byline { margin-top: 2px; font-size: 11px; font-weight: 500; color: var(--muted); display: flex; gap: 7px; align-items: center; }\n.byline .enh { color: var(--accent); font-weight: 700; font-size: 10px; letter-spacing: 0.14em; }\n/* 12 above (to the emblem row) = 4 + 8 below (to the search bar): still\n   exactly midway, two pixels tighter each side - and the taller buttons\n   below fill the band, so the hero reads composed instead of airy */\n.theme-switch { position: relative; display: inline-flex; margin-top: 12px; padding: 2px; background: color-mix(in srgb, var(--sunken) 80%, transparent); border: 1px solid var(--border); border-radius: 999px; backdrop-filter: blur(4px); touch-action: none; }\n.theme-switch .seg-ind { position: absolute; top: 2px; bottom: 2px; border-radius: 999px; background: var(--raised); box-shadow: var(--shadow-s); transition: left 180ms cubic-bezier(0.34, 1.3, 0.64, 1), width 180ms cubic-bezier(0.34, 1.3, 0.64, 1); }\n.theme-switch.dragging .seg-ind { transition: none; }\n.theme-switch button { position: relative; z-index: 1; }\n/* fixed width, sized for the DENSER label: Good's ink (sun + four letters)\n   needs 12px of air inside its pill, and Evil inherits the same box */\n.theme-switch button { appearance: none; border: 0; width: 72px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 6px 0; font: 600 11.5px \"Inter\", \"Segoe UI\", system-ui, sans-serif; color: var(--muted); background: transparent; border-radius: 999px; cursor: pointer; }\n.theme-switch button svg { width: 12px; height: 12px; flex: none; }\n.theme-switch button.active { color: var(--text); }\n[data-theme=\"good\"] .theme-switch button.active { color: var(--accent); }\n[data-theme=\"evil\"] .theme-switch button.active { color: var(--gold-bright); }\n\n.section { padding: 10px 20px; }\n.section + .section { border-top: 1px solid var(--border); }\n/* the first section snugs to the hero: its 8px gap to the search bar\n   matches the bar-to-chips 8px below it */\nsection.section:first-of-type { padding-top: 8px; }\n/* the goals block sits 3px higher in its section (head margin 2): the gap\n   under the third goal's text now mirrors the gap over the first one */\n.section.goals { padding-bottom: 9px; }\n/* min-height = the View All link's line box (11.5px x 1.5), so the row keeps\n   the same height when the link empties - the popup never moves a hair */\n.section-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 2px; min-height: 17.25px; }\n.section-label { font-size: 11px; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: var(--muted); }\n.section-link { font-size: 11.5px; font-weight: 600; color: var(--accent); text-decoration: none; }\n.section-link:hover { text-decoration: underline; text-underline-offset: 3px; }\n\n.search-box { position: relative; }\n.suggest { position: absolute; top: 42px; left: 0; right: 0; z-index: 50; box-shadow: var(--shadow-s); }\n.search-box input {\n    width: 100%; height: 38px;\n    /* right padding clears the Enter button plus the same 8px breath the\n       button keeps from the input's edge - typed text never hides under it */\n    padding: 0 68px 0 37px;\n    border-radius: 10px;\n    border: 1px solid var(--border);\n    background: var(--sunken);\n    color: var(--text);\n    font: 13.5px \"Inter\", \"Segoe UI\", system-ui, sans-serif;\n    outline: 0;\n}\n/* the ghost text recedes: the ink color at 45% reads as a light neutral\n   gray in both themes - quieter than --muted's warm gold-gray, which sat\n   too close to the input's own voice */\n.search-box input::placeholder { color: color-mix(in srgb, var(--text) 45%, transparent); }\n.search-box input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }\n/* 16px glyph on the input's 38px height = an integer 11px inset both sides */\n.search-box .search-ico { position: absolute; left: 12px; top: 11px; width: 16px; height: 16px; color: var(--muted); pointer-events: none; }\n#search-go { position: absolute; right: 8px; top: 8px; appearance: none; font: 600 10px \"Inter\", \"Segoe UI\", system-ui, sans-serif; color: var(--muted); padding: 3px 8px; border: 1px solid var(--border-strong); border-bottom-width: 2px; border-radius: 6px; background: var(--raised); cursor: pointer; }\n#search-go:hover { color: var(--accent); }\n.browse-chip.on { color: #fff !important; background: var(--gold); border-color: var(--gold); }\n.suggest .tag-chip { color: var(--gold); font-weight: 700; font-size: 11px; }\n/* exactly six rows tall (6 x 32.75px row + 2px borders); the scrollbar\n   carries the whole tag vocabulary */\n.suggest { border: 1px solid var(--border-strong); border-radius: 10px; background: var(--raised); overflow-y: auto; overflow-x: hidden; max-height: 198.5px; display: none; scrollbar-width: thin; scrollbar-color: var(--border-strong) transparent; }\n.suggest::-webkit-scrollbar { width: 8px; }\n.suggest::-webkit-scrollbar-track { background: transparent; }\n.suggest::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 999px; border: 2px solid transparent; background-clip: padding-box; }\n.suggest::-webkit-scrollbar-thumb:hover { background: var(--muted); border: 2px solid transparent; background-clip: padding-box; }\n.suggest.open { display: block; }\n.suggest a { display: flex; justify-content: space-between; gap: 8px; padding: 7px 12px; color: var(--text); text-decoration: none; font-size: 12.5px; }\n.suggest a:hover { background: var(--accent-soft); }\n.suggest .own { color: var(--owned); font-weight: 700; font-size: 11px; }\n.browse-row { display: flex; gap: 8px; margin-top: 8px; }\n/* hover is color and depth only - a transform lift flips compositor layers\n   and visibly re-rasterizes the hero's text (the ENHANCED glow bug) */\n.browse-chip { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 6px 8px; white-space: nowrap; border-radius: 10px; border: 1px solid var(--border); background: var(--raised); color: var(--text-2); font-size: 11.5px; font-weight: 600; text-decoration: none; transition: color 130ms ease, border-color 130ms ease, box-shadow 130ms ease, background 130ms ease; }\n.browse-chip:hover { color: var(--accent); border-color: var(--border-strong); box-shadow: var(--shadow-s); }\n.browse-chip.gold { color: var(--gold); border-color: color-mix(in srgb, var(--gold) 40%, transparent); background: var(--gold-soft); }\n/* the negative top / positive bottom pair lifts each glyph 1px above true\n   flex center - dead center reads LOW next to 11.5px lowercase-heavy labels */\n.browse-chip svg { width: 12px; height: 12px; flex: none; margin-top: -1px; margin-bottom: 1px; }\n/* the shield's ink stops 3px short of its viewBox edges (the tag and book\n   fill theirs) - two extra pixels each way make the trio read one height */\n#armory svg { width: 14px; height: 14px; margin: -2px -1px 0; }\n\n/* exactly three INTEGER 31px rows (1px border + 5px pads + a fixed 20px\n   name line) - every box identical, and the bar's 12px offsets rasterize\n   on whole pixels instead of alternating half-pixel lines */\n/* flow-root: the empty card's margins stay INSIDE this box instead of\n   collapsing through it - its 10px gaps hold in both directions */\n#goals { min-height: 93px; display: flow-root; }\n.goal { display: flex; align-items: center; gap: 10px; padding: 5px 0; border-top: 1px solid transparent; }\n.goal-bar { width: 86px; height: 6px; flex: none; background: var(--sunken); border: 1px solid var(--border); border-radius: 999px; overflow: hidden; }\n.goal-bar > span { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--accent), var(--gold)); transition: width 400ms ease; }\n/* the 2px top margin rides the number 1px below flex center - its ink then\n   sits 10 over / 10 under within the row, level with the name's optical line */\n.goal-pct { width: 36px; flex: none; margin-top: 2px; text-align: right; font-size: 11.5px; font-weight: 700; color: var(--text-2); font-variant-numeric: tabular-nums; }\n.goal + .goal { border-top-color: color-mix(in srgb, var(--border) 55%, transparent); }\n.goal a { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text); font-weight: 600; text-decoration: none; font-size: 13px; line-height: 20px; }\n.goal a:hover { color: var(--accent); }\n.goal button { appearance: none; border: 0; background: none; width: 16px; flex: none; display: grid; place-items: center; padding: 0; color: var(--muted); cursor: pointer; font-size: 13px; line-height: 1; }\n.goal button:hover { color: var(--accent); }\n/* 8 + 85 fills the block's 93px exactly (popup never moves between the\n   states); the card runs one pixel deeper toward the separator so the\n   section reads furnished, not vacant */\n.goal-empty {\n    height: 85px;\n    margin: 7px 0 1px;\n    display: flex;\n    align-items: center;\n    gap: 12px;\n    padding: 10px 14px;\n    border: 1px dashed var(--border-strong);\n    border-radius: 10px;\n    color: var(--muted);\n    font-size: 11.5px;\n    line-height: 1.5;\n}\n.goal-empty .ge-star {\n    width: 34px; height: 34px;\n    flex: none;\n    display: grid;\n    place-items: center;\n    border-radius: 10px;\n    background: var(--gold-soft);\n    color: var(--gold-bright);\n    font-size: 17px;\n}\n/* lead line steps up half a size, echoing the inv-card's title/meta rhythm */\n.goal-empty strong { color: var(--text-2); font-size: 12.5px; }\n\n.inv-card { display: flex; align-items: center; gap: 12px; padding: 8px 14px; background: var(--sunken); border: 1px solid var(--border); border-radius: 10px; }\n/* 10px dot: its center sits at x=19, the same vertical line the boost\n   bolt's center holds below (14px pad - 4px pull + 9px radius). The outer\n   halo makes it read as a LIGHT, not a dot - pure box-shadow, so the\n   geometry and every alignment stay untouched. */\n.inv-dot { width: 10px; height: 10px; flex: none; border-radius: 50%; background: var(--owned); box-shadow: 0 0 0 3px var(--owned-soft), 0 0 7px 1px color-mix(in srgb, var(--owned) 60%, transparent); }\n.inv-dot.err { background: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft), 0 0 7px 1px color-mix(in srgb, var(--accent) 60%, transparent); }\n/* amber: the shown data is real but the last refresh failed - stale, not broken */\n.inv-dot.stale { background: var(--gold); box-shadow: 0 0 0 3px var(--gold-soft), 0 0 7px 1px color-mix(in srgb, var(--gold) 60%, transparent); }\n.inv-copy { flex: 1; min-width: 0; }\n.inv-title { font-size: 13.5px; font-weight: 600; }\n.inv-meta { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.inv-meta strong { color: var(--text-2); }\n.icon-btn { appearance: none; width: 32px; height: 32px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text-2); cursor: pointer; font-size: 14px; transition: color 130ms ease, border-color 130ms ease, box-shadow 130ms ease; }\n.icon-btn:hover { color: var(--accent); border-color: var(--border-strong); box-shadow: var(--shadow-s); }\n.icon-btn { display: grid; place-items: center; }\n.icon-btn .ic { display: grid; place-items: center; width: 16px; height: 16px; }\n.icon-btn .ic svg { width: 16px; height: 16px; }\n.icon-btn.spin .ic { animation: aqwe-spin 0.9s linear infinite; }\n@keyframes aqwe-spin { to { transform: rotate(360deg); } }\n\n.boost-row { display: none; gap: 8px; margin-top: 8px; }\n.boost-row.show { display: flex; }\n.boost-card {\n    flex: 1;\n    min-width: 0;\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    height: 50px;\n    padding: 8px 14px;\n    border-radius: 10px;\n    border: 1px solid var(--border);\n    font-weight: 600;\n    font-size: 12.5px;\n    overflow: hidden;\n}\n.boost-card .b-ico { width: 18px; height: 18px; flex: none; display: grid; place-items: center; border-radius: 50%; margin-left: -4px; }\n.boost-card .b-ico svg { width: 10px; height: 10px; }\n.boost-card .b-copy { flex: 1; min-width: 0; line-height: 1.3; }\n.boost-card .b-name { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.boost-card .sub { display: block; font-size: 10.5px; font-weight: 500; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.boost-card .b-ends { font-size: 11px; font-weight: 600; white-space: nowrap; }\n\n.pref-row { display: flex; align-items: center; gap: 12px; }\n.pref-copy { flex: 1; }\n.pref-name { font-size: 13px; font-weight: 600; }\n.pref-desc { font-size: 11.5px; color: var(--muted); }\n.seg { position: relative; display: inline-flex; padding: 2px; background: var(--sunken); border: 1px solid var(--border); border-radius: 10px; touch-action: none; }\n.seg-ind { position: absolute; top: 2px; bottom: 2px; border-radius: 8px; background: var(--raised); box-shadow: var(--shadow-s); transition: left 180ms cubic-bezier(0.34, 1.3, 0.64, 1), width 180ms cubic-bezier(0.34, 1.3, 0.64, 1); }\n.seg.dragging .seg-ind { transition: none; }\n.seg button { position: relative; z-index: 1; appearance: none; border: 0; padding: 4px 10px; font: 600 11px \"Inter\", \"Segoe UI\", system-ui, sans-serif; color: var(--muted); background: transparent; border-radius: 6px; cursor: pointer; }\n.seg button.active { color: var(--accent); }\n.builtin-note { margin-top: 6px; font-size: 11px; color: var(--muted); }\n.builtin-note strong { color: var(--text-2); }\n.builtin-note a { color: var(--accent); font-weight: 700; text-decoration: none; cursor: pointer; }\n.builtin-note a:hover { text-decoration: underline; text-underline-offset: 2px; }\n\n.foot { display: flex; align-items: center; justify-content: space-between; padding: 5px 20px; border-top: 1px solid var(--border); background: var(--sunken); font-size: 11.5px; color: var(--muted); }\n.foot-links { display: inline-flex; align-items: center; gap: 6px; }\n.foot a { display: inline-flex; align-items: center; gap: 6px; color: var(--text-2); font-weight: 600; text-decoration: none; }\n.foot a:hover { color: var(--accent); }\n.foot a svg { width: 12px; height: 12px; flex: none; }\n.foot strong { color: var(--text-2); }\n/* the signature opens the forger's own CharPage */\n.foot #charpage { display: inline; text-decoration: none; }\n.foot #charpage:hover strong { color: var(--accent); }\n/* the terminal e of Chaos Eye lands exactly on the cards' right edge */\n.foot span:last-child { padding-right: 1px; }\n</style>\n","body":"\n    <header class=\"hero\">\n        <div class=\"hero-row\">\n            <div class=\"emblem\"></div>\n            <div>\n                <div class=\"wordmark\">AQW Wiki</div>\n                <div class=\"byline\"><span class=\"enh\">ENHANCED</span> <span id=\"version\"></span></div>\n            </div>\n        </div>\n        <div class=\"theme-switch\" id=\"theme-switch\" role=\"radiogroup\"><span class=\"seg-ind\" id=\"theme-ind\"></span>\n            <button type=\"button\" data-theme-btn=\"good\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4.5\"/><path d=\"M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8\"/></svg>Good</button>\n            <button type=\"button\" data-theme-btn=\"evil\"><svg viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M12 2C7 2 3.5 5.6 3.5 10.2c0 2.6 1.2 4.6 3 5.9v2.4c0 .8.7 1.5 1.5 1.5h1v-2h2v2h2v-2h2v2h1c.8 0 1.5-.7 1.5-1.5v-2.4c1.8-1.3 3-3.3 3-5.9C20.5 5.6 17 2 12 2zM8.8 12.5c-1 0-1.8-.8-1.8-1.8S7.8 9 8.8 9s1.8.8 1.8 1.8-.8 1.7-1.8 1.7zm6.4 0c-1 0-1.8-.8-1.8-1.8S14.2 9 15.2 9s1.8.8 1.8 1.8-.8 1.7-1.8 1.7z\"/></svg>Evil</button>\n        </div>\n    </header>\n\n    <section class=\"section\">\n        <div class=\"search-box\">\n            <svg class=\"search-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"M21 21l-4.3-4.3\"/></svg>\n            <input id=\"search\" type=\"text\" placeholder=\"Search items, monsters, locations\" autocomplete=\"off\"><button id=\"search-go\" type=\"button\" title=\"Search (Enter)\">Enter ↵</button>\n            <div class=\"suggest\" id=\"suggest\"></div>\n        </div>\n        <div class=\"browse-row\">\n            <a class=\"browse-chip\" href=\"#\" id=\"tag-toggle\" title=\"Toggle tag search in the bar above\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20.6 13.4L12 22 2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"/></svg>Search by Tag</a>\n            <a class=\"browse-chip\" href=\"#\" id=\"armory\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l7 3v5c0 4.4-3 8.4-7 10-4-1.6-7-5.6-7-10V6z\"/><path d=\"M12 8v5M9.5 10.5h5\"/></svg>The Armory</a>\n            <a class=\"browse-chip\" href=\"http://aqwwiki.wikidot.com/\" target=\"_blank\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 19.5A2.5 2.5 0 0 1 6.5 17H20\"/><path d=\"M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z\"/></svg>Wiki Home</a>\n        </div>\n    </section>\n\n    <section class=\"section goals\">\n        <div class=\"section-head\">\n            <span class=\"section-label\">Farm Goals</span>\n            <a class=\"section-link\" id=\"goal-count\" href=\"#\"></a>\n        </div>\n        <div id=\"goals\"></div>\n    </section>\n\n    <section class=\"section\">\n        <div class=\"inv-card\">\n            <span class=\"inv-dot\" id=\"inv-dot\"></span>\n            <div class=\"inv-copy\">\n                <div class=\"inv-title\" id=\"inv-title\">Not Synced Yet</div>\n                <div class=\"inv-meta\" id=\"inv-meta\">Waiting for your Manage Account login</div>\n            </div>\n            <button class=\"icon-btn\" id=\"sync-btn\" title=\"Sync Now\"><span class=\"ic\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 12a9 9 0 1 1-2.64-6.36\"/><path d=\"M21 3v6h-6\"/></svg></span></button>\n        </div>\n        <div class=\"boost-row\" id=\"boost\"></div>\n    </section>\n\n    <section class=\"section\">\n        <div class=\"pref-row\">\n            <div class=\"pref-copy\">\n                <div class=\"pref-name\">Hover Previews</div>\n                <div class=\"pref-desc\">Item art when you hover a link</div>\n            </div>\n            <div class=\"seg\" id=\"hover-seg\"><span class=\"seg-ind\" id=\"seg-ind\"></span>\n                <button type=\"button\" data-mode=\"clean\">Clean</button>\n                <button type=\"button\" data-mode=\"detailed\">Detailed</button>\n                <button type=\"button\" data-mode=\"off\">Off</button>\n            </div>\n        </div>\n        <p class=\"builtin-note\" id=\"note\"><strong>Everything else just works.</strong> Ownership badges, recipes and automatic inventory sync are built in.</p>\n    </section>\n\n    <footer class=\"foot\">\n        <span class=\"foot-links\"><a id=\"github-link\" href=\"https://github.com/\" target=\"_blank\"><svg viewBox=\"0 0 24 24\" fill=\"currentColor\"><path d=\"M12 1.8a10.2 10.2 0 0 0-3.2 19.9c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.2-1.5-1.2-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.3-.3-4.7-1.1-4.7-5a4 4 0 0 1 1-2.8 3.7 3.7 0 0 1 .1-2.7s.9-.3 2.8 1a9.7 9.7 0 0 1 5.2 0c2-1.3 2.8-1 2.8-1 .6 1.4.2 2.4.1 2.7a4 4 0 0 1 1 2.8c0 3.9-2.4 4.7-4.7 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10.2 10.2 0 0 0 12 1.8z\"/></svg>GitHub</a> · <a href=\"#\" id=\"donate\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z\"/></svg>Donate</a></span>\n        <span>Forged by <a id=\"charpage\" href=\"https://account.aq.com/CharPage?id=Chaos+Eye\" target=\"_blank\"><strong>Chaos Eye</strong></a></span>\n    </footer>\n\n\n\n\n\n"},"goals":{"attrs":[["lang","en"],["data-theme","good"]],"head":"\n<meta charset=\"UTF-8\">\n<title>Farm Goals - AQW Wiki Enhanced</title>\n\n\n<style>\n* { margin: 0; padding: 0; box-sizing: border-box; }\n@font-face { font-family: \"Inter\"; src: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/fonts/inter.woff2\") format(\"woff2\"); font-weight: 100 900; }\n@font-face { font-family: \"Roboto Condensed\"; src: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/fonts/roboto-condensed.woff2\") format(\"woff2\"); font-weight: 100 900; }\n@font-face { font-family: \"Cinzel\"; src: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/fonts/cinzel.woff2\") format(\"woff2\"); font-weight: 700; }\n:root, [data-theme=\"good\"] {\n    --surface-page: #EDEDEA; --surface: #FBFBFA; --raised: #FFFFFF; --sunken: #E3E3DF;\n    --text: #26251F; --text-2: #55534A; --muted: #85817A;\n    --accent: #9E1D24; --accent-soft: rgba(158,29,36,0.08);\n    --gold: #A97E2F; --gold-bright: #C9A254; --gold-soft: rgba(169,126,47,0.12);\n    --owned: #1F7A31; --border: rgba(38,37,31,0.13); --border-strong: rgba(38,37,31,0.25);\n    --shadow-s: 0 1px 2px rgba(38,37,31,0.05), 0 1px 6px rgba(38,37,31,0.05);\n    --shadow-m: 0 2px 6px rgba(38,37,31,0.07), 0 8px 24px rgba(38,37,31,0.09);\n}\n[data-theme=\"evil\"] {\n    --surface-page: #1B1C21; --surface: #232429; --raised: #2A2B31; --sunken: #17181C;\n    --text: #E9E5DC; --text-2: #B5AFA2; --muted: #837D71;\n    --accent: #D8433B; --accent-soft: rgba(216,67,59,0.12);\n    --gold: #D4A853; --gold-bright: #E8C57A; --gold-soft: rgba(212,168,83,0.12);\n    --owned: #5FBF6E; --border: rgba(233,229,220,0.10); --border-strong: rgba(233,229,220,0.20);\n    --shadow-s: 0 1px 2px rgba(0,0,0,0.30), 0 1px 6px rgba(0,0,0,0.25);\n    --shadow-m: 0 2px 6px rgba(0,0,0,0.35), 0 8px 24px rgba(0,0,0,0.35);\n}\nbody {\n    background: var(--surface-page);\n    color: var(--text);\n    font: 14px/1.6 \"Inter\", \"Segoe UI\", system-ui, sans-serif;\n    padding: 40px 20px 80px;\n}\n.wrap { max-width: 640px; margin: 0 auto; }\n/* Wiki title face (the wiki renders titles in the browser's default serif);\n   Cinzel is reserved for the brand wordmark alone. */\nh1 { font-family: \"Times New Roman\", Times, serif; font-weight: 400; font-size: 28px; margin-bottom: 4px; }\n.sub { color: var(--muted); font-size: 13px; margin-bottom: 26px; }\n.sub strong { color: var(--text-2); }\n\n.card {\n    display: flex;\n    align-items: center;\n    gap: 14px;\n    padding: 14px 16px;\n    margin-bottom: 10px;\n    background: var(--surface);\n    border: 1px solid var(--border);\n    border-radius: 12px;\n    box-shadow: var(--shadow-s);\n    transition: transform 180ms cubic-bezier(0.34, 1.3, 0.64, 1), box-shadow 130ms ease, opacity 130ms ease;\n}\n.card.dragging { opacity: 0.55; box-shadow: var(--shadow-m); transform: scale(1.02); }\n.card.drop-above { transform: translateY(4px); }\n.handle {\n    cursor: grab;\n    color: var(--muted);\n    font-size: 16px;\n    letter-spacing: 2px;\n    user-select: none;\n    padding: 4px 2px;\n}\n.handle:active { cursor: grabbing; }\n.card .num {\n    width: 26px; height: 26px;\n    flex: none;\n    display: grid;\n    place-items: center;\n    border-radius: 8px;\n    background: var(--gold-soft);\n    color: var(--gold-bright);\n    font-weight: 700;\n    font-size: 12.5px;\n}\n.copy { flex: 1; min-width: 0; }\n.copy a { color: var(--text); font-weight: 600; font-size: 14.5px; text-decoration: none; }\n.copy a:hover { color: var(--accent); }\n.meter { display: flex; align-items: center; gap: 10px; margin-top: 6px; }\n.bar { flex: 1; max-width: 260px; height: 7px; background: var(--sunken); border: 1px solid var(--border); border-radius: 999px; overflow: hidden; }\n.bar span { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--accent), var(--gold)); transition: width 400ms ease; }\n.pct { font-size: 12px; font-weight: 700; color: var(--text-2); font-variant-numeric: tabular-nums; min-width: 36px; }\n.del {\n    appearance: none;\n    border: 1px solid var(--border);\n    background: var(--raised);\n    color: var(--muted);\n    width: 30px; height: 30px;\n    border-radius: 8px;\n    cursor: pointer;\n    font-size: 13px;\n}\n.del:hover { color: var(--accent); border-color: var(--border-strong); }\n.empty { color: var(--muted); padding: 40px 0; text-align: center; }\n</style>\n","body":"\n<div class=\"wrap\">\n    <h1>Farm Goals</h1>\n    <p class=\"sub\">Drag the <strong>⋮⋮</strong> handle to reorder. Progress is your best merge recipe, from your synced inventory.</p>\n    <div id=\"list\"></div>\n</div>\n\n\n\n\n"},"armory":{"attrs":[["lang","en"],["data-theme","good"]],"head":"\n<meta charset=\"UTF-8\">\n<title>The Armory - AQW Wiki Enhanced</title>\n\n\n<style>\n/* The Armory: your inventory, in the game's own order, with the search,\n   sorting and rarity filters the bag never had. design/armory.html is the\n   blessed spec - this page mirrors it, fed by the synced inventory. */\n* { margin: 0; padding: 0; box-sizing: border-box; }\n@font-face { font-family: \"Inter\"; src: url(\"https://cdn.jsdelivr.net/gh/60GHz/aqw-wiki-enhanced@26de641463df8b90b63e1dd24671a0141aabb7d8/extension/assets/fonts/inter.woff2\") format(\"woff2\"); font-weight: 100 900; }\n:root, [data-theme=\"good\"] {\n    --surface-page: #EDEDEA; --surface: #FBFBFA; --raised: #FFFFFF; --sunken: #E3E3DF;\n    --text: #26251F; --text-2: #55534A; --muted: #85817A;\n    --accent: #9E1D24; --accent-soft: rgba(158,29,36,0.08);\n    --gold: #A97E2F; --gold-bright: #C9A254; --gold-soft: rgba(169,126,47,0.12);\n    --owned: #1F7A31; --owned-soft: rgba(31,122,49,0.10);\n    --banked: #9A6F1D; --banked-soft: rgba(154,111,29,0.13);\n    --border: rgba(38,37,31,0.13); --border-strong: rgba(38,37,31,0.25);\n    --shadow-s: 0 1px 2px rgba(38,37,31,0.05), 0 1px 6px rgba(38,37,31,0.05);\n    --shadow-m: 0 2px 6px rgba(38,37,31,0.07), 0 8px 24px rgba(38,37,31,0.09);\n    --legend: #7B2CBF;\n    --rarity-default: #6B6257; --rarity-gone: #4D6B1A; --rarity-champion: #A3242C;\n    --rarity-prestige: #8A6A1F; --rarity-hard: #7B2CBF; --rarity-channel: #2A4C9B;\n    --rarity-merch: #97921F; --rarity-seasonal: #C0417E; --rarity-frostval: #1F6E74;\n    --rarity-artifact: #B06414;\n    --rarity-rainbow: linear-gradient(90deg, #A3242C, #8A6A1F, #1F7A31, #2A4C9B, #7B2CBF);\n    --rarity-infinity: #5B4E8A;\n    --rarity-god: linear-gradient(100deg, #1F6E74, #2A4C9B, #7B2CBF, #C0417E, #A97E2F);\n}\n[data-theme=\"evil\"] {\n    --surface-page: #1B1C21; --surface: #232429; --raised: #2A2B31; --sunken: #17181C;\n    --text: #E9E5DC; --text-2: #B5AFA2; --muted: #837D71;\n    --accent: #D8433B; --accent-soft: rgba(216,67,59,0.12);\n    --gold: #D4A853; --gold-bright: #E8C57A; --gold-soft: rgba(212,168,83,0.12);\n    --owned: #5FBF6E; --owned-soft: rgba(95,191,110,0.12);\n    --banked: #D4A853; --banked-soft: rgba(212,168,83,0.14);\n    --border: rgba(233,229,220,0.10); --border-strong: rgba(233,229,220,0.20);\n    --shadow-s: 0 1px 2px rgba(0,0,0,0.30), 0 1px 6px rgba(0,0,0,0.25);\n    --shadow-m: 0 2px 6px rgba(0,0,0,0.35), 0 8px 24px rgba(0,0,0,0.35);\n    --legend: #B98AE8;\n    --rarity-default: #A99E90; --rarity-gone: #9DBF63; --rarity-champion: #E0776F;\n    --rarity-prestige: #D9B65C; --rarity-hard: #B98AE8; --rarity-channel: #8AA9E8;\n    --rarity-merch: #E0D468; --rarity-seasonal: #E88BC0; --rarity-frostval: #6FC3CB;\n    --rarity-artifact: #E8945A;\n    --rarity-rainbow: linear-gradient(90deg, #E0776F, #D9B65C, #5FBF6E, #8AA9E8, #B98AE8);\n    --rarity-infinity: #A79CD8;\n    --rarity-god: linear-gradient(100deg, #6FC3CB, #8AA9E8, #B98AE8, #E88BC0, #E8C57A);\n}\n/* the page scrollbar comes and goes with filters - reserve its lane so\n   toggling New or a rarity never shifts the whole UI sideways */\nhtml { scrollbar-gutter: stable; }\nbody {\n    background: var(--surface-page);\n    color: var(--text);\n    font: 14px/1.6 \"Inter\", \"Segoe UI\", system-ui, sans-serif;\n    padding: 40px 20px 80px;\n}\n.wrap { max-width: 860px; margin: 0 auto; }\n/* Wiki title face; Cinzel stays reserved for the brand wordmark */\nh1 { font-family: \"Times New Roman\", Times, serif; font-weight: 400; font-size: 28px; margin-bottom: 4px; }\n.sub { color: var(--muted); font-size: 13px; margin-bottom: 20px; }\n\n.toolbar { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }\n.search-box { position: relative; flex: 1; min-width: 240px; }\n.search-box .search-ico { position: absolute; left: 13px; top: 11.5px; width: 15px; height: 15px; color: var(--muted); pointer-events: none; }\n.search-box input {\n    width: 100%;\n    height: 38px;\n    padding: 0 14px 0 37px;\n    border-radius: 10px;\n    border: 1px solid var(--border);\n    background: var(--sunken);\n    color: var(--text);\n    font: 13.5px \"Inter\", \"Segoe UI\", system-ui, sans-serif;\n    outline: 0;\n}\n.search-box input::placeholder { color: var(--muted); }\n.search-box input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }\n\n.slider { position: relative; display: inline-flex; padding: 2px; background: var(--sunken); border: 1px solid var(--border); border-radius: 10px; touch-action: none; user-select: none; }\n.slider .ind { position: absolute; top: 2px; bottom: 2px; border-radius: 8px; background: var(--raised); box-shadow: var(--shadow-s); transition: left 180ms cubic-bezier(0.34,1.3,0.64,1), width 180ms cubic-bezier(0.34,1.3,0.64,1); }\n.slider.dragging .ind { transition: none; }\n.slider button { position: relative; z-index: 1; appearance: none; border: 0; padding: 8px 13px; font: 600 12px \"Inter\", sans-serif; color: var(--muted); background: transparent; border-radius: 8px; cursor: pointer; white-space: nowrap; }\n.slider button.active { color: var(--accent); }\n.cats { display: flex; width: 100%; margin-bottom: 10px; }\n.cats button { flex: 1; min-width: 0; padding: 8px 6px; }\n.subwrap { overflow: hidden; max-height: 0; transition: max-height 220ms ease, margin-bottom 220ms ease; }\n.subwrap.open { max-height: 40px; margin-bottom: 10px; }\n.sub-slider { display: flex; width: 100%; }\n.sub-slider button { flex: 1; min-width: 0; padding: 6px 4px; font-size: 11px; border-radius: 7px; }\n.sub-slider .ind { border-radius: 7px; }\n\n.statbar { display: flex; align-items: center; gap: 8px; min-height: 34px; margin-bottom: 12px; }\n.stat { font-size: 12.5px; color: var(--muted); }\n.stat strong { color: var(--text-2); font-weight: 600; }\n.statbar .grow { flex: 1; }\n.pillbtn { appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 5px; padding: 5px 12px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: var(--text-2); font: 600 11.5px \"Inter\", sans-serif; cursor: pointer; white-space: nowrap; }\n.pillbtn:hover { color: var(--accent); border-color: var(--border-strong); }\n.pillbtn.gold-on { color: #fff; background: var(--gold); border-color: var(--gold); }\n.pillbtn .n { font-weight: 700; margin-left: 2px; }\n.order-wrap { position: relative; }\n.order-wrap::after { content: \"\"; position: absolute; right: 11px; top: 50%; width: 7px; height: 7px; border-right: 1.6px solid currentColor; border-bottom: 1.6px solid currentColor; transform: translateY(-70%) rotate(45deg); color: var(--muted); pointer-events: none; }\n.order-wrap select { appearance: none; width: 128px; padding: 5px 24px 5px 12px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: var(--text-2); font: 600 11.5px \"Inter\", sans-serif; cursor: pointer; outline: 0; }\n.order-wrap select:hover { color: var(--accent); border-color: var(--border-strong); }\n\n.rarity-wrap { position: relative; }\n.rarity-wrap.hidden { display: none; }\n.pop { position: absolute; right: 0; top: 32px; z-index: 40; width: 240px; max-height: 330px; overflow-y: auto; background: var(--raised); border: 1px solid var(--border-strong); border-radius: 10px; box-shadow: var(--shadow-m); padding: 6px; display: none; scrollbar-width: thin; scrollbar-color: var(--border-strong) transparent; }\n.pop.open { display: block; }\n.pop::-webkit-scrollbar { width: 8px; }\n.pop::-webkit-scrollbar-track { background: transparent; }\n.pop::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 999px; border: 2px solid transparent; background-clip: padding-box; }\n.pop .pop-head { display: flex; justify-content: space-between; align-items: center; padding: 4px 8px 6px; font: 700 10px \"Inter\", sans-serif; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }\n.pop .pop-head a { color: var(--accent); font: 600 11px \"Inter\", sans-serif; text-decoration: none; cursor: pointer; }\n.pop label { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 6px; font: 500 12.5px \"Inter\", sans-serif; cursor: pointer; }\n.pop label:hover { background: var(--accent-soft); }\n.pop label .cnt { margin-left: auto; font: 600 11px \"Inter\", sans-serif; color: var(--muted); font-variant-numeric: tabular-nums; }\n.pop input { accent-color: var(--accent); }\n\n.row { display: flex; align-items: center; gap: 10px; padding: 8px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); margin-bottom: 6px; transition: border-color 130ms ease, box-shadow 130ms ease; }\n.row:hover { border-color: var(--border-strong); box-shadow: var(--shadow-s); }\n.row .grow { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; }\n/* integer 20px name line -> every row is exactly 38px and stacks on whole\n   pixels; the pills stopped alternating between crisp and blurry rows */\n.row a { min-width: 0; color: var(--text); font-weight: 500; line-height: 20px; text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.row a:hover { color: var(--accent); }\n.row .qty { font: 600 12px \"Inter\", sans-serif; color: var(--muted); font-variant-numeric: tabular-nums; }\n.row .type { flex: none; width: 92px; font: 500 11px \"Inter\", sans-serif; color: var(--muted); }\n.tag { flex: none; font: 700 9.5px \"Inter\", sans-serif; letter-spacing: 0.06em; padding: 1px 6px; border-radius: 999px; text-transform: uppercase; }\n.tag.new { color: var(--accent); background: var(--accent-soft); border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent); }\n.tag.ac { color: var(--gold); border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent); }\n.tag.legend { color: var(--legend); border: 1px solid color-mix(in srgb, var(--legend) 40%, transparent); }\n/* flex-centered, not text-align: the inline column carried the body's\n   22.4px line box, growing every chip row to 40.39px - rows must stack at\n   exactly 38 on whole pixels or the pills blur on alternating rows */\n.rar-col { flex: none; width: 150px; display: flex; align-items: center; justify-content: center; }\n.rar-col.hidden { display: none; }\n.rarity { display: inline-block; font: 600 10.5px/15px \"Inter\", sans-serif; padding: 1px 9px; border-radius: 999px; color: var(--rc, var(--rarity-default)); background: color-mix(in srgb, var(--rc, var(--rarity-default)) 10%, transparent); border: 1px solid color-mix(in srgb, var(--rc, var(--rarity-default)) 30%, transparent); white-space: nowrap; }\n.rar-gone     { --rc: var(--rarity-gone); }\n.rar-prestige { --rc: var(--rarity-prestige); }\n.rar-champion { --rc: var(--rarity-champion); }\n.rar-artifact { --rc: var(--rarity-artifact); }\n.rar-seasonal { --rc: var(--rarity-seasonal); }\n.rar-channel  { --rc: var(--rarity-channel); }\n.rar-hard     { --rc: var(--rarity-hard); }\n.rar-merch    { --rc: var(--rarity-merch); }\n.rar-frostval { --rc: var(--rarity-frostval); }\n.rarity.rar-rainbow { background: var(--rarity-rainbow); -webkit-background-clip: text; background-clip: text; color: transparent; border-color: var(--border-strong); }\n.rar-infinity { --rc: var(--rarity-infinity); }\n/* God: no wiki page anywhere - mod items, one-of-ones, the staff's own\n   oversights. A cool holo sweep in a gold frame, above even the rainbow. */\n.rarity.rar-god { background: var(--rarity-god); -webkit-background-clip: text; background-clip: text; color: transparent; border-color: var(--gold); }\n/* line-height normal, not the body's 1.6: the inherited line box floated\n   the label 0.91px above the pill's center (icon 0.00, text -0.91 in the\n   harness); the font's own metrics center it exactly.\n   Height 19 = EXACTLY the rarity chip's box (15px line + 2 padding + 2\n   border) - the pill's extra bottom pixel next to the chips is gone and\n   the glyph re-centers itself in the smaller pill. */\n.pill { display: inline-flex; align-items: center; justify-content: center; gap: 4px; flex: none; min-width: 96px; height: 19px; font-size: 10.5px; font-weight: 700; line-height: normal; padding: 0 8px; border-radius: 999px; }\n.pill.inv { color: var(--owned); background: var(--owned-soft); border: 1px solid color-mix(in srgb, var(--owned) 35%, transparent); }\n.pill.bank { color: var(--banked); background: var(--banked-soft); border: 1px solid color-mix(in srgb, var(--banked) 35%, transparent); }\n/* even 10px glyph; the 1px lift is optical - the glyphs' ink reads low\n   at geometric center, one pixel up reads perfect */\n.pill svg { width: 10px; height: 10px; position: relative; top: -1px; }\n.more { appearance: none; width: 100%; padding: 10px; margin-top: 8px; border: 1px dashed var(--border-strong); border-radius: 10px; background: none; color: var(--text-2); font: 600 12.5px \"Inter\", sans-serif; cursor: pointer; }\n.more:hover { color: var(--accent); border-color: var(--accent); }\n.empty { display: flex; align-items: center; gap: 12px; padding: 22px 18px; border: 1px dashed var(--border-strong); border-radius: 10px; color: var(--muted); font-size: 13px; }\n.empty .e-ico { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: 10px; background: var(--gold-soft); color: var(--gold-bright); }\n.empty .e-ico svg { width: 17px; height: 17px; }\n.empty strong { color: var(--text-2); }\n</style>\n","body":"\n<div class=\"wrap\">\n    <h1>The Armory</h1>\n    <p class=\"sub\">Every item you own, with the search, sorting and rarities the bag never had.</p>\n\n    <div class=\"toolbar\">\n        <div class=\"search-box\">\n            <svg class=\"search-ico\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"M21 21l-4.3-4.3\"/></svg>\n            <input id=\"q\" type=\"text\" placeholder=\"Search your items\" autocomplete=\"off\">\n        </div>\n        <div class=\"slider\" id=\"scope\">\n            <span class=\"ind\"></span>\n            <button data-v=\"all\" class=\"active\">All</button>\n            <button data-v=\"inv\">Inventory</button>\n            <button data-v=\"bank\">Bank</button>\n        </div>\n    </div>\n\n    <div class=\"slider cats\" id=\"cats\">\n        <span class=\"ind\"></span>\n        <button data-v=\"All\" class=\"active\">All</button>\n        <button data-v=\"Weapon\">Weapon</button>\n        <button data-v=\"Class\">Class</button>\n        <button data-v=\"Armor\">Armor</button>\n        <button data-v=\"Helm\">Helm</button>\n        <button data-v=\"Cape\">Cape</button>\n        <button data-v=\"Pet\">Pet</button>\n        <button data-v=\"Ground\">Ground</button>\n        <button data-v=\"Necklace\">Necklace</button>\n        <button data-v=\"Misc\">Misc</button>\n        <button data-v=\"House\">House</button>\n    </div>\n\n    <div class=\"subwrap\" id=\"subwrap\">\n        <div class=\"slider sub-slider\" id=\"subs\"><span class=\"ind\"></span></div>\n    </div>\n\n    <div class=\"statbar\">\n        <span class=\"stat\" id=\"stat\"></span>\n        <span class=\"grow\"></span>\n        <span class=\"order-wrap\">\n            <select id=\"order\" title=\"Order\">\n                <option value=\"game\">Game Order</option>\n                <option value=\"name\">Name</option>\n                <option value=\"tier\">Rarity</option>\n                <option value=\"newest\">Newest First</option>\n                <option value=\"oldest\">Oldest First</option>\n            </select>\n        </span>\n        <button class=\"pillbtn\" id=\"new-chip\">New</button>\n        <div class=\"rarity-wrap\" id=\"rarity-wrap\">\n            <button class=\"pillbtn\" id=\"rarity-chip\">Rarity</button>\n            <div class=\"pop\" id=\"rarity-pop\">\n                <div class=\"pop-head\"><span>In this view</span><a id=\"rarity-clear\">Clear</a></div>\n                <div id=\"rarity-list\"></div>\n            </div>\n        </div>\n    </div>\n\n    <div id=\"list\"></div>\n</div>\n\n\n\n\n"}};
let AQWE_ITEMS, AQWE_TAGS, AQWE_TOP_TAGS, AQWE_RARITIES, AQWE_RARITIES_AT, AQWE_WIKI_TYPES, AQWE_WIKI_NAMES;

/* ---------------- Original extension code, one function per context ---------------- */
function wikiBoot() {
"use strict";
/* ===== src/content/boot.js ===== */
/* AQW Wiki Enhanced - runs at document_start so the theme lands before first
   paint. Kills the light-mode flash on reload; the banner swap is pure CSS
   keyed off the same attribute, so it arrives just as early. */
"use strict";

const aqweApi = AQWE_API;
/* The theme, synchronously. chrome.storage is async and Firefox can paint
   before the promise lands - a white flash in Evil. The page's own
   localStorage mirrors the theme (wiki.js keeps it fresh), so the attribute
   goes on BEFORE the parser reaches the body; the storage read then
   confirms and corrects the mirror. Same trick as pages-boot.js. */
try {
    const aqweMirror = localStorage.getItem("aqwe-theme");
    if (aqweMirror === "evil" || aqweMirror === "good") {
        document.documentElement.dataset.aqweTheme = aqweMirror;
        document.documentElement.classList.add("aqwe");
    }
} catch { /* storage-less contexts just wait for the async read */ }
aqweApi.storage.local.get({ theme: "good" }).then((st) => {
    document.documentElement.dataset.aqweTheme = st.theme;
    document.documentElement.classList.add("aqwe");
    try { localStorage.setItem("aqwe-theme", st.theme); } catch { }
}).catch(() => {});   // orphaned after an extension reload - nothing to do
const aqweBanner = document.createElement("style");
aqweBanner.textContent =
    `html[data-aqwe-theme="evil"] #container-wrap { background-image: url("${aqweApi.runtime.getURL("assets/banner-evil.png")}") !important; }` +
    /* first-paint guard: the full Evil skin lives in wiki.css, but Firefox
       can paint a frame before extension css applies - these few surface
       rules keep that frame dark instead of white (values mirror wiki.css) */
    'html[data-aqwe-theme="evil"] body,' +
    'html[data-aqwe-theme="evil"] #container-wrap-wrap,' +
    'html[data-aqwe-theme="evil"] #content-wrap,' +
    'html[data-aqwe-theme="evil"] #main-content { background-color: #1B1C21; color: #E9E5DC; }';
document.documentElement.appendChild(aqweBanner);

/* The wiki's skin, guaranteed. Wikidot's own theme CSS dies often enough
   (its http @imports are mixed content on the https variants Firefox's
   HTTPS-First lands on, plus assorted CDN moods) that the extension ships
   a bundled copy and lays it down FIRST on every page, before the parser
   reaches the page's own <style>. Order is the trick: when Wikidot's
   sheets do load they sit later in the document and win every tie, so
   nothing is ever pinned to our snapshot - but when they die, the page
   still wears its own face from the very first paint. The css arrives as
   a JS string (src/data/wikidot-theme.js, loaded just before this script)
   because a fetch, however fast, is a race against first paint - and
   Firefox was losing it. Synchronous injection cannot flash. */
if (typeof AQWE_WIKIDOT_CSS === "string") {
    const aqweSkin = document.createElement("style");
    aqweSkin.id = "aqwe-skin-base";
    aqweSkin.textContent = AQWE_WIKIDOT_CSS;
    // before <head> exists this lands ahead of everything the parser will
    // add - the earliest possible spot in the cascade
    document.documentElement.insertBefore(aqweSkin, document.documentElement.firstChild);
}

/* The mixed-content guard. Wikidot @imports its theme CSS over plain http
   even when the page itself is served over https (Firefox's HTTPS-First
   lands people there; Wikidot's edge cache sometimes answers https with a
   200 instead of its usual 301 down to http). Browsers block those http
   imports as mixed content and the page renders as bare HTML.

   The fix mirrors every http:// stylesheet the page declares over https the
   moment the parser adds it - both CSS hosts serve https happily. Dynamic
   on purpose: the cloudfront version token in those URLs rotates, so a
   hardcoded list would rot. Runs from document_start so the skin is back
   before first paint; wiki.js keeps a late self-heal for anything missed. */
if (location.protocol === "https:") {
    const aqweMirrored = new Set();
    /* An absolute http import gets its https twin (both CSS hosts serve
       https). A RELATIVE import - the per-page modules like
       /local--code_/css:shops-table that give shop tables their real
       layout - can't be scheme-swapped: same-origin https 301s down to
       http and dies as mixed content. Those load from the wdfiles mirror,
       which serves every module as true text/css over https. */
    const aqweTwin = (href) => {
        if (/^http:\/\//i.test(href)) return href.replace(/^http:/i, "https:");
        if (href.startsWith("/") && !href.startsWith("//")) return "https://aqwwiki.wdfiles.com" + href;
        return null;
    };
    const aqweAdd = (href) => {
        const url = aqweTwin(href);
        if (!url || aqweMirrored.has(url)) return;
        aqweMirrored.add(url);
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = url;
        (document.head || document.documentElement).appendChild(link);
    };
    const aqweScanEl = (el) => {
        if (el.tagName === "STYLE") {
            for (const m of (el.textContent || "").matchAll(/@import\s+url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/gi)) {
                aqweAdd(m[1]);
            }
        } else if (el.tagName === "LINK" && /\bstylesheet\b/i.test(el.rel || "") &&
                   (el.getAttribute("href") || "").toLowerCase().startsWith("http://")) {
            aqweAdd(el.getAttribute("href"));
        }
    };
    const aqweSweep = (root) => {
        if (root.tagName === "STYLE" || root.tagName === "LINK") aqweScanEl(root);
        if (root.querySelectorAll) for (const el of root.querySelectorAll("style, link")) aqweScanEl(el);
    };
    const aqweMo = new MutationObserver((muts) => {
        for (const mu of muts) {
            // a <style>'s text can stream in after the element itself appears
            if (mu.type === "characterData") {
                const p = mu.target.parentElement;
                if (p && p.tagName === "STYLE") aqweScanEl(p);
                continue;
            }
            for (const n of mu.addedNodes) {
                if (n.nodeType === 3) {
                    const p = n.parentElement;
                    if (p && p.tagName === "STYLE") aqweScanEl(p);
                } else if (n.nodeType === 1) {
                    aqweSweep(n);
                }
            }
        }
    });
    aqweMo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    addEventListener("DOMContentLoaded", () => { aqweSweep(document.documentElement); aqweMo.disconnect(); }, { once: true });
}


}

function wikiMain() {
"use strict";
/* ===== src/common.js ===== */
/* AQW Wiki Enhanced - shared helpers (content scripts + popup) */
"use strict";

const AQWE = (() => {
    const api = AQWE_API;

    const TYPE_SUFFIX_RE = /\s*\((Class|Armor|Helm|Cape|Weapon|Pet|Battle Pet|Misc|Necklace|Ground|Sword|Dagger|Axe|Mace|Polearm|Staff|Wand|Bow|Gun|HandGun|Rifle|Whip|Gauntlet|House|House Item|Floor Item|Wall Item|Quest Item|Item|Resource|Note|Boost|0 AC|AC|Non-AC|Legend|Non-Legend|Member|Merge|Rare|Special Offer|Special|Permanent|Temporary|Free Player|Quest|Infinity|VIP|Monster|Skill|Enhancement)\)\s*$/i;

    /** Normalize an item name for cross-source matching (wiki <-> inventory).
        HOT PATH: the Armory and the wiki layer key thousands of names, and
        NFKC is by far the most expensive step - pure-ASCII names (nearly
        all of them) skip it and the non-ASCII quote/dash repairs entirely. */
    function normalizeName(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            // escapes, never literal unicode in regex source: a mis-decoded
            // load (any non-UTF-8 embedding) turns literals into broken ranges
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        s = s.replace(/`/g, "'");
        // wiki names stack suffixes ("BladeMaster (Class) (0 AC)") - peel
        // until none remain, or the second one blocks the match
        let prev;
        do { prev = s; s = s.replace(TYPE_SUFFIX_RE, ""); } while (s !== prev);
        return s
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    /** Item name -> aqwwiki slug. Wikidot's own rules, in order:
        accented letters TRANSLITERATE ("Cocar da Legião" is cocar-da-legiao,
        "Dançarinos" keeps its c) - then every run of anything else becomes a
        single hyphen, so "(Un)Lucky Cat Hoodie" stays un-lucky-cat-hoodie. */
    function nameToSlug(name) {
        let s = String(name || "").toLowerCase();
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        }
        return s
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    /* A tab that outlives an extension reload keeps its old content script,
       and every API call from it rejects with "Extension context invalidated".
       Nothing useful can happen in that orphan - fail silent: get() answers
       with the caller's own defaults, set() and send() become no-ops. */
    /** normalizeName WITHOUT the type-suffix strip - for items whose real
        in-game name carries the parenthetical, like "Shadow Orb (Rare)". */
    function normalizeFull(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        return s.replace(/`/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
    }

    /** The ownership index: your inventory's copies, resolvable against the
        wiki's decorated names. One brain for the wiki layer, the popup
        search and the goal math.

        The wiki writes variant suffixes after a name (and stacks them:
        "BladeMaster (Class) (0 AC)"); the game's own names carry at most
        (Rare). Every trailing parenthetical is peeled and answered:
        - (Legend) needs a Legend-tagged copy (the API's Member flag);
          (Non-Legend) and (Free Player) need an untagged one.
        - (AC) and (0 AC) need an untagged copy ONLY when the name also
          has a (Legend) page (the shipped AQWE_LEGEND_PAGES set): there
          the Legend copy lights the Legend page and the price pages stay
          honestly dark - the ShadowFire pair. Where no Legend page
          exists, the pair is split by PRICE alone (DoomKnight (AC) and
          (0 AC) - ex-member classes carry the flag with no Legend page
          to catch it), so the flag says nothing and everything lights.
          (Non-AC) means bought with gold and CAN itself be Legend, so it
          never gates.
        - type suffixes ((Sword), (Pet), (Misc)...) answer to the copy's
          own API type - a copy has exactly one type, so this gate is
          safe. One API quirk: a literal "Misc" type ALWAYS means a
          Ground item, so the (Ground) gate accepts it and the (Misc)
          gate does not.
        - (Rare) matches only copies actually NAMED with it, and a bare
          link never lights because of a (Rare)-named copy.
        - numbered page variants ((1), (2)) all match: the inventory sees
          one name for both.
        - anything else ((Special), (Merge), (Quest)...) is wiki-side
          bookkeeping the inventory cannot see - no gating, any copy
          lights it (Blood Ancient (AC) and (Merge) both light from one
          Legend-tagged copy: no Legend page exists, and which variant
          you bought is unknowable, so the name match wins).
        A bare, suffix-free link carries no variant information at all: any
        non-(Rare) copy lights it. Spacing around "+" is ignored on both
        sides: the wiki spells the same item "Hat+ Locks" on its page and
        "Hat + Locks" in lists. */
    const WEAPON_TYPES = ["Sword", "Axe", "Gauntlet", "Dagger", "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand"];
    const TYPE_GATES = {};
    for (const t of [...WEAPON_TYPES, "Class", "Armor", "Helm", "Cape", "Pet", "Necklace", "Ground", "House", "Resource", "Note"]) {
        TYPE_GATES[t.toLowerCase()] = new Set([t]);
    }
    TYPE_GATES["battle pet"] = new Set(["Pet"]);
    TYPE_GATES["gun"] = new Set(["Gun", "HandGun", "Rifle"]);
    TYPE_GATES["weapon"] = new Set(WEAPON_TYPES);
    // API law, verified against a live inventory: a literal "Misc" type from
    // the API is ALWAYS a Ground item - the Misc category's real members
    // (Note, Resource, Item, Quest Item, Boost, Enhancement) each report
    // their own type string. House pieces report exactly House, Floor
    // Item or Wall Item.
    TYPE_GATES["misc"] = new Set(["Item", "Quest Item", "Resource", "Note", "Boost", "Enhancement"]);
    TYPE_GATES["item"] = TYPE_GATES["misc"];
    TYPE_GATES["ground"] = new Set(["Ground", "Misc"]);
    TYPE_GATES["house"] = new Set(["House"]);
    TYPE_GATES["house item"] = new Set(["Floor Item", "Wall Item", "House"]);
    TYPE_GATES["floor item"] = new Set(["Floor Item"]);
    TYPE_GATES["wall item"] = new Set(["Wall Item"]);

    function ownedIndex(items) {
        const tighten = (s) => s.replace(/\s*\+\s*/g, "+");
        const keyOf = (s) => tighten(normalizeName(String(s || "").replace(/\s*\(\d+\)\s*$/, "")));
        const map = new Map();
        for (const it of items || []) {
            const raw = String(it.n || "").replace(/\s+x\d+$/i, "");
            const key = keyOf(raw);
            const full = tighten(normalizeFull(raw));
            let entry = map.get(key);
            if (!entry) { entry = []; map.set(key, entry); }
            let c = entry.find((x) => x.full === full && x.t === it.t && x.m === !!it.m);
            if (!c) {
                c = { full, t: it.t || "", m: !!it.m, rare: /\(rare\)$/.test(full), qi: 0, qb: 0 };
                entry.push(c);
            }
            if (it.b) c.qb += it.q; else c.qi += it.q;
        }
        const legendSet = (typeof AQWE_LEGEND_PAGES !== "undefined" && AQWE_LEGEND_PAGES)
            ? new Set(AQWE_LEGEND_PAGES.split("|")) : null;
        function get(rawText) {
            const key = keyOf(rawText);
            const entry = map.get(key);
            if (!entry) return null;
            let full = tighten(normalizeFull(rawText));
            const sfxs = [];
            let m;
            while ((m = full.match(/\s*\(([^()]+)\)$/))) {
                full = full.slice(0, m.index);
                sfxs.push(m[1].trim());
            }
            const wantsRare = sfxs.includes("rare");
            let copies = entry.filter((c) => c.rare === wantsRare);
            for (const sfx of sfxs) {
                if (sfx === "legend") copies = copies.filter((c) => c.m);
                else if (sfx === "non-legend" || sfx === "free player") copies = copies.filter((c) => !c.m);
                else if (sfx === "ac" || sfx === "0 ac") {
                    // the flag arbitrates only when a Legend page exists to
                    // catch the Legend copy; a price pair alone says
                    // nothing about the lock
                    if (legendSet && legendSet.has(key)) copies = copies.filter((c) => !c.m);
                } else if (TYPE_GATES[sfx]) {
                    const ok = TYPE_GATES[sfx];
                    copies = copies.filter((c) => ok.has(c.t));
                }
            }
            if (!copies.length) return null;
            let qi = 0, qb = 0;
            for (const c of copies) { qi += c.qi; qb += c.qb; }
            return { qi, qb };
        }
        return { size: map.size, get };
    }

    const storage = {
        get: (keys) => api.storage.local.get(keys).catch(() =>
            (keys && typeof keys === "object" && !Array.isArray(keys)) ? { ...keys } : {}),
        set: (obj) => api.storage.local.set(obj).catch(() => {}),
    };

    const send = (msg) => api.runtime.sendMessage(msg).catch(() => ({ ok: false, error: "No response" }));
    const assetUrl = (path) => api.runtime.getURL(path);

    /* Telemetry counters (docs/TELEMETRY.md): numbers only, ever. count()
       buffers increments and flushes once things go quiet, so a hover
       spree costs one storage write, not thirty. Whether anything ever
       LEAVES the machine is decided elsewhere: the background sends the
       week's counters only when the user said yes AND a TELEMETRY_URL is
       configured. Counting locally is free and always safe. */
    let tmBuffer = null, tmTimer = 0;
    function count(key, n = 1) {
        if (!tmBuffer) tmBuffer = {};
        tmBuffer[key] = (tmBuffer[key] || 0) + n;
        clearTimeout(tmTimer);
        tmTimer = setTimeout(async () => {
            const buf = tmBuffer;
            tmBuffer = null;
            const st = await storage.get({ tmCounts: {} });
            for (const k of Object.keys(buf)) st.tmCounts[k] = (st.tmCounts[k] || 0) + buf[k];
            storage.set({ tmCounts: st.tmCounts });
        }, 1500);
    }

    return { api, normalizeName, normalizeFull, nameToSlug, ownedIndex, storage, send, assetUrl, count };
})();


/* ===== src/content/hover.js ===== */
/* AQW Wiki Enhanced - shared hover preview engine (v4).
   Used on the wiki (direct fetch) and on account.aq.com CharPage (via background).

   Image rules:
   - Pair images ONLY when the page tabs are Male/Female (armors/classes).
   - New/Old and combat-animation tabs -> first (New/normal) tab only.
   - Class skill icons are never previews.
   - Sizing is per CATEGORY (from the fetched page's breadcrumbs), so a helm
     never looms over an armor and square capes match rectangular ones.

   Link resolution:
   - Seasonal year slugs ("...-10"): if the page is missing OR has no art,
     retry without the two trailing digits (four-digit years are left alone).
   - Disambiguation pages follow Non-AC > Legend > AC > 0 AC; a caller-supplied
     preference ("class" on CharPage class rows, "armor" otherwise) wins first. */
"use strict";

const AQWEHover = (mode0, fetchHtml, owned) => {
    let mode = mode0;
    const cache = new Map();
    let card = null, showTimer = null, token = 0;
    let mouse = { x: 0, y: 0 };
    document.addEventListener("mousemove", (e) => { mouse = { x: e.clientX, y: e.clientY }; });

    const BAD = ["/image-tags/", "acsmall", "aclarge", "raresmall", "legendsmall", "membersmall", "classes-skills", "skill"];
    const okImg = (src) => src && !BAD.some((w) => src.toLowerCase().includes(w));
    const notExist = (html) => html.includes("This page doesn't exist yet");

    const WEAPON_CATS = ["Axes", "Bows", "Daggers", "Gauntlets", "Guns", "HandGuns", "Maces", "Polearms", "Rifles", "Staffs", "Swords", "Wands", "Whips"];
    function categoryOf(doc) {
        const crumbs = [...doc.querySelectorAll("#breadcrumbs a")].map((a) => a.textContent.trim());
        const c = crumbs[2] || crumbs[1] || "";
        if (WEAPON_CATS.includes(c)) return "weapon";
        if (c === "Armors" || c === "Classes") return "armor";
        if (c.startsWith("Helmets")) return "helm";
        if (c.startsWith("Capes")) return "cape";
        if (c === "Houses" || c.startsWith("Wall") || c.startsWith("Floor")) return "house";
        return "other";
    }

    // Art always loads over https: pages fetched through the background come
    // back as wikidot's http flavor, and secure surfaces (account.aq.com,
    // the extension's own pages) would refuse or double-handle http images.
    const httpsImg = (src) => src.replace(/^http:\/\//i, "https://");
    function pickImages(doc) {
        const labels = [...doc.querySelectorAll(".yui-nav a em")].map((e) => e.textContent.trim().toLowerCase());
        const tab0 = doc.querySelector("#wiki-tab-0-0 img");
        const tab1 = doc.querySelector("#wiki-tab-0-1 img");
        const images = [];
        const malePair = labels.length >= 2 && /male/.test(labels[0]) && /male/.test(labels[1]);
        if (malePair) {
            if (tab0 && okImg(tab0.src)) images.push(httpsImg(tab0.src));
            if (tab1 && okImg(tab1.src)) images.push(httpsImg(tab1.src));
        } else if (tab0 && okImg(tab0.src)) {
            images.push(httpsImg(tab0.src));
        }
        if (!images.length) {
            const any = [...doc.querySelectorAll("#page-content img")].find((i) => okImg(i.src));
            if (any) images.push(httpsImg(any.src));
        }
        return images;
    }

    async function fetchDoc(url, depth, prefer) {
        let html = await fetchHtml(url);

        // Missing seasonal slugs retry without their year: trailing two
        // digits ("frostmoglin-on-your-back-10"), trailing four
        // ("maximillian-arctic-armor-2011"), or a LEADING year
        // ("2017-new-year-s-ball" -> new-year-s-ball). "Unidentified NN"
        // is a canonical name, never a year. "+10"-style enhancement pages
        // exist, so the retry only ever fires when the page is missing.
        const yearRetries = [];
        if (/-\d{2}$/.test(url) && !/-\d{3,}$/.test(url) && !/unidentified/i.test(url)) {
            yearRetries.push(url.replace(/-\d{2}$/, ""));
        }
        if (/-(19|20)\d{2}$/.test(url)) yearRetries.push(url.replace(/-\d{4}$/, ""));
        const lead = url.match(/^(https?:\/\/[^/]+\/)(19|20)\d{2}-(.+)$/);
        if (lead) yearRetries.push(lead[1] + lead[3]);
        for (const alt of yearRetries) {
            if (!notExist(html)) break;
            const retry = await fetchHtml(alt);
            if (!notExist(retry)) html = retry;
        }
        if (notExist(html)) return null;

        let doc = new DOMParser().parseFromString(html, "text/html");

        // Page exists but is an artless stub (some seasonal stubs) -> try
        // the year-stripped candidates for art too.
        if (yearRetries.length && !pickImages(doc).length) {
            for (const alt of yearRetries) {
                const retry = await fetchHtml(alt);
                if (notExist(retry)) continue;
                const doc2 = new DOMParser().parseFromString(retry, "text/html");
                if (pickImages(doc2).length) { doc = doc2; break; }
            }
        }

        // Disambiguation: follow the best variant (images are shared across them).
        const bodyText = doc.querySelector("#page-content")?.textContent || "";
        if (depth < 2 && /usually refers to/i.test(bodyText)) {
            // Any caller preference becomes its "(type)" token - (sword) under a
            // Sword section, (cape) under Cape... Pets and houses need synonyms.
            const PREFER_SPECIAL = {
                pet: ["(pet)", "(battle"],
                house: ["(house", "(floor", "(wall"],
            };
            const preferTokens = PREFER_SPECIAL[prefer] || (prefer ? ["(" + prefer + ")"] : ["(armor)"]);
            // The disambiguation hierarchy: Free Player > Non-Legend >
            // Merge > Quest > Non-AC > Legend > AC > 0 AC > Special >
            // Permanent > Temporary > Infinity. The free tiers lead, then
            // Legend (Non-AC can mean Legend), then the AC prices, then
            // 0 AC (born from a 10k AC chest), then the niches. Mirrored
            // in tools/scrape.py SUFFIX_PRIORITY - change both, then
            // rerun `py tools/scrape.py build`.
            const priority = [
                ...preferTokens,
                "(free player)", "(non-legend)", "(merge)", "(quest)",
                "(non-ac)", "(legend)", "(ac)", "(0 ac)", "(special",
                "(permanent)", "(temporary)", "(infinity)",
            ];
            const links = [...doc.querySelectorAll("#page-content a[href^='/']")];
            let pick = null;
            for (const t of priority) {
                pick = links.find((a) => a.textContent.toLowerCase().includes(t));
                if (pick) break;
            }
            pick = pick || links[0];
            if (pick) {
                const base = url.match(/^https?:\/\/[^/]+/)[0];
                return fetchDoc(base + pick.getAttribute("href"), depth + 1, prefer);
            }
        }
        return doc;
    }

    async function getData(url, prefer) {
        const key = (prefer || "") + "|" + url;
        if (cache.has(key)) return cache.get(key);
        const doc = await fetchDoc(url, 0, prefer);
        if (!doc) { cache.set(key, null); return null; }

        const images = pickImages(doc);
        const text = doc.querySelector("#page-content")?.textContent || "";
        const grab = (re) => (text.match(re) || [])[1]?.trim().slice(0, 110) || "";
        // Warm the art while the pointer is still settling: the download
        // overlaps the show timer instead of starting after it - this is
        // most of the "sometimes it takes a second".
        for (const src of images) { const im = new Image(); im.src = src; }
        const data = !images.length ? null : {
            images,
            category: categoryOf(doc),
            title: doc.querySelector("#page-title")?.textContent.trim() || "",
            fields: {
                rarity: grab(/Rarity:\s*([^\n]+)/),
                location: grab(/Locations?:\s*([^\n]+)/),
                price: grab(/Price:\s*([^\n]+)/),
                sellback: grab(/Sellback:\s*([^\n]+)/),
                desc: grab(/Description:\s*([^\n]+)/),
            },
        };
        cache.set(key, data);
        return data;
    }

    function remove() { card?.remove(); card = null; }

    function place() {
        if (!card) return;
        const pad = 18, W = card.offsetWidth, H = card.offsetHeight;
        let x = mouse.x + pad;
        if (x + W > innerWidth - 8) x = mouse.x - W - pad;
        let y = mouse.y - H / 3;
        y = Math.max(8, Math.min(y, innerHeight - H - 8));
        card.style.left = Math.max(8, x) + "px";
        card.style.top = y + "px";
    }

    function show(data) {
        remove();
        if (typeof AQWE !== "undefined" && AQWE.count) AQWE.count("hoverShow");
        card = document.createElement("div");
        card.className = "aqwe-hover ctg-" + data.category + (data.images.length > 1 ? " pair" : "");
        const imgs = data.images.map((src) => {
            const img = document.createElement("img");
            img.src = src;
            card.appendChild(img);
            return img;
        });
        if (mode === "detailed") {
            const f = data.fields, cap = document.createElement("div");
            cap.className = "aqwe-hover-cap";
            const own = owned ? owned(data.title) : null;
            const nameCls = own === "inv" ? " aqwe-name-inv" : own === "bank" ? " aqwe-name-bank" : "";
            const row = (k, v) => v ? `<div><span class="aqwe-f">${k}</span>${v}</div>` : "";
            cap.innerHTML = `<div class="aqwe-hover-name${nameCls}">${data.title}</div>` +
                row("Rarity", f.rarity) + row("Location", f.location) +
                row("Price", f.price + (f.sellback ? ` · Sellback: ${f.sellback}` : "")) +
                (f.desc ? `<div class="aqwe-hover-desc">${f.desc}</div>` : "");
            card.appendChild(cap);
        }
        card.style.visibility = "hidden";
        document.body.appendChild(card);
        Promise.all(imgs.map((i) => i.decode().catch(() => {}))).then(() => {
            if (!card) return;
            // One sizing system for every single-image card, calibrated
            // against a hand-graded set of real wiki art:
            // - portraits (r <= 0.85) keep their category heights;
            // - squares sit at their category's square size;
            // - wide art ramps SMOOTHLY from that size to 620px, reaching
            //   full width at r = 1.9. No more ratio cliff where a 2.4
            //   sword ballooned to 735 while a 1.9 gauntlet stayed clipped
            //   at the container's old 560 cap.
            // Upscaling caps at 2.2x so small sources never turn to mush.
            if (imgs.length === 1) {
                const img = imgs[0];
                const w = img.naturalWidth, h = img.naturalHeight;
                if (w && h) {
                    const r = w / h;
                    const SQUARE_W = { helm: 320, cape: 400, armor: 340, weapon: 400, house: 340, other: 320 };
                    const PORTRAIT_H = { helm: 320, cape: 410, armor: 430, weapon: 360, house: 380, other: 360 };
                    const WIDE_MAX = { helm: 440, cape: 620, armor: 560, weapon: 620, house: 620, other: 620 };
                    const base = SQUARE_W[data.category] || 320;
                    let cssW;
                    if (r <= 0.85) {
                        cssW = Math.round((PORTRAIT_H[data.category] || 360) * r);
                    } else if (r <= 1.15) {
                        cssW = base;
                    } else {
                        const peak = WIDE_MAX[data.category] || 620;
                        cssW = Math.round(base + (peak - base) * Math.min(1, (r - 1.15) / 0.75));
                        // Super-horizontal art tapers back from the peak: full
                        // width up to r = 2, then sliding down so a 2.4 sword
                        // sits near 585 and a 3:1 staff near 530 - bigger than
                        // the old clipped days, calmer than a full 620 band.
                        if (r > 2) cssW = Math.max(530, cssW - Math.round((r - 2) * 90));
                        // The eye reads AREA, not width: mid-wide art at the
                        // full ramp looks huge next to a "just right" sword.
                        // Weapons/capes cap at that sword card's area; grounds,
                        // pets and misc (the "other" bucket) at a touch less.
                        // Houses keep their full 620 - graded exactly
                        // right as they are.
                        if (data.category === "weapon" || data.category === "cape") {
                            cssW = Math.min(cssW, Math.round(Math.sqrt(160000 * r)));
                        } else if (data.category === "other") {
                            cssW = Math.min(cssW, Math.round(Math.sqrt(140000 * r)));
                        }
                    }
                    cssW = Math.min(cssW, Math.round(w * 2.2));   // blur guard
                    img.style.width = cssW + "px";
                    img.style.maxWidth = "none";
                    img.style.maxHeight = "none";
                }
            }
            place();
            card.style.visibility = "visible";
        });
    }

    /* One hover ZONE at a time. The zone is whatever element the resolver
       anchors the preview to - a wiki link, or a whole spreadsheet cell.
       Moving between children of the same zone (the IoDA cells wrap their
       names in selection links, leaving hoverable strips above and below)
       neither restarts nor tears down the card: no more show-hide flicker
       while the pointer crosses a row. */
    let currentAnchor = null;

    function endHover() {
        token++;
        clearTimeout(showTimer);
        remove();
        currentAnchor = null;
    }

    document.addEventListener("mouseout", (e) => {
        if (!currentAnchor) return;
        if (!currentAnchor.contains(e.target)) return;                       // not our zone
        if (e.relatedTarget && currentAnchor.contains(e.relatedTarget)) return;   // still inside it
        endHover();
    });

    function beginHover(anchorEl, target) {
        if (anchorEl === currentAnchor) return;   // same zone - the card is up or on its way
        currentAnchor = anchorEl;
        const my = ++token;
        const dataP = getData(target.url, target.prefer).catch(() => null);
        clearTimeout(showTimer);
        showTimer = setTimeout(async () => {
            const data = await dataP;
            if (data && my === token && anchorEl.matches(":hover")) show(data);
        }, 60);
    }

    return {
        setMode(m) { mode = m; },
        /* Plain-text targets (inventory spreadsheet cells and the like). */
        attachCells(resolver) {
            document.addEventListener("mouseover", (e) => {
                if (mode === "off") return;
                if (e.target.closest("a")) return;      // links are handled by attach()
                const target = resolver(e.target);
                if (target) beginHover(target.anchor || e.target, target);
            });
        },
        attach(linkFilter) {
            document.addEventListener("mouseover", (e) => {
                if (mode === "off") return;
                const a = e.target.closest("a");
                let target = a && linkFilter(a);
                if (!target) return;
                if (typeof target === "string") target = { url: target };
                beginHover(target.anchor || a, target);
            });
        },
    };
};


/* ===== src/content/wiki.js ===== */
/* AQW Wiki Enhanced - wiki content script.
   Type-aware enhancement of aqwwiki.wikidot.com (see design/page-types.md). */
"use strict";

(async () => {
    const html = document.documentElement;
    var sourceQueue = [];  // filled by the recipe builder, drained by the source loader
    const state = await AQWE.storage.get({
        theme: "good",            // ships Good; Evil is one click away
        hoverMode: "clean",
        inventory: null,
        goals: [],
    });

    /* ---------------- 1. Theme + the mixed-content self-heal ---------------- */

    html.dataset.aqweTheme = state.theme;
    html.classList.add("aqwe");

    /* boot.js lays the bundled skin under everything at document_start, so
       the page can never render bare. This late pass exists for FRESHNESS
       and telemetry: any of the page's own @imports that died (mixed
       content on the https variants, CDN hiccups) gets re-attached over
       https - live CSS beats the bundle's snapshot - and the death is
       counted, our early warning that Wikidot's sheets are failing in the
       wild. */
    try {
        let dead = 0;
        const twin = (href) => {
            if (/^http:\/\//i.test(href)) return href.replace(/^http:/i, "https:");
            const path = href.startsWith("/") ? href
                : (href.match(/^https?:\/\/aqwwiki\.wikidot\.com(\/.*)$/i) || [])[1];
            return path ? "https://aqwwiki.wdfiles.com" + path : null;
        };
        for (const ss of document.styleSheets) {
            let rules = null;
            try { rules = ss.cssRules; } catch { continue; }   // cross-origin = it loaded fine
            if (!rules) continue;
            for (const rule of rules) {
                if (rule.type !== CSSRule.IMPORT_RULE || rule.styleSheet !== null) continue;
                const url = twin(rule.href || "");
                dead++;
                if (!url || document.querySelector(`link[href="${CSS.escape(url)}"]`)) continue;
                const link = document.createElement("link");
                link.rel = "stylesheet";
                link.href = url;
                document.head.appendChild(link);
            }
        }
        if (dead) AQWE.count("cssRescue");
    } catch { /* the theme layer must never break the page */ }

    /* The Good banner's last line of defense. Its rule lives in a css
       module the page imports INSIDE live-theme, where none of the DOM
       scans can ever watch it die - and on Firefox's https variants it
       sometimes does, silently. Mechanism-independent heal: if the banner
       area computes to no image at all, load the module straight from the
       wdfiles mirror (the only host serving it as true text/css on both
       schemes) - it duplicates a healthy page's own rule at worst, so it
       can neither flash nor fight the cascade. Under EVIL the wiki's rule
       hides behind boot.js's !important override and its health can't be
       read at all - preload the module anyway, so switching to Good shows
       the banner in the same frame instead of after a fetch (or never,
       when the page's own import was dead). */
    const BANNER_CSS = "https://aqwwiki.wdfiles.com/css:banner/code/1";
    function healBanner() {
        try {
            if (document.querySelector(`link[href="${BANNER_CSS}"]`)) return;
            const cw = document.getElementById("container-wrap");
            const evil = html.dataset.aqweTheme === "evil";
            if (!evil && (!cw || getComputedStyle(cw).backgroundImage !== "none")) return;
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = BANNER_CSS;
            document.head.appendChild(link);
            if (!evil) AQWE.count("cssRescue");   // a real rescue, not a preload
        } catch { /* never break the page over a banner */ }
    }
    healBanner();


    /* ---------------- 2. Page anatomy ---------------- */

    const crumbs = [...document.querySelectorAll("#breadcrumbs a")].map((a) => a.textContent.trim());
    const isItemPage = crumbs[1] === "Items";
    // shop pages: wiki.css shrink-wraps the tab box to its table. Shop
    // crumbs read "AQWorlds Wiki > World > Shops" - same lesson as the
    // quest gate, never trust a fixed crumb position.
    if (crumbs.includes("Shops")) html.classList.add("aqwe-shops");
    const pageTitleEl = document.querySelector("#page-title");
    const pageContent = document.querySelector("#page-content");

    /* ---------------- 3. Ownership badges ---------------- */

    /* Ownership answers through the shared index (common.js): copies keyed
       by their stripped names, every trailing wiki suffix peeled and gated -
       (Legend) by the Member flag, type suffixes by the copy's API type,
       (Rare) by the copy's real name, currency suffixes never. The popup's
       search and goal math read the very same brain. */
    const ownedIdx = AQWE.ownedIndex(state.inventory && state.inventory.items);
    const ownedFor = (t) => ownedIdx.get(t);

    const BAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8V7a6 6 0 0 1 12 0v1"/><path d="M4 8h16l-1.3 12a2 2 0 0 1-2 1.8H7.3a2 2 0 0 1-2-1.8z"/></svg>';
    const BANK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h18M5 10V7l7-4 7 4v3M6 10v8M10 10v8M14 10v8M18 10v8M4 21h16"/></svg>';

    function badge(el, rec) {
        const inBank = rec.qi === 0;
        el.classList.add(inBank ? "aqwe-bank" : "aqwe-owned");
        const glyph = document.createElement("span");
        glyph.className = "aqwe-glyph";
        glyph.title = inBank
            ? (rec.qb > 1 ? `In your bank (x${rec.qb})` : "In your bank")
            : (rec.qi > 1 ? `In your inventory (x${rec.qi})` : "In your inventory");
        glyph.innerHTML = inBank ? BANK : BAG;
        el.appendChild(glyph);
    }

    const isTagHref = (href) => (href || "").includes("system:page-tags");
    if (ownedIdx.size && pageContent) {
        for (const link of pageContent.querySelectorAll("a[href^='/'], a[href*='aqwwiki.wikidot.com/']")) {
            if (link.closest("#breadcrumbs, .page-tags") || link.querySelector("img")) continue;
            if (isTagHref(link.getAttribute("href"))) continue; // tags are not ownable
            const rec = ownedFor(link.textContent);
            if (rec) badge(link, rec);
        }
        if (pageTitleEl && !location.pathname.includes("system:")) {
            const rec = ownedFor(pageTitleEl.textContent);
            if (rec) badge(pageTitleEl, rec);
        }
    }

    /* ---------------- 4. Farm Goal star (item pages only) ---------------- */

    if (isItemPage && pageTitleEl) {
        const name = pageTitleEl.childNodes[0]?.textContent.trim() || pageTitleEl.textContent.trim();
        const star = document.createElement("button");
        star.className = "aqwe-goal-star";
        star.type = "button";
        const isSet = () => state.goals.some((g) => g.url === location.pathname);
        const paint = () => {
            star.classList.toggle("set", isSet());
            star.title = isSet() ? "Remove from Farm Goals" : "Add to Farm Goals";
            star.textContent = isSet() ? "★" : "☆";
        };
        star.addEventListener("click", async () => {
            if (isSet()) {
                state.goals = state.goals.filter((g) => g.url !== location.pathname);
            } else {
                state.goals.push({ name, url: location.pathname, at: Date.now() });
                AQWE.count("goalAdd");
            }
            await AQWE.storage.set({ goals: state.goals });
            paint();
        });
        paint();
        pageTitleEl.appendChild(star);
    }

    /* ------- 5. Ownership panels: recipes AND quest requirements -------
       One builder, one brand: the same status icons, meter and quantities
       serve "Merge the following:" lists on item pages and every tab's
       "Items Required:" list on quest pages. */

    const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
    const MINUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><path d="M5 12h14"/></svg>';
    const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
    const COIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="3.6"/></svg>';
    // the quest-space icons: a clock for what only exists during the quest
    // (round face reads clean at 10px, nothing like the cross), a folded
    // page for what the wiki explains in its own note beneath
    const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3.1 1.9"/></svg>';
    const PAGE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l4.5 4.5V21H7z"/><path d="M14 3v4.5h4.5"/></svg>';
    // an empty ring: literally nothing inside - N/A's own shape, and
    // nothing like the bank minus
    const NONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="8.4"/></svg>';

    function matsFromList(ul) {
        const mats = [];
        for (const li of ul.children) {
            // a NORMAL material begins with its own link; a TEMPORARY quest
            // item begins with plain text ("Ice Cubes x1") and explains
            // itself in the nested lines beneath. The anchor must come from
            // the li's OWN line (nested lists removed): "Earth Elemental
            // Destroyed" dropped by "Earth Elemental (1)" defeats any
            // starts-with comparison against a nested monster link.
            const own = li.cloneNode(true);
            own.querySelectorAll("ul").forEach((u) => u.remove());
            const ownText = own.textContent.replace(/\s+/g, " ").trim();
            const a = own.querySelector("a[href^='/']");
            const isLinked = a && ownText.startsWith(a.textContent.trim().slice(0, 12));
            if (isLinked) {
                const name = a.textContent.trim();
                const qtyMatch = (li.textContent.match(/x\s*([\d,]+)/i) || [])[1];
                const need = qtyMatch ? parseInt(qtyMatch.replace(/,/g, ""), 10) : 1;
                const rec = ownedFor(name) || { qi: 0, qb: 0 };
                mats.push({ name, href: a.getAttribute("href"), need, qi: rec.qi, qb: rec.qb });
                continue;
            }
            // Gold is a real merge cost with no page and no balance we can
            // read - it gets its own row and stays out of the meter
            const gm = ownText.match(/^([\d,]+)\s+Gold$/i);
            if (gm) {
                mats.push({ name: "Gold", gold: true, need: parseInt(gm[1].replace(/,/g, ""), 10), qi: 0, qb: 0 });
                continue;
            }
            // a DECORATED linked material: the line carries a real link but
            // does not start with it - quest pages write unidentified items
            // as 'Unidentified 13: "The Contract of Nulgath" x1' with the
            // link on the quoted page name. The row keeps the wiki's words
            // around the link; ownership answers to the line's own names
            // (the full line, the part before the colon - that is the
            // in-game name - then the linked title).
            if (a && !/Dropped by/i.test(ownText)) {
                const full = ownText.replace(/\s*x\s*[\d,]+\s*$/i, "").trim();
                const label = a.textContent.trim();
                let before = "", after = "", past = false;
                for (const n of own.childNodes) {
                    if (!past && n.nodeType === 1 && n.matches && n.matches("a[href^='/']")) { past = true; continue; }
                    if (past) after += n.textContent || "";
                    else before += n.textContent || "";
                }
                before = before.replace(/\s+/g, " ").trimStart();
                after = after.replace(/\s*x\s*[\d,]+\s*$/i, "").replace(/\s+/g, " ").trimEnd();
                const qtyMatch = (li.textContent.match(/x\s*([\d,]+)/i) || [])[1];
                const need = qtyMatch ? parseInt(qtyMatch.replace(/,/g, ""), 10) : 1;
                let rec = { qi: 0, qb: 0 };
                for (const cand of [full, (full.split(":")[0] || "").trim(), label]) {
                    const r = cand && ownedFor(cand);
                    if (r) { rec = r; break; }
                }
                mats.push({ name: label, href: a.getAttribute("href"), need, qi: rec.qi, qb: rec.qb, before, after });
                continue;
            }
            // stacking notes are a property, not part of the name - they
            // move to the title's muted suffix
            const stacksM = ownText.match(/\(\s*Stacks up to\s*([\d,]+)[^)]*\)/i);
            const name = ownText.replace(/\(\s*Stacks up to[^)]*\)/i, " ")
                .replace(/Dropped by[\s\S]*/i, "")
                .replace(/x\s*[\d,]+\s*$/i, "")
                .replace(/\s+/g, " ").trim();
            if (!name) continue;
            // "Items Required: N/A" means the quest asks for nothing - the
            // panel still builds (every tab wears the same face), with one
            // quiet row saying so
            if (/^N\/A$/i.test(name)) {
                mats.push({ name: "N/A", na: true, need: 0, qi: 0, qb: 0 });
                continue;
            }
            // each nested line speaks for itself: "Dropped by <a>" lines
            // carry the monsters, anything else is the wiki's own words on
            // how the item is obtained ("Go to Screen 2")
            const ways = [], dropLinks = [];
            for (const li2 of li.querySelectorAll(":scope > ul > li")) {
                const as = [...li2.querySelectorAll("a[href^='/']")];
                if (as.length && /Dropped by/i.test(li2.textContent)) {
                    for (const d of as) dropLinks.push([d.textContent.trim(), d.getAttribute("href")]);
                } else if (as.length) {
                    // the note keeps ALL its words - "Click on the arrows
                    // around DragonPlane" stays a sentence, and DragonPlane
                    // stays a link inside it
                    const parts = [];
                    for (const n of li2.childNodes) {
                        if (n.nodeType === 1 && n.matches && n.matches("a[href^='/']")) {
                            parts.push(["a", n.textContent.trim(), n.getAttribute("href")]);
                        } else {
                            const t = (n.textContent || "").replace(/\s+/g, " ");
                            if (t.trim()) parts.push(["t", t]);
                        }
                    }
                    if (parts.length) ways.push({ k: "Note", parts });
                } else {
                    const t = li2.textContent.replace(/\s+/g, " ").trim();
                    if (t) ways.push({ k: "Note", text: t.slice(0, 90) });
                }
            }
            // "Dropped by" written inline in the item's own line still counts
            if (!dropLinks.length && !ways.length && /Dropped by/i.test(ownText)) {
                for (const d of own.querySelectorAll("a[href^='/']")) dropLinks.push([d.textContent.trim(), d.getAttribute("href")]);
            }
            const monsters = [];
            if (dropLinks.length) {
                ways.unshift({ k: "Drop", links: dropLinks, inline: 3, more: 0 });
                for (const [, h] of dropLinks) if (!monsters.includes(h)) monsters.push(h);
            }
            const qtyMatch = (li.textContent.match(/x\s*([\d,]+)/i) || [])[1];
            const need = qtyMatch ? parseInt(qtyMatch.replace(/,/g, ""), 10) : 1;
            // temporary items never reach the account inventory, so no
            // ownership lookup: a same-named real item would only lie here
            mats.push({ name, href: null, need, qi: 0, qb: 0, temp: true, ways, monsters, stacks: stacksM ? stacksM[1] : null });
        }
        return mats;
    }

    function buildPanel(mats, ul, title, unit, withSources, extra) {
        // each material weighs the same, so one x800 stack can't drown the
        // rest; banked copies count toward the meter exactly like Farm
        // Goals count them - the row's gold minus still says "in the bank".
        // Gold and temporary rows stay OUT of the math: neither a gold
        // balance nor a temp inventory is ever readable, and an unknowable
        // row must not hold the bar under 100. A recipe with NOTHING
        // trackable shows no meter at all - a 0% bar would be a verdict
        // we have no right to give.
        let sum = 0, tracked = 0;
        for (const m of mats) {
            if (m.gold || m.temp || m.na) continue;
            tracked++;
            sum += Math.min((m.qi + m.qb) / m.need, 1);
        }
        const pct = tracked ? Math.round((sum / tracked) * 100) : 0;

        // the head counts MATERIALS - an N/A row is the absence of one
        const matCount = mats.filter((m) => !m.na).length;
        const panel = document.createElement("div");
        panel.className = "aqwe-recipe";
        panel.innerHTML =
            `<div class="aqwe-recipe-head"><span>` +
            (matCount ? `<span class="aqwe-sub"> · ${matCount} ${unit}${matCount > 1 ? "s" : ""}</span>` : "") +
            (extra ? `<span class="aqwe-sub"> · </span>` : "") +
            `</span>` +
            (tracked ? `<span class="aqwe-meter"><span class="aqwe-bar"><span style="width:${pct}%"></span></span>${pct}%</span>` : "") +
            `</div>`;
        const headSpan = panel.querySelector(".aqwe-recipe-head > span");
        headSpan.prepend(title);
        if (extra) {
            // the wiki's own yield ("makes 30 Tainted Gems"), quietly
            const y = document.createElement("span");
            y.className = "aqwe-sub";
            y.textContent = extra;
            headSpan.appendChild(y);
        }
        for (const m of mats) {
            // Gold and temporary items: an icon instead of a verdict - the
            // row says what the quest will ask for without pretending to
            // know a balance or a temp inventory nobody can read. The
            // temporary nature reads as a quiet suffix on the title (chips
            // stay reserved for the eye-catching, actionable facts).
            if (m.gold || m.temp || m.na) {
                const row = document.createElement("div");
                row.className = "aqwe-recipe-row " + (m.gold ? "gold" : m.na ? "na" : "temp");
                const st = document.createElement("span");
                st.className = "aqwe-st " + (m.gold ? "gold" : m.na ? "na" : "temp");
                const dropTemp = m.temp && m.monsters && m.monsters.length;
                st.innerHTML = m.gold ? COIN : m.na ? NONE : dropTemp ? CLOCK : PAGE;
                st.title = m.gold ? "Gold can't be tracked"
                    : m.na ? "Nothing required"
                    : dropTemp ? "Temporary items can't be tracked"
                    : "See the note below";
                const name = document.createElement("span");
                name.textContent = m.name;
                // all-caps ink sits a pixel low in Segoe UI's box - the only
                // all-caps title we ever render gets an optical lift
                if (m.na) name.className = "aqwe-na-name";
                // only monster drops are truly Temporary Items - a note row
                // is an objective (walk somewhere, click something), so its
                // page icon and note speak for themselves
                const subText = (dropTemp ? " · Temporary Item" : "")
                    + (m.stacks ? ` · Stacks up to ${m.stacks}` : "");
                if (subText) {
                    const sub = document.createElement("span");
                    sub.className = "aqwe-mat-sub";
                    sub.textContent = subText;
                    name.appendChild(sub);
                }
                const chips = document.createElement("span");
                chips.className = "aqwe-kinds";
                const qty = document.createElement("span");
                qty.className = "aqwe-qty";
                // gold is an amount, a temp item is a count (x5 echoes the
                // wiki's own notation), and N/A carries no number at all
                qty.textContent = m.gold ? m.need.toLocaleString() : m.na ? "" : "x" + m.need.toLocaleString();
                row.append(st, name, chips, qty);
                panel.appendChild(row);
                if (m.ways && m.ways.length) sourceQueue.push({ row, chips, need: m.need, have: 0, ways: m.ways, monsters: m.monsters });
                continue;
            }
            const total = m.qi + m.qb;
            const row = document.createElement("div");
            row.className = "aqwe-recipe-row " + (m.qi >= m.need ? "ok" : total >= m.need ? "part" : "no");
            const st = document.createElement("span");
            st.className = "aqwe-st " + (m.qi >= m.need ? "ok" : total >= m.need ? "bank" : "no");
            st.innerHTML = m.qi >= m.need ? CHECK : total >= m.need ? MINUS : CROSS;
            st.title = m.qi >= m.need ? "Ready to merge"
                : total >= m.need ? "Withdraw from bank to merge"
                : "Not enough";
            // a decorated line keeps the wiki's own words around the link
            // ('Unidentified 13: "The Contract of Nulgath"'); the ownership
            // tint goes on the inner anchor, the glyph closes the title
            let link, tintEl;
            if (m.before !== undefined) {
                link = document.createElement("span");
                if (m.before) link.append(m.before);
                tintEl = document.createElement("a");
                tintEl.href = m.href;
                tintEl.textContent = m.name;
                link.appendChild(tintEl);
                if (m.after) link.append(m.after);
            } else {
                link = document.createElement(m.href ? "a" : "span");
                if (m.href) link.href = m.href;
                link.textContent = m.name;
                tintEl = link;
            }
            if (total > 0) {
                tintEl.classList.add(m.qi > 0 ? "aqwe-owned" : "aqwe-bank");
                const glyph = document.createElement("span");
                glyph.className = "aqwe-glyph";
                glyph.title = m.qi > 0 ? "In your inventory" : "In your bank";
                glyph.innerHTML = m.qi > 0 ? BAG : BANK;
                link.appendChild(glyph);
            }
            const chips = document.createElement("span");
            chips.className = "aqwe-kinds";
            const qty = document.createElement("span");
            qty.className = "aqwe-qty";
            qty.textContent = `${total.toLocaleString()} / ${m.need.toLocaleString()}`;
            row.append(st, link, chips, qty);
            panel.appendChild(row);
            if (withSources && m.href) sourceQueue.push({ row, chips, href: m.href, need: m.need, have: total });
        }
        ul.parentElement.insertBefore(panel, ul);
        ul.classList.add("aqwe-raw-recipe");
    }

    if (isItemPage && pageContent) {
        // resource pages phrase it "Merge the following to make 30 Tainted
        // Gems:" - the prefix is the gate, and the yield is worth showing
        const recipeLists = [];
        for (const li of pageContent.querySelectorAll("ul > li")) {
            const t = li.textContent.trim();
            if (/^Merge the following\b/i.test(t) && li.querySelector("ul")) {
                const ym = t.match(/^Merge the following to make ([^:\n]+):/i);
                recipeLists.push({ ul: li.querySelector("ul"), makes: ym ? ym[1].trim() : null });
            }
        }
        recipeLists.forEach(({ ul, makes }, idx) => {
            const mats = matsFromList(ul);
            if (!mats.length) return;
            buildPanel(mats, ul, recipeLists.length > 1 ? "Recipe " + (idx + 1) : "Recipe", "Material", true, makes);
        });
    }

    /* Quest pages: each tab is its own quest with its own requirements -
       every "Items Required:" list becomes the same ownership panel, so
       farming progress reads at a glance without leaving the quest. */
    if (crumbs.includes("Quests") && pageContent) {   // quests crumb as World » Quests
        for (const rs of [...pageContent.querySelectorAll("strong")].filter((el) => /^Items Required:?$/i.test(el.textContent.trim()))) {
            const scope = rs.closest("p") || rs.parentElement;
            let ul = null;
            for (let sib = scope && scope.nextElementSibling, i = 0; sib && i < 3; i++, sib = sib.nextElementSibling) {
                if (sib.tagName === "UL") { ul = sib; break; }
                if (sib.tagName === "P" && sib.querySelector("strong")) break;
            }
            if (!ul) continue;
            const mats = matsFromList(ul);
            if (mats.length) buildPanel(mats, ul, "Recipe", "Material", true);
        }
    }

    /* ---- Recipes v5: every way an item is obtained, in one glance ----
       Each material row grows a source block listing ALL its obtain ways in
       the fixed order Price > Drop > Quest > Merge > Gift, then Location
       last. Merge lines carry quantities (the two-branch view: reading
       NSOD you see Void Aura x200 inside Necrotic Sword's Blade). A Daily
       Quest / Weekly Quest chip sits by the name - read from the quest
       page's own note - and drop-rate chips exist ONLY when the material's
       wiki page states a rate. Results persist for a day, so a refresh
       paints every line instantly with zero fetches. */

    const SRC_V = 11, SRC_TTL = 24 * 3600e3, SRC_CAP = 400;   // bump on EVERY parser change - stale caches masked v5.1 entirely

    /* one open popover at a time; any outside click or scroll puts it away
       (fixed positioning would drift against a scrolling page) */
    document.addEventListener("click", (e) => {
        if (!e.target.closest(".aqwe-more-wrap")) {
            document.querySelectorAll(".aqwe-pop.open").forEach((p) => p.classList.remove("open"));
        }
    });
    addEventListener("scroll", () => {
        document.querySelectorAll(".aqwe-pop.open").forEach((p) => p.classList.remove("open"));
    }, { passive: true });

    function renderSources(item, data) {
        const { row, chips } = item;
        if (!row.isConnected || row.dataset.aqweSrc) return;
        row.dataset.aqweSrc = "1";
        if (data.cadence) {
            const c = document.createElement("span");
            c.className = "aqwe-kind quest";
            c.textContent = data.cadence === "weekly" ? "Weekly Quest" : "Daily Quest";
            chips.appendChild(c);
        }
        if (data.rate) {
            const rb = document.createElement("span");
            rb.className = "aqwe-rate";
            rb.textContent = data.rate + " drop";
            chips.appendChild(rb);
        }
        if (!data.ways.length) return;
        const src = document.createElement("div");
        src.className = "aqwe-src";
        const makeLine = (w, inlineN) => {
            const d = document.createElement("div");
            const k = document.createElement("span");
            k.className = "aqwe-src-kind k-" + w.k.toLowerCase();
            k.textContent = w.k;
            d.appendChild(k);
            // a parts line is a sentence with links living inside it
            // ("Click on the arrows around DragonPlane") - rendered in the
            // wiki's own order, nothing to demote
            if (w.parts) {
                for (const p of w.parts) {
                    if (p[0] === "a") {
                        const a = document.createElement("a");
                        a.href = p[2];
                        a.textContent = p[1];
                        d.appendChild(a);
                    } else {
                        const s = document.createElement("span");
                        s.className = "aqwe-src-plain";
                        s.textContent = p[1];
                        d.appendChild(s);
                    }
                }
                return d;
            }
            const links = w.links || [];
            const inline = Math.min(links.length, inlineN);
            links.slice(0, inline).forEach(([label, url, qty], i) => {
                if (i) d.append(" · ");
                if (url) {
                    const a = document.createElement("a");
                    a.href = url;
                    a.textContent = label;
                    d.appendChild(a);
                } else {
                    // pageless costs like "750,000 Gold" are CONTENT, not
                    // meta - they wear the links' ink, just without the link
                    const s = document.createElement("span");
                    s.className = "aqwe-src-plain";
                    s.textContent = label;
                    d.appendChild(s);
                }
                if (qty) d.append(" " + qty);   // plain text: the quantity stays quiet, like "+N more"
            });
            // the rest live one click away, in a card cut from the same cloth
            const hidden = links.slice(inline);
            const extra = hidden.length + (w.more || 0);
            if (extra > 0) {
                const wrap = document.createElement("span");
                wrap.className = "aqwe-more-wrap";
                const btn = document.createElement("a");
                btn.href = "#";
                btn.className = "aqwe-more";
                btn.textContent = `+${extra} more`;
                const pop = document.createElement("span");
                pop.className = "aqwe-pop";
                for (const [label, url, qty] of hidden) {
                    const line = document.createElement("span");
                    if (url) {
                        const a = document.createElement("a");
                        a.href = url;
                        a.textContent = label;
                        line.appendChild(a);
                    } else {
                        const s = document.createElement("span");
                        s.className = "aqwe-src-plain";
                        s.textContent = label;
                        line.appendChild(s);
                    }
                    if (qty) line.append(" " + qty);
                    pop.appendChild(line);
                }
                if (w.more) {
                    const note = document.createElement("span");
                    note.className = "aqwe-pop-note";
                    note.textContent = `and ${w.more} more on the page`;
                    pop.appendChild(note);
                }
                btn.addEventListener("click", (e) => {
                    e.preventDefault();
                    const wasOpen = pop.classList.contains("open");
                    document.querySelectorAll(".aqwe-pop.open").forEach((p) => p.classList.remove("open"));
                    if (!wasOpen) {
                        // fixed positioning at the button: no panel edge can
                        // clip it, and it flips up when the viewport runs out
                        const r = btn.getBoundingClientRect();
                        pop.classList.add("open");
                        const ph = pop.offsetHeight;
                        pop.style.left = Math.min(r.left, innerWidth - pop.offsetWidth - 12) + "px";
                        pop.style.top = (r.bottom + 6 + ph > innerHeight - 8 ? r.top - ph - 6 : r.bottom + 6) + "px";
                    }
                });
                wrap.append(btn, pop);
                d.append(" ", wrap);
            }
            if (w.text) {
                if (inline) d.append(" · ");
                // field values (a price, a note, a gifting NPC) are content
                // too - same ink as the links, only the meta stays muted
                const s = document.createElement("span");
                s.className = "aqwe-src-plain";
                s.textContent = w.text;
                d.appendChild(s);
            }
            // the visible answer to "how long will this take": the quest line
            // itself says it, quietly, from the tab's own reward count
            if (w.k === "Quest" && data.cadence && data.questYield && item.need > item.have) {
                const runs = Math.ceil((item.need - item.have) / data.questYield);
                const unit = data.cadence === "weekly" ? "week" : "day";
                d.append(` · ${runs} ${unit}${runs > 1 ? "s" : ""} left`);
            }
            return d;
        };
        const counts = data.ways.map((w) => Math.min((w.links || []).length, w.inline || (w.links || []).length));
        data.ways.forEach((w, i) => src.appendChild(makeLine(w, counts[i])));
        row.after(src);
        // ONE line each, dynamically: whatever wraps sheds links into its
        // popover until the line (with its +N more) fits - nothing hidden,
        // nothing folded mid-name
        data.ways.forEach((w, i) => {
            let d = src.children[i];
            let n = counts[i];
            let h = d.getBoundingClientRect().height;
            while (h > 26 && n > 1) {
                n--;
                const nd = makeLine(w, n);
                src.replaceChild(nd, d);
                d = nd;
                h = d.getBoundingClientRect().height;
            }
        });
    }

    /* One material page -> serializable obtain data (cache-friendly).
       Wikidot's field grammar is messier than it looks: several fields
       share one <p> separated by <br> ("Location: Ultra Dage <br>
       Price: N/A (Reward from the 'X' quest)"), long lists hide behind
       + Show collapsibles, and "Dropped by" lives inline in the price,
       in its own line, or as list items. Everything below reads a field
       as ITS OWN segment: the nodes after its <strong>, split into lines
       at <br>, ending at the next <strong>. */
    function parseMaterial(html) {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const content = doc.querySelector("#page-content");
        const ways = [];
        const data = { ways, cadence: null, rate: null, questHref: null };
        if (!content) return data;
        const text = content.textContent || "";
        const strongs = [...content.querySelectorAll("strong")];
        // keep up to 30 links (the rest of a 115-location dropdown stays a
        // count); `inline` says how many sit in the line itself - everything
        // beyond opens from the "+N more" popover
        const linkArr = (anchors, inline) => ({
            links: anchors.slice(0, 30).map((a) => [a.textContent.trim(), a.getAttribute("href")]),
            inline,
            more: Math.max(0, anchors.length - 30),
        });

        /* the field's own lines: text + anchors per <br>-separated line,
           stopping at the next field's <strong> */
        const segLines = (strongEl) => {
            const lines = [];
            if (!strongEl) return lines;
            let cur = { text: "", anchors: [] };
            const push = () => {
                if (cur.text.trim() || cur.anchors.length) lines.push({ text: cur.text.trim(), anchors: cur.anchors });
                cur = { text: "", anchors: [] };
            };
            for (let n = strongEl.nextSibling; n; n = n.nextSibling) {
                if (n.nodeType === 1 && n.tagName === "STRONG") break;
                if (n.nodeType === 1 && n.tagName === "BR") { push(); continue; }
                if (n.nodeType === 3) { cur.text += n.textContent; continue; }
                if (n.nodeType === 1) {
                    cur.text += n.textContent;
                    if (n.matches("a[href^='/']")) cur.anchors.push(n);
                    else cur.anchors.push(...n.querySelectorAll("a[href^='/']"));
                }
            }
            push();
            return lines;
        };
        /* the list belonging to a field, seeing through + Show collapsibles */
        const listAfter = (strongEl) => {
            const scope = strongEl && (strongEl.closest("p") || strongEl.parentElement);
            let sib = scope && scope.nextElementSibling;
            for (let i = 0; sib && i < 3; i++, sib = sib.nextElementSibling) {
                if (sib.tagName === "UL") return sib;
                if (sib.classList && sib.classList.contains("collapsible-block")) {
                    const ul = sib.querySelector(".collapsible-block-content ul");
                    if (ul) return ul;
                }
                if (sib.tagName === "P" && sib.querySelector("strong")) break;   // next field
            }
            return null;
        };

        /* a + Show dropdown whose FOLD LABEL is the field's heading - on
           heavy pages "Reward from the following quests:" is the folded
           text itself, with no <strong> anywhere. Fold labels pad their
           words with no-break spaces - collapse whitespace before matching. */
        const collapsibleByLabel = (re) => {
            const cb = [...content.querySelectorAll(".collapsible-block")].find((b) => {
                const f = b.querySelector(".collapsible-block-folded");
                return f && re.test(f.textContent.replace(/\s+/g, " "));
            });
            return cb ? cb.querySelector(".collapsible-block-content ul") : null;
        };

        // ---- The Price section IS the obtain section. Everything between
        // Price: and the next field - the inline lines AND the list under
        // it - carries the value, Dropped by, quest rewards and gifting.
        const priceS = strongs.find((el) => /^Price:/.test(el.textContent.trim()));
        // the list under the paragraph belongs to Price only when Price is
        // the paragraph's LAST field - otherwise the page's notes list
        // ("Stacks up to 3. Used to merge...") would masquerade as a price
        const priceP = priceS && (priceS.closest("p") || priceS.parentElement);
        const priceIsLast = priceS && priceP && [...priceP.querySelectorAll("strong")].pop() === priceS;
        const priceUl = priceIsLast ? listAfter(priceS) : null;
        const priceEntries = [
            ...segLines(priceS),
            ...(priceUl ? [...priceUl.children].map((li) => ({
                text: li.textContent.replace(/\s+/g, " ").trim(),
                anchors: [...li.querySelectorAll("a[href^='/']")],
                li,   // keeps the nesting readable for the quest branch
            })) : []),
        ];
        let priceVal = "";
        const dropAnchors = [], priceQuestAnchors = [];
        let giftText = null;
        let giftAnchors = null;
        for (const line of priceEntries) {
            if (!line.text) continue;
            if (/^(Stacks up to|Used (?:to|in)\b|Previously called|Also see)/i.test(line.text)) continue;   // notes, never prices
            if (/^(Merge the following|OR$)/i.test(line.text)) continue;   // the recipe list rides inside some price sections
            if (/Dropped by/i.test(line.text)) { dropAnchors.push(...line.anchors); continue; }
            if (/gifting|Friendship/i.test(line.text)) {
                // the NPCs are linked right in the line - "Mi · Yulgar" says
                // it all; the trailing Friendships link is the mechanic, not
                // a giver
                giftAnchors = line.anchors.filter((a) => !/friendship/i.test(a.textContent));
                giftText = line.text.slice(0, 90);
                continue;
            }
            // Quests under the price: a heading li nests the real list, and
            // within each quest line only the FIRST link is the quest - the
            // second is a variant parenthetical ((Mini King Klunk) and kin)
            if (/Reward from .{0,80}quest/i.test(line.text)) {
                const sub = line.li && line.li.querySelector(":scope > ul");
                if (sub) {
                    for (const li2 of sub.children) {
                        const a2 = li2.querySelector("a[href^='/']");
                        if (a2) priceQuestAnchors.push(a2);
                    }
                } else if (line.anchors[0]) {
                    priceQuestAnchors.push(line.anchors[0]);
                }
                continue;
            }
            if (!priceVal) priceVal = line.text.split("(")[0].trim();
        }

        // ---- Quest: the dedicated list (plain or behind + Show) wins with
        // its full count; otherwise whatever the price section linked
        let questWay = null;
        const rw = strongs.find((el) => /Reward from the following quest/i.test(el.textContent));
        const questUl = (rw && listAfter(rw)) || collapsibleByLabel(/Reward from the following quest/i);
        if (questUl) {
            const anchors = [...questUl.children].map((li) => li.querySelector("a")).filter(Boolean);
            if (anchors.length) {
                questWay = { k: "Quest", ...linkArr(anchors, 2) };
                data.questHref = anchors[0].getAttribute("href");
                data.questName = anchors[0].textContent.trim();
            }
        }
        if (!questWay && priceQuestAnchors.length) {
            questWay = { k: "Quest", ...linkArr(priceQuestAnchors, 2) };
            data.questHref = priceQuestAnchors[0].getAttribute("href");
            data.questName = priceQuestAnchors[0].textContent.trim();
        }

        // ---- Merge: EVERY recipe (pages offer alternatives joined by OR),
        // each with the quantities its components demand - the qty travels
        // as its own field so the UI can render it quietly
        const mergeWays = [];
        const mergeLis = [...content.querySelectorAll("ul > li")].filter((li) => /^Merge the following\b/i.test(li.textContent.trim()));
        mergeLis.forEach((li, i) => {
            const list = li.querySelector("ul");
            if (!list) return;
            const parts = [...list.querySelectorAll(":scope > li")].map((li2) => {
                const a = li2.querySelector("a");
                const q = (li2.textContent.match(/x\s*([\d,]+)/i) || [])[1];
                if (a) return [a.textContent.trim(), a.getAttribute("href"), q ? "x" + q : ""];
                // a linkless component is still a cost - "750,000 Gold"
                // has no page, but the merge will not happen without it
                const t = li2.textContent.replace(/\s+/g, " ").trim();
                return t ? [t.slice(0, 40), null, ""] : null;
            }).filter(Boolean);
            if (parts.length) {
                // two Merge lines simply read as the alternatives they are
                mergeWays.push({ k: "Merge", links: parts.slice(0, 30), inline: 4, more: Math.max(0, parts.length - 30) });
            }
        });

        const giftFallback = (text.match(/Reward from ([A-Z][\w' -]{2,25}?) for increasing your Friendship/) || [])[1];

        // ---- Location: the field's OWN lines only (the price line that
        // shares the paragraph can never leak in), each line's LAST anchor
        // is the place; list form (collapsible-aware) when the line is bare
        let locWay = null;
        const locS = strongs.find((el) => /^Locations?:/.test(el.textContent.trim()));
        if (locS) {
            let entryAnchors = segLines(locS).filter((l) => l.anchors.length).map((l) => l.anchors);
            if (!entryAnchors.length) {
                const ul = listAfter(locS) || collapsibleByLabel(/locations?:/i);
                if (ul) {
                    // a li may carry a NESTED list ("Alina's Wedding (Shop)"
                    // holding the actual places) - each nested li is its own
                    // entry, and the parent's own line stands only when it
                    // has no children
                    entryAnchors = [];
                    for (const li of ul.children) {
                        const sub = li.querySelector(":scope > ul");
                        if (sub) {
                            for (const li2 of sub.children) {
                                const a2 = [...li2.querySelectorAll("a[href^='/']")];
                                if (a2.length) entryAnchors.push(a2);
                            }
                        } else {
                            const a1 = [...li.querySelectorAll("a[href^='/']")];
                            if (a1.length) entryAnchors.push(a1);
                        }
                    }
                }
            }
            const seen = new Set(), places = [];
            for (const anchors of entryAnchors) {
                const place = anchors[anchors.length - 1];
                if (place && !seen.has(place.getAttribute("href"))) {
                    seen.add(place.getAttribute("href"));
                    places.push(place);
                }
            }
            if (places.length) locWay = { k: "Location", ...linkArr(places, 3) };
        }

        // ---- Drop rate: only what the wiki itself states, verbatim percent
        const rateM = text.match(/(\d+(?:\.\d+)?\s*%)[^.\n]{0,40}\bdrop/i) || text.match(/\bdrop rate[^.\n]{0,30}?(\d+(?:\.\d+)?\s*%)/i);
        if (rateM) data.rate = rateM[1].replace(/\s+/g, "");

        // The fixed order: Price > Drop > Quest > Merge > Gift, Location last.
        // A real price always shows; N/A only when it is the whole story.
        const hasGift = (giftAnchors && giftAnchors.length) || giftText || giftFallback;
        const hasOther = dropAnchors.length || questWay || mergeWays.length || hasGift;
        if (priceVal && (/\d/.test(priceVal) || !hasOther)) ways.push({ k: "Price", text: priceVal.slice(0, 40) });
        if (dropAnchors.length) ways.push({ k: "Drop", ...linkArr(dropAnchors, 3) });
        if (questWay) ways.push(questWay);
        ways.push(...mergeWays);
        if (giftAnchors && giftAnchors.length) ways.push({ k: "Gift", ...linkArr(giftAnchors, 3) });
        else if (hasGift) ways.push({ k: "Gift", text: (giftFallback || giftText.replace(/^Reward from\s*/i, "")).slice(0, 80) });
        if (locWay) ways.push(locWay);
        return data;
    }

    /* Sources load ON SIGHT, not on page load. The old fixed budget (20
       fetches, front of the queue first) starved every deep material on
       mega quest pages - Artix alone lists 165, so anything past the first
       tabs never learned its sources. Now every row waits in an
       IntersectionObserver and fetches only when the user can actually see
       it (hidden tabs never fire; opening one does). Wikidot serves at
       most what gets read, cache hits paint just ahead of the eye, and
       the one-line fitter finally measures rows that are really visible. */
    async function startSourceQueue() {
        const store = (await AQWE.storage.get({ recipeSrc: {} })).recipeSrc;
        const now = Date.now();

        let saveTimer = 0;
        const saveSoon = () => {   // batch the store writes behind the fetches
            clearTimeout(saveTimer);
            saveTimer = setTimeout(() => {
                const keys = Object.keys(store);
                if (keys.length > SRC_CAP) {
                    keys.sort((a, b) => store[a].at - store[b].at);
                    for (const k of keys.slice(0, keys.length - SRC_CAP)) delete store[k];
                }
                AQWE.storage.set({ recipeSrc: store });
            }, 2000);
        };

        const fetchText = async (href) => {
            const res = await fetch(location.origin + href, { credentials: "omit" });
            if (!res.ok && res.status !== 404) throw new Error("HTTP " + res.status);
            return res.text();
        };

        /* The quest's own page knows its cadence ("once per week"), but
           multi-quest pages hold MANY quests in tabs - only the note inside
           THIS quest's tab (matched by name; tab panes pair with nav labels
           in document order, even across wikidot's colliding tab ids) plus
           the page's intro above the tabs may speak for it. No match, no chip. */
        const addCadence = async (data, matName) => {
            try {
                const qdoc = new DOMParser().parseFromString(await fetchText(data.questHref), "text/html");
                const qc = qdoc.querySelector("#page-content") || qdoc.body;
                const navs = [...qc.querySelectorAll(".yui-nav a")];
                let scopeText = null;
                if (!navs.length) {
                    scopeText = qc.textContent;   // single-quest page
                } else if (data.questName) {
                    const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
                    const panes = [...qc.querySelectorAll("[id^='wiki-tab-']")].filter((el) => /^wiki-tab-\d+-\d+$/.test(el.id));
                    const i = navs.findIndex((a) => norm(a.textContent) === norm(data.questName));
                    if (i >= 0 && panes[i]) {
                        let pre = "";
                        for (const child of qc.children) {
                            if (child.classList && (child.classList.contains("yui-navset") || child.querySelector(".yui-navset"))) break;
                            pre += " " + child.textContent;
                        }
                        scopeText = pre + " " + panes[i].textContent;
                    }
                }
                if (scopeText) {
                    const qt = scopeText.replace(/\s+/g, " ");
                    if (/once (?:per|a) week/i.test(qt)) data.cadence = "weekly";
                    else if (/once (?:per|a) day/i.test(qt)) data.cadence = "daily";
                    // the tab's rewards say how many per completion
                    // ("Items: Dage the Evil Insignia x5") - that
                    // feeds the "N runs left for you" math
                    if (data.cadence && matName) {
                        const esc = matName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                        const y = qt.match(new RegExp(esc + "\\s*x\\s*(\\d+)", "i"));
                        if (y) data.questYield = parseInt(y[1], 10);
                    }
                }
            } catch { /* the material still renders */ }
        };

        /* one parse per page, shared by every row that needs it: the cache
           answers first, then any fetch already in the air, then the network */
        const inflight = new Map();
        const parsed = (href, matName) => {
            const e = store[href];
            if (e && e.v === SRC_V && now - e.at < SRC_TTL) return Promise.resolve(e.data);
            if (inflight.has(href)) return inflight.get(href);
            const p = (async () => {
                const data = parseMaterial(await fetchText(href));
                if (data.questHref && !data.cadence) await addCadence(data, matName);
                delete data.questHref;
                delete data.questName;
                store[href] = { v: SRC_V, at: Date.now(), data };
                saveSoon();
                return data;
            })();
            inflight.set(href, p);
            return p;
        };

        // four lanes, same as ever - enough to paint a recipe in a couple
        // of round trips without leaning on wikidot
        const tasks = [];
        let active = 0;
        const pump = () => {
            while (active < 4 && tasks.length) {
                active++;
                // failures stay silent for the reader but count for us: a
                // srcFail spike in telemetry means the wiki's markup moved
                tasks.shift()().catch(() => { AQWE.count("srcFail"); }).then(() => { active--; pump(); });
            }
        };
        const run = (item) => {
            tasks.push(async () => {
                if (item.href) {
                    const matName = ((item.row.querySelector("a") || {}).textContent || "").trim();
                    renderSources(item, await parsed(item.href, matName));
                } else {
                    // temporary item: its ways came straight from the quest
                    // list; the monsters' own pages say where to farm them
                    const data = { ways: item.ways.slice(), cadence: null, rate: null };
                    const seen = new Set(), places = [];
                    for (const h of item.monsters || []) {
                        try {
                            const lw = ((await parsed(h)).ways || []).find((w) => w.k === "Location");
                            for (const l of (lw && lw.links) || []) {
                                if (!seen.has(l[1])) { seen.add(l[1]); places.push(l); }
                            }
                        } catch { /* the drop line stands on its own */ }
                    }
                    if (places.length) data.ways.push({ k: "Location", links: places.slice(0, 30), inline: 3, more: Math.max(0, places.length - 30) });
                    renderSources(item, data);
                }
            });
            pump();
        };

        const rowItems = new Map();   // row element -> its queued items
        const io = ("IntersectionObserver" in window)
            ? new IntersectionObserver((entries) => {
                for (const en of entries) {
                    if (!en.isIntersecting) continue;
                    io.unobserve(en.target);
                    for (const it of rowItems.get(en.target) || []) run(it);
                }
            }, { rootMargin: "300px" })   // start a touch early - lines land before the eye does
            : null;
        for (const item of sourceQueue) {
            if (!io) { run(item); continue; }
            if (!rowItems.has(item.row)) rowItems.set(item.row, []);
            rowItems.get(item.row).push(item);
            io.observe(item.row);
        }
    }

    if (sourceQueue.length) {
        if ("requestIdleCallback" in window) requestIdleCallback(() => startSourceQueue(), { timeout: 1500 });
        else setTimeout(startSourceQueue, 400);
    }

    /* ---------------- 6. Hover previews (shared engine, same-origin fetch) ---------------- */

    const ownedLookup = (title) => {
        const r = ownedFor(title);
        return r ? (r.qi > 0 ? "inv" : "bank") : null;
    };
    const hover = AQWEHover(state.hoverMode, async (url) => {
        const res = await fetch(url, { credentials: "omit" });
        // 404 still carries the "doesn't exist" body the year-retry needs
        if (!res.ok && res.status !== 404) throw new Error("HTTP " + res.status);
        return res.text();
    }, ownedLookup);
    hover.attach((a) => {
        if (!pageContent || !pageContent.contains(a)) return null;
        const href = a.getAttribute("href") || "";
        if (!href.startsWith("/") || href.includes(":")) return null;
        return location.origin + href;
    });

    /* ---------------- 7. Live settings ---------------- */

    AQWE.api.storage.onChanged.addListener((changes, area) => {
        if (area !== "local") return;
        if (changes.theme) {
            html.dataset.aqweTheme = changes.theme.newValue;
            try { localStorage.setItem("aqwe-theme", changes.theme.newValue); } catch { }   // boot.js pre-paint mirror
            // leaving Evil uncovers the wiki's own banner - make sure it exists
            if (changes.theme.newValue === "good") healBanner();
        }
        if (changes.hoverMode) hover.setMode(changes.hoverMode.newValue);
        if (changes.goals) state.goals = changes.goals.newValue || [];
    });
})();


}

function accountMain() {
"use strict";
/* ===== src/common.js ===== */
/* AQW Wiki Enhanced - shared helpers (content scripts + popup) */
"use strict";

const AQWE = (() => {
    const api = AQWE_API;

    const TYPE_SUFFIX_RE = /\s*\((Class|Armor|Helm|Cape|Weapon|Pet|Battle Pet|Misc|Necklace|Ground|Sword|Dagger|Axe|Mace|Polearm|Staff|Wand|Bow|Gun|HandGun|Rifle|Whip|Gauntlet|House|House Item|Floor Item|Wall Item|Quest Item|Item|Resource|Note|Boost|0 AC|AC|Non-AC|Legend|Non-Legend|Member|Merge|Rare|Special Offer|Special|Permanent|Temporary|Free Player|Quest|Infinity|VIP|Monster|Skill|Enhancement)\)\s*$/i;

    /** Normalize an item name for cross-source matching (wiki <-> inventory).
        HOT PATH: the Armory and the wiki layer key thousands of names, and
        NFKC is by far the most expensive step - pure-ASCII names (nearly
        all of them) skip it and the non-ASCII quote/dash repairs entirely. */
    function normalizeName(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            // escapes, never literal unicode in regex source: a mis-decoded
            // load (any non-UTF-8 embedding) turns literals into broken ranges
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        s = s.replace(/`/g, "'");
        // wiki names stack suffixes ("BladeMaster (Class) (0 AC)") - peel
        // until none remain, or the second one blocks the match
        let prev;
        do { prev = s; s = s.replace(TYPE_SUFFIX_RE, ""); } while (s !== prev);
        return s
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    /** Item name -> aqwwiki slug. Wikidot's own rules, in order:
        accented letters TRANSLITERATE ("Cocar da Legião" is cocar-da-legiao,
        "Dançarinos" keeps its c) - then every run of anything else becomes a
        single hyphen, so "(Un)Lucky Cat Hoodie" stays un-lucky-cat-hoodie. */
    function nameToSlug(name) {
        let s = String(name || "").toLowerCase();
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        }
        return s
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    /* A tab that outlives an extension reload keeps its old content script,
       and every API call from it rejects with "Extension context invalidated".
       Nothing useful can happen in that orphan - fail silent: get() answers
       with the caller's own defaults, set() and send() become no-ops. */
    /** normalizeName WITHOUT the type-suffix strip - for items whose real
        in-game name carries the parenthetical, like "Shadow Orb (Rare)". */
    function normalizeFull(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        return s.replace(/`/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
    }

    /** The ownership index: your inventory's copies, resolvable against the
        wiki's decorated names. One brain for the wiki layer, the popup
        search and the goal math.

        The wiki writes variant suffixes after a name (and stacks them:
        "BladeMaster (Class) (0 AC)"); the game's own names carry at most
        (Rare). Every trailing parenthetical is peeled and answered:
        - (Legend) needs a Legend-tagged copy (the API's Member flag);
          (Non-Legend) and (Free Player) need an untagged one.
        - (AC) and (0 AC) need an untagged copy ONLY when the name also
          has a (Legend) page (the shipped AQWE_LEGEND_PAGES set): there
          the Legend copy lights the Legend page and the price pages stay
          honestly dark - the ShadowFire pair. Where no Legend page
          exists, the pair is split by PRICE alone (DoomKnight (AC) and
          (0 AC) - ex-member classes carry the flag with no Legend page
          to catch it), so the flag says nothing and everything lights.
          (Non-AC) means bought with gold and CAN itself be Legend, so it
          never gates.
        - type suffixes ((Sword), (Pet), (Misc)...) answer to the copy's
          own API type - a copy has exactly one type, so this gate is
          safe. One API quirk: a literal "Misc" type ALWAYS means a
          Ground item, so the (Ground) gate accepts it and the (Misc)
          gate does not.
        - (Rare) matches only copies actually NAMED with it, and a bare
          link never lights because of a (Rare)-named copy.
        - numbered page variants ((1), (2)) all match: the inventory sees
          one name for both.
        - anything else ((Special), (Merge), (Quest)...) is wiki-side
          bookkeeping the inventory cannot see - no gating, any copy
          lights it (Blood Ancient (AC) and (Merge) both light from one
          Legend-tagged copy: no Legend page exists, and which variant
          you bought is unknowable, so the name match wins).
        A bare, suffix-free link carries no variant information at all: any
        non-(Rare) copy lights it. Spacing around "+" is ignored on both
        sides: the wiki spells the same item "Hat+ Locks" on its page and
        "Hat + Locks" in lists. */
    const WEAPON_TYPES = ["Sword", "Axe", "Gauntlet", "Dagger", "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand"];
    const TYPE_GATES = {};
    for (const t of [...WEAPON_TYPES, "Class", "Armor", "Helm", "Cape", "Pet", "Necklace", "Ground", "House", "Resource", "Note"]) {
        TYPE_GATES[t.toLowerCase()] = new Set([t]);
    }
    TYPE_GATES["battle pet"] = new Set(["Pet"]);
    TYPE_GATES["gun"] = new Set(["Gun", "HandGun", "Rifle"]);
    TYPE_GATES["weapon"] = new Set(WEAPON_TYPES);
    // API law, verified against a live inventory: a literal "Misc" type from
    // the API is ALWAYS a Ground item - the Misc category's real members
    // (Note, Resource, Item, Quest Item, Boost, Enhancement) each report
    // their own type string. House pieces report exactly House, Floor
    // Item or Wall Item.
    TYPE_GATES["misc"] = new Set(["Item", "Quest Item", "Resource", "Note", "Boost", "Enhancement"]);
    TYPE_GATES["item"] = TYPE_GATES["misc"];
    TYPE_GATES["ground"] = new Set(["Ground", "Misc"]);
    TYPE_GATES["house"] = new Set(["House"]);
    TYPE_GATES["house item"] = new Set(["Floor Item", "Wall Item", "House"]);
    TYPE_GATES["floor item"] = new Set(["Floor Item"]);
    TYPE_GATES["wall item"] = new Set(["Wall Item"]);

    function ownedIndex(items) {
        const tighten = (s) => s.replace(/\s*\+\s*/g, "+");
        const keyOf = (s) => tighten(normalizeName(String(s || "").replace(/\s*\(\d+\)\s*$/, "")));
        const map = new Map();
        for (const it of items || []) {
            const raw = String(it.n || "").replace(/\s+x\d+$/i, "");
            const key = keyOf(raw);
            const full = tighten(normalizeFull(raw));
            let entry = map.get(key);
            if (!entry) { entry = []; map.set(key, entry); }
            let c = entry.find((x) => x.full === full && x.t === it.t && x.m === !!it.m);
            if (!c) {
                c = { full, t: it.t || "", m: !!it.m, rare: /\(rare\)$/.test(full), qi: 0, qb: 0 };
                entry.push(c);
            }
            if (it.b) c.qb += it.q; else c.qi += it.q;
        }
        const legendSet = (typeof AQWE_LEGEND_PAGES !== "undefined" && AQWE_LEGEND_PAGES)
            ? new Set(AQWE_LEGEND_PAGES.split("|")) : null;
        function get(rawText) {
            const key = keyOf(rawText);
            const entry = map.get(key);
            if (!entry) return null;
            let full = tighten(normalizeFull(rawText));
            const sfxs = [];
            let m;
            while ((m = full.match(/\s*\(([^()]+)\)$/))) {
                full = full.slice(0, m.index);
                sfxs.push(m[1].trim());
            }
            const wantsRare = sfxs.includes("rare");
            let copies = entry.filter((c) => c.rare === wantsRare);
            for (const sfx of sfxs) {
                if (sfx === "legend") copies = copies.filter((c) => c.m);
                else if (sfx === "non-legend" || sfx === "free player") copies = copies.filter((c) => !c.m);
                else if (sfx === "ac" || sfx === "0 ac") {
                    // the flag arbitrates only when a Legend page exists to
                    // catch the Legend copy; a price pair alone says
                    // nothing about the lock
                    if (legendSet && legendSet.has(key)) copies = copies.filter((c) => !c.m);
                } else if (TYPE_GATES[sfx]) {
                    const ok = TYPE_GATES[sfx];
                    copies = copies.filter((c) => ok.has(c.t));
                }
            }
            if (!copies.length) return null;
            let qi = 0, qb = 0;
            for (const c of copies) { qi += c.qi; qb += c.qb; }
            return { qi, qb };
        }
        return { size: map.size, get };
    }

    const storage = {
        get: (keys) => api.storage.local.get(keys).catch(() =>
            (keys && typeof keys === "object" && !Array.isArray(keys)) ? { ...keys } : {}),
        set: (obj) => api.storage.local.set(obj).catch(() => {}),
    };

    const send = (msg) => api.runtime.sendMessage(msg).catch(() => ({ ok: false, error: "No response" }));
    const assetUrl = (path) => api.runtime.getURL(path);

    /* Telemetry counters (docs/TELEMETRY.md): numbers only, ever. count()
       buffers increments and flushes once things go quiet, so a hover
       spree costs one storage write, not thirty. Whether anything ever
       LEAVES the machine is decided elsewhere: the background sends the
       week's counters only when the user said yes AND a TELEMETRY_URL is
       configured. Counting locally is free and always safe. */
    let tmBuffer = null, tmTimer = 0;
    function count(key, n = 1) {
        if (!tmBuffer) tmBuffer = {};
        tmBuffer[key] = (tmBuffer[key] || 0) + n;
        clearTimeout(tmTimer);
        tmTimer = setTimeout(async () => {
            const buf = tmBuffer;
            tmBuffer = null;
            const st = await storage.get({ tmCounts: {} });
            for (const k of Object.keys(buf)) st.tmCounts[k] = (st.tmCounts[k] || 0) + buf[k];
            storage.set({ tmCounts: st.tmCounts });
        }, 1500);
    }

    return { api, normalizeName, normalizeFull, nameToSlug, ownedIndex, storage, send, assetUrl, count };
})();


/* ===== src/content/account.js ===== */
/* AQW Wiki Enhanced - account.aq.com companion.
   Whenever the user is on the account site (so the session is certainly alive),
   ask the background to refresh the inventory. No buttons, no UI.

   If the background cannot see the session - incognito windows keep their
   cookies away from the worker - this page can: a content-script fetch runs
   with the page's own cookie jar. So on failure we sync from here (same
   keyset pagination) and hand the rows to the background to store. The
   background can also ask us directly (SYNC_HERE) when the popup's refresh
   fails, so an already-open account tab syncs without any page opening. */
"use strict";

async function aqweSelfSync() {
    try {
        const fetchPage = async (params) => {
            const r = await fetch(`https://account.aq.com/myapi/inventory/InventoryData?${params}&_=${Date.now()}`, {
                credentials: "include",
                headers: {
                    "accept": "application/json, text/javascript, */*; q=0.01",
                    "x-requested-with": "XMLHttpRequest",
                },
            });
            if (!r.ok) throw new Error("HTTP " + r.status);
            const json = await r.json();
            if (!json || !Array.isArray(json.data)) throw new Error("Not logged in");
            return json;
        };
        const sortId = encodeURIComponent('[{"selector":"ID","desc":false}]');
        const first = await fetchPage(`skip=0&take=500&requireTotalCount=true&sort=${sortId}`);
        const total = first.totalCount ?? first.data.length;
        const rows = [...first.data];
        let lastId = rows.length ? rows[rows.length - 1].ID : 0;
        let guard = 0;
        while (rows.length < total && guard++ < 80) {
            const filter = encodeURIComponent(`[["ID",">",${lastId}]]`);
            const page = await fetchPage(`skip=0&take=500&sort=${sortId}&filter=${filter}`);
            if (!page.data.length) break;
            rows.push(...page.data);
            lastId = page.data[page.data.length - 1].ID;
        }
        const res = await AQWE.send({ type: "STORE_INVENTORY", rows, total });
        return !!(res && res.ok);
    } catch {
        return false;   // not logged in here either - the popup copy says what to do
    }
}

AQWE.api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "SYNC_HERE") {
        aqweSelfSync().then((ok) => sendResponse({ ok }));
        return true;
    }
});

(async () => {
    const res = await AQWE.send({ type: "SYNC_NOW" }).catch(() => null);
    if (res && res.ok) return;
    const ok = await aqweSelfSync();
    // If this page was opened quietly by the extension and there is no
    // session to read, a human has to log in - ask for the spotlight.
    if (!ok) AQWE.send({ type: "LOGIN_NEEDED" });
})();


}

function accountHover() {
"use strict";
/* ===== src/common.js ===== */
/* AQW Wiki Enhanced - shared helpers (content scripts + popup) */
"use strict";

const AQWE = (() => {
    const api = AQWE_API;

    const TYPE_SUFFIX_RE = /\s*\((Class|Armor|Helm|Cape|Weapon|Pet|Battle Pet|Misc|Necklace|Ground|Sword|Dagger|Axe|Mace|Polearm|Staff|Wand|Bow|Gun|HandGun|Rifle|Whip|Gauntlet|House|House Item|Floor Item|Wall Item|Quest Item|Item|Resource|Note|Boost|0 AC|AC|Non-AC|Legend|Non-Legend|Member|Merge|Rare|Special Offer|Special|Permanent|Temporary|Free Player|Quest|Infinity|VIP|Monster|Skill|Enhancement)\)\s*$/i;

    /** Normalize an item name for cross-source matching (wiki <-> inventory).
        HOT PATH: the Armory and the wiki layer key thousands of names, and
        NFKC is by far the most expensive step - pure-ASCII names (nearly
        all of them) skip it and the non-ASCII quote/dash repairs entirely. */
    function normalizeName(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            // escapes, never literal unicode in regex source: a mis-decoded
            // load (any non-UTF-8 embedding) turns literals into broken ranges
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        s = s.replace(/`/g, "'");
        // wiki names stack suffixes ("BladeMaster (Class) (0 AC)") - peel
        // until none remain, or the second one blocks the match
        let prev;
        do { prev = s; s = s.replace(TYPE_SUFFIX_RE, ""); } while (s !== prev);
        return s
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    /** Item name -> aqwwiki slug. Wikidot's own rules, in order:
        accented letters TRANSLITERATE ("Cocar da Legião" is cocar-da-legiao,
        "Dançarinos" keeps its c) - then every run of anything else becomes a
        single hyphen, so "(Un)Lucky Cat Hoodie" stays un-lucky-cat-hoodie. */
    function nameToSlug(name) {
        let s = String(name || "").toLowerCase();
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        }
        return s
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    /* A tab that outlives an extension reload keeps its old content script,
       and every API call from it rejects with "Extension context invalidated".
       Nothing useful can happen in that orphan - fail silent: get() answers
       with the caller's own defaults, set() and send() become no-ops. */
    /** normalizeName WITHOUT the type-suffix strip - for items whose real
        in-game name carries the parenthetical, like "Shadow Orb (Rare)". */
    function normalizeFull(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        return s.replace(/`/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
    }

    /** The ownership index: your inventory's copies, resolvable against the
        wiki's decorated names. One brain for the wiki layer, the popup
        search and the goal math.

        The wiki writes variant suffixes after a name (and stacks them:
        "BladeMaster (Class) (0 AC)"); the game's own names carry at most
        (Rare). Every trailing parenthetical is peeled and answered:
        - (Legend) needs a Legend-tagged copy (the API's Member flag);
          (Non-Legend) and (Free Player) need an untagged one.
        - (AC) and (0 AC) need an untagged copy ONLY when the name also
          has a (Legend) page (the shipped AQWE_LEGEND_PAGES set): there
          the Legend copy lights the Legend page and the price pages stay
          honestly dark - the ShadowFire pair. Where no Legend page
          exists, the pair is split by PRICE alone (DoomKnight (AC) and
          (0 AC) - ex-member classes carry the flag with no Legend page
          to catch it), so the flag says nothing and everything lights.
          (Non-AC) means bought with gold and CAN itself be Legend, so it
          never gates.
        - type suffixes ((Sword), (Pet), (Misc)...) answer to the copy's
          own API type - a copy has exactly one type, so this gate is
          safe. One API quirk: a literal "Misc" type ALWAYS means a
          Ground item, so the (Ground) gate accepts it and the (Misc)
          gate does not.
        - (Rare) matches only copies actually NAMED with it, and a bare
          link never lights because of a (Rare)-named copy.
        - numbered page variants ((1), (2)) all match: the inventory sees
          one name for both.
        - anything else ((Special), (Merge), (Quest)...) is wiki-side
          bookkeeping the inventory cannot see - no gating, any copy
          lights it (Blood Ancient (AC) and (Merge) both light from one
          Legend-tagged copy: no Legend page exists, and which variant
          you bought is unknowable, so the name match wins).
        A bare, suffix-free link carries no variant information at all: any
        non-(Rare) copy lights it. Spacing around "+" is ignored on both
        sides: the wiki spells the same item "Hat+ Locks" on its page and
        "Hat + Locks" in lists. */
    const WEAPON_TYPES = ["Sword", "Axe", "Gauntlet", "Dagger", "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand"];
    const TYPE_GATES = {};
    for (const t of [...WEAPON_TYPES, "Class", "Armor", "Helm", "Cape", "Pet", "Necklace", "Ground", "House", "Resource", "Note"]) {
        TYPE_GATES[t.toLowerCase()] = new Set([t]);
    }
    TYPE_GATES["battle pet"] = new Set(["Pet"]);
    TYPE_GATES["gun"] = new Set(["Gun", "HandGun", "Rifle"]);
    TYPE_GATES["weapon"] = new Set(WEAPON_TYPES);
    // API law, verified against a live inventory: a literal "Misc" type from
    // the API is ALWAYS a Ground item - the Misc category's real members
    // (Note, Resource, Item, Quest Item, Boost, Enhancement) each report
    // their own type string. House pieces report exactly House, Floor
    // Item or Wall Item.
    TYPE_GATES["misc"] = new Set(["Item", "Quest Item", "Resource", "Note", "Boost", "Enhancement"]);
    TYPE_GATES["item"] = TYPE_GATES["misc"];
    TYPE_GATES["ground"] = new Set(["Ground", "Misc"]);
    TYPE_GATES["house"] = new Set(["House"]);
    TYPE_GATES["house item"] = new Set(["Floor Item", "Wall Item", "House"]);
    TYPE_GATES["floor item"] = new Set(["Floor Item"]);
    TYPE_GATES["wall item"] = new Set(["Wall Item"]);

    function ownedIndex(items) {
        const tighten = (s) => s.replace(/\s*\+\s*/g, "+");
        const keyOf = (s) => tighten(normalizeName(String(s || "").replace(/\s*\(\d+\)\s*$/, "")));
        const map = new Map();
        for (const it of items || []) {
            const raw = String(it.n || "").replace(/\s+x\d+$/i, "");
            const key = keyOf(raw);
            const full = tighten(normalizeFull(raw));
            let entry = map.get(key);
            if (!entry) { entry = []; map.set(key, entry); }
            let c = entry.find((x) => x.full === full && x.t === it.t && x.m === !!it.m);
            if (!c) {
                c = { full, t: it.t || "", m: !!it.m, rare: /\(rare\)$/.test(full), qi: 0, qb: 0 };
                entry.push(c);
            }
            if (it.b) c.qb += it.q; else c.qi += it.q;
        }
        const legendSet = (typeof AQWE_LEGEND_PAGES !== "undefined" && AQWE_LEGEND_PAGES)
            ? new Set(AQWE_LEGEND_PAGES.split("|")) : null;
        function get(rawText) {
            const key = keyOf(rawText);
            const entry = map.get(key);
            if (!entry) return null;
            let full = tighten(normalizeFull(rawText));
            const sfxs = [];
            let m;
            while ((m = full.match(/\s*\(([^()]+)\)$/))) {
                full = full.slice(0, m.index);
                sfxs.push(m[1].trim());
            }
            const wantsRare = sfxs.includes("rare");
            let copies = entry.filter((c) => c.rare === wantsRare);
            for (const sfx of sfxs) {
                if (sfx === "legend") copies = copies.filter((c) => c.m);
                else if (sfx === "non-legend" || sfx === "free player") copies = copies.filter((c) => !c.m);
                else if (sfx === "ac" || sfx === "0 ac") {
                    // the flag arbitrates only when a Legend page exists to
                    // catch the Legend copy; a price pair alone says
                    // nothing about the lock
                    if (legendSet && legendSet.has(key)) copies = copies.filter((c) => !c.m);
                } else if (TYPE_GATES[sfx]) {
                    const ok = TYPE_GATES[sfx];
                    copies = copies.filter((c) => ok.has(c.t));
                }
            }
            if (!copies.length) return null;
            let qi = 0, qb = 0;
            for (const c of copies) { qi += c.qi; qb += c.qb; }
            return { qi, qb };
        }
        return { size: map.size, get };
    }

    const storage = {
        get: (keys) => api.storage.local.get(keys).catch(() =>
            (keys && typeof keys === "object" && !Array.isArray(keys)) ? { ...keys } : {}),
        set: (obj) => api.storage.local.set(obj).catch(() => {}),
    };

    const send = (msg) => api.runtime.sendMessage(msg).catch(() => ({ ok: false, error: "No response" }));
    const assetUrl = (path) => api.runtime.getURL(path);

    /* Telemetry counters (docs/TELEMETRY.md): numbers only, ever. count()
       buffers increments and flushes once things go quiet, so a hover
       spree costs one storage write, not thirty. Whether anything ever
       LEAVES the machine is decided elsewhere: the background sends the
       week's counters only when the user said yes AND a TELEMETRY_URL is
       configured. Counting locally is free and always safe. */
    let tmBuffer = null, tmTimer = 0;
    function count(key, n = 1) {
        if (!tmBuffer) tmBuffer = {};
        tmBuffer[key] = (tmBuffer[key] || 0) + n;
        clearTimeout(tmTimer);
        tmTimer = setTimeout(async () => {
            const buf = tmBuffer;
            tmBuffer = null;
            const st = await storage.get({ tmCounts: {} });
            for (const k of Object.keys(buf)) st.tmCounts[k] = (st.tmCounts[k] || 0) + buf[k];
            storage.set({ tmCounts: st.tmCounts });
        }, 1500);
    }

    return { api, normalizeName, normalizeFull, nameToSlug, ownedIndex, storage, send, assetUrl, count };
})();


/* ===== src/content/hover.js ===== */
/* AQW Wiki Enhanced - shared hover preview engine (v4).
   Used on the wiki (direct fetch) and on account.aq.com CharPage (via background).

   Image rules:
   - Pair images ONLY when the page tabs are Male/Female (armors/classes).
   - New/Old and combat-animation tabs -> first (New/normal) tab only.
   - Class skill icons are never previews.
   - Sizing is per CATEGORY (from the fetched page's breadcrumbs), so a helm
     never looms over an armor and square capes match rectangular ones.

   Link resolution:
   - Seasonal year slugs ("...-10"): if the page is missing OR has no art,
     retry without the two trailing digits (four-digit years are left alone).
   - Disambiguation pages follow Non-AC > Legend > AC > 0 AC; a caller-supplied
     preference ("class" on CharPage class rows, "armor" otherwise) wins first. */
"use strict";

const AQWEHover = (mode0, fetchHtml, owned) => {
    let mode = mode0;
    const cache = new Map();
    let card = null, showTimer = null, token = 0;
    let mouse = { x: 0, y: 0 };
    document.addEventListener("mousemove", (e) => { mouse = { x: e.clientX, y: e.clientY }; });

    const BAD = ["/image-tags/", "acsmall", "aclarge", "raresmall", "legendsmall", "membersmall", "classes-skills", "skill"];
    const okImg = (src) => src && !BAD.some((w) => src.toLowerCase().includes(w));
    const notExist = (html) => html.includes("This page doesn't exist yet");

    const WEAPON_CATS = ["Axes", "Bows", "Daggers", "Gauntlets", "Guns", "HandGuns", "Maces", "Polearms", "Rifles", "Staffs", "Swords", "Wands", "Whips"];
    function categoryOf(doc) {
        const crumbs = [...doc.querySelectorAll("#breadcrumbs a")].map((a) => a.textContent.trim());
        const c = crumbs[2] || crumbs[1] || "";
        if (WEAPON_CATS.includes(c)) return "weapon";
        if (c === "Armors" || c === "Classes") return "armor";
        if (c.startsWith("Helmets")) return "helm";
        if (c.startsWith("Capes")) return "cape";
        if (c === "Houses" || c.startsWith("Wall") || c.startsWith("Floor")) return "house";
        return "other";
    }

    // Art always loads over https: pages fetched through the background come
    // back as wikidot's http flavor, and secure surfaces (account.aq.com,
    // the extension's own pages) would refuse or double-handle http images.
    const httpsImg = (src) => src.replace(/^http:\/\//i, "https://");
    function pickImages(doc) {
        const labels = [...doc.querySelectorAll(".yui-nav a em")].map((e) => e.textContent.trim().toLowerCase());
        const tab0 = doc.querySelector("#wiki-tab-0-0 img");
        const tab1 = doc.querySelector("#wiki-tab-0-1 img");
        const images = [];
        const malePair = labels.length >= 2 && /male/.test(labels[0]) && /male/.test(labels[1]);
        if (malePair) {
            if (tab0 && okImg(tab0.src)) images.push(httpsImg(tab0.src));
            if (tab1 && okImg(tab1.src)) images.push(httpsImg(tab1.src));
        } else if (tab0 && okImg(tab0.src)) {
            images.push(httpsImg(tab0.src));
        }
        if (!images.length) {
            const any = [...doc.querySelectorAll("#page-content img")].find((i) => okImg(i.src));
            if (any) images.push(httpsImg(any.src));
        }
        return images;
    }

    async function fetchDoc(url, depth, prefer) {
        let html = await fetchHtml(url);

        // Missing seasonal slugs retry without their year: trailing two
        // digits ("frostmoglin-on-your-back-10"), trailing four
        // ("maximillian-arctic-armor-2011"), or a LEADING year
        // ("2017-new-year-s-ball" -> new-year-s-ball). "Unidentified NN"
        // is a canonical name, never a year. "+10"-style enhancement pages
        // exist, so the retry only ever fires when the page is missing.
        const yearRetries = [];
        if (/-\d{2}$/.test(url) && !/-\d{3,}$/.test(url) && !/unidentified/i.test(url)) {
            yearRetries.push(url.replace(/-\d{2}$/, ""));
        }
        if (/-(19|20)\d{2}$/.test(url)) yearRetries.push(url.replace(/-\d{4}$/, ""));
        const lead = url.match(/^(https?:\/\/[^/]+\/)(19|20)\d{2}-(.+)$/);
        if (lead) yearRetries.push(lead[1] + lead[3]);
        for (const alt of yearRetries) {
            if (!notExist(html)) break;
            const retry = await fetchHtml(alt);
            if (!notExist(retry)) html = retry;
        }
        if (notExist(html)) return null;

        let doc = new DOMParser().parseFromString(html, "text/html");

        // Page exists but is an artless stub (some seasonal stubs) -> try
        // the year-stripped candidates for art too.
        if (yearRetries.length && !pickImages(doc).length) {
            for (const alt of yearRetries) {
                const retry = await fetchHtml(alt);
                if (notExist(retry)) continue;
                const doc2 = new DOMParser().parseFromString(retry, "text/html");
                if (pickImages(doc2).length) { doc = doc2; break; }
            }
        }

        // Disambiguation: follow the best variant (images are shared across them).
        const bodyText = doc.querySelector("#page-content")?.textContent || "";
        if (depth < 2 && /usually refers to/i.test(bodyText)) {
            // Any caller preference becomes its "(type)" token - (sword) under a
            // Sword section, (cape) under Cape... Pets and houses need synonyms.
            const PREFER_SPECIAL = {
                pet: ["(pet)", "(battle"],
                house: ["(house", "(floor", "(wall"],
            };
            const preferTokens = PREFER_SPECIAL[prefer] || (prefer ? ["(" + prefer + ")"] : ["(armor)"]);
            // The disambiguation hierarchy: Free Player > Non-Legend >
            // Merge > Quest > Non-AC > Legend > AC > 0 AC > Special >
            // Permanent > Temporary > Infinity. The free tiers lead, then
            // Legend (Non-AC can mean Legend), then the AC prices, then
            // 0 AC (born from a 10k AC chest), then the niches. Mirrored
            // in tools/scrape.py SUFFIX_PRIORITY - change both, then
            // rerun `py tools/scrape.py build`.
            const priority = [
                ...preferTokens,
                "(free player)", "(non-legend)", "(merge)", "(quest)",
                "(non-ac)", "(legend)", "(ac)", "(0 ac)", "(special",
                "(permanent)", "(temporary)", "(infinity)",
            ];
            const links = [...doc.querySelectorAll("#page-content a[href^='/']")];
            let pick = null;
            for (const t of priority) {
                pick = links.find((a) => a.textContent.toLowerCase().includes(t));
                if (pick) break;
            }
            pick = pick || links[0];
            if (pick) {
                const base = url.match(/^https?:\/\/[^/]+/)[0];
                return fetchDoc(base + pick.getAttribute("href"), depth + 1, prefer);
            }
        }
        return doc;
    }

    async function getData(url, prefer) {
        const key = (prefer || "") + "|" + url;
        if (cache.has(key)) return cache.get(key);
        const doc = await fetchDoc(url, 0, prefer);
        if (!doc) { cache.set(key, null); return null; }

        const images = pickImages(doc);
        const text = doc.querySelector("#page-content")?.textContent || "";
        const grab = (re) => (text.match(re) || [])[1]?.trim().slice(0, 110) || "";
        // Warm the art while the pointer is still settling: the download
        // overlaps the show timer instead of starting after it - this is
        // most of the "sometimes it takes a second".
        for (const src of images) { const im = new Image(); im.src = src; }
        const data = !images.length ? null : {
            images,
            category: categoryOf(doc),
            title: doc.querySelector("#page-title")?.textContent.trim() || "",
            fields: {
                rarity: grab(/Rarity:\s*([^\n]+)/),
                location: grab(/Locations?:\s*([^\n]+)/),
                price: grab(/Price:\s*([^\n]+)/),
                sellback: grab(/Sellback:\s*([^\n]+)/),
                desc: grab(/Description:\s*([^\n]+)/),
            },
        };
        cache.set(key, data);
        return data;
    }

    function remove() { card?.remove(); card = null; }

    function place() {
        if (!card) return;
        const pad = 18, W = card.offsetWidth, H = card.offsetHeight;
        let x = mouse.x + pad;
        if (x + W > innerWidth - 8) x = mouse.x - W - pad;
        let y = mouse.y - H / 3;
        y = Math.max(8, Math.min(y, innerHeight - H - 8));
        card.style.left = Math.max(8, x) + "px";
        card.style.top = y + "px";
    }

    function show(data) {
        remove();
        if (typeof AQWE !== "undefined" && AQWE.count) AQWE.count("hoverShow");
        card = document.createElement("div");
        card.className = "aqwe-hover ctg-" + data.category + (data.images.length > 1 ? " pair" : "");
        const imgs = data.images.map((src) => {
            const img = document.createElement("img");
            img.src = src;
            card.appendChild(img);
            return img;
        });
        if (mode === "detailed") {
            const f = data.fields, cap = document.createElement("div");
            cap.className = "aqwe-hover-cap";
            const own = owned ? owned(data.title) : null;
            const nameCls = own === "inv" ? " aqwe-name-inv" : own === "bank" ? " aqwe-name-bank" : "";
            const row = (k, v) => v ? `<div><span class="aqwe-f">${k}</span>${v}</div>` : "";
            cap.innerHTML = `<div class="aqwe-hover-name${nameCls}">${data.title}</div>` +
                row("Rarity", f.rarity) + row("Location", f.location) +
                row("Price", f.price + (f.sellback ? ` · Sellback: ${f.sellback}` : "")) +
                (f.desc ? `<div class="aqwe-hover-desc">${f.desc}</div>` : "");
            card.appendChild(cap);
        }
        card.style.visibility = "hidden";
        document.body.appendChild(card);
        Promise.all(imgs.map((i) => i.decode().catch(() => {}))).then(() => {
            if (!card) return;
            // One sizing system for every single-image card, calibrated
            // against a hand-graded set of real wiki art:
            // - portraits (r <= 0.85) keep their category heights;
            // - squares sit at their category's square size;
            // - wide art ramps SMOOTHLY from that size to 620px, reaching
            //   full width at r = 1.9. No more ratio cliff where a 2.4
            //   sword ballooned to 735 while a 1.9 gauntlet stayed clipped
            //   at the container's old 560 cap.
            // Upscaling caps at 2.2x so small sources never turn to mush.
            if (imgs.length === 1) {
                const img = imgs[0];
                const w = img.naturalWidth, h = img.naturalHeight;
                if (w && h) {
                    const r = w / h;
                    const SQUARE_W = { helm: 320, cape: 400, armor: 340, weapon: 400, house: 340, other: 320 };
                    const PORTRAIT_H = { helm: 320, cape: 410, armor: 430, weapon: 360, house: 380, other: 360 };
                    const WIDE_MAX = { helm: 440, cape: 620, armor: 560, weapon: 620, house: 620, other: 620 };
                    const base = SQUARE_W[data.category] || 320;
                    let cssW;
                    if (r <= 0.85) {
                        cssW = Math.round((PORTRAIT_H[data.category] || 360) * r);
                    } else if (r <= 1.15) {
                        cssW = base;
                    } else {
                        const peak = WIDE_MAX[data.category] || 620;
                        cssW = Math.round(base + (peak - base) * Math.min(1, (r - 1.15) / 0.75));
                        // Super-horizontal art tapers back from the peak: full
                        // width up to r = 2, then sliding down so a 2.4 sword
                        // sits near 585 and a 3:1 staff near 530 - bigger than
                        // the old clipped days, calmer than a full 620 band.
                        if (r > 2) cssW = Math.max(530, cssW - Math.round((r - 2) * 90));
                        // The eye reads AREA, not width: mid-wide art at the
                        // full ramp looks huge next to a "just right" sword.
                        // Weapons/capes cap at that sword card's area; grounds,
                        // pets and misc (the "other" bucket) at a touch less.
                        // Houses keep their full 620 - graded exactly
                        // right as they are.
                        if (data.category === "weapon" || data.category === "cape") {
                            cssW = Math.min(cssW, Math.round(Math.sqrt(160000 * r)));
                        } else if (data.category === "other") {
                            cssW = Math.min(cssW, Math.round(Math.sqrt(140000 * r)));
                        }
                    }
                    cssW = Math.min(cssW, Math.round(w * 2.2));   // blur guard
                    img.style.width = cssW + "px";
                    img.style.maxWidth = "none";
                    img.style.maxHeight = "none";
                }
            }
            place();
            card.style.visibility = "visible";
        });
    }

    /* One hover ZONE at a time. The zone is whatever element the resolver
       anchors the preview to - a wiki link, or a whole spreadsheet cell.
       Moving between children of the same zone (the IoDA cells wrap their
       names in selection links, leaving hoverable strips above and below)
       neither restarts nor tears down the card: no more show-hide flicker
       while the pointer crosses a row. */
    let currentAnchor = null;

    function endHover() {
        token++;
        clearTimeout(showTimer);
        remove();
        currentAnchor = null;
    }

    document.addEventListener("mouseout", (e) => {
        if (!currentAnchor) return;
        if (!currentAnchor.contains(e.target)) return;                       // not our zone
        if (e.relatedTarget && currentAnchor.contains(e.relatedTarget)) return;   // still inside it
        endHover();
    });

    function beginHover(anchorEl, target) {
        if (anchorEl === currentAnchor) return;   // same zone - the card is up or on its way
        currentAnchor = anchorEl;
        const my = ++token;
        const dataP = getData(target.url, target.prefer).catch(() => null);
        clearTimeout(showTimer);
        showTimer = setTimeout(async () => {
            const data = await dataP;
            if (data && my === token && anchorEl.matches(":hover")) show(data);
        }, 60);
    }

    return {
        setMode(m) { mode = m; },
        /* Plain-text targets (inventory spreadsheet cells and the like). */
        attachCells(resolver) {
            document.addEventListener("mouseover", (e) => {
                if (mode === "off") return;
                if (e.target.closest("a")) return;      // links are handled by attach()
                const target = resolver(e.target);
                if (target) beginHover(target.anchor || e.target, target);
            });
        },
        attach(linkFilter) {
            document.addEventListener("mouseover", (e) => {
                if (mode === "off") return;
                const a = e.target.closest("a");
                let target = a && linkFilter(a);
                if (!target) return;
                if (typeof target === "string") target = { url: target };
                beginHover(target.anchor || a, target);
            });
        },
    };
};


/* ===== src/content/account-hover.js ===== */
/* AQW Wiki Enhanced - hover previews on account.aq.com.
   Covers the character page plus every inventory spreadsheet:
   Inventory, InventorySponsor, InventoryAwesome, InventoryAwesomeUse, BuyBack,
   WheelProgress. Wiki pages are fetched through the background (cross-origin). */
"use strict";

(async () => {
    const st = await AQWE.storage.get({ hoverMode: "clean", theme: "good", inventory: null });
    document.documentElement.dataset.aqweTheme = st.theme;

    const owned = new Map();
    if (st.inventory && Array.isArray(st.inventory.items)) {
        for (const it of st.inventory.items) {
            const k = AQWE.normalizeName(it.n.replace(/\s+x\d+$/i, ""));
            const p = owned.get(k);
            if (!p || (p.b && !it.b)) owned.set(k, { b: it.b });
        }
    }
    const lookup = (title) => {
        const r = owned.get(AQWE.normalizeName(title));
        return r ? (r.b ? "bank" : "inv") : null;
    };

    const hover = AQWEHover(st.hoverMode, async (url) => {
        const res = await AQWE.send({ type: "FETCH_WIKI_PAGE", url });
        if (!res || !res.ok) throw new Error(res && res.error || "fetch failed");
        return res.html;
    }, lookup);

    /* CharPage: real wiki links, section-aware. The page renders each inventory
       card as <div class="card-header">Sword</div> + a body of item links, and
       every item span carries its type verbatim: <span class="item Sword">.
       That type decides which variant a disambiguation page resolves to -
       (Sword) under Sword, (Cape) under Cape, and so on for every section. */
    const TYPE_PREFER = {};
    for (const t of ["Class", "Armor", "Helm", "Cape", "Sword", "Axe", "Gauntlet", "Dagger",
        "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand",
        "Pet", "Necklace", "Ground"]) TYPE_PREFER[t] = t.toLowerCase();
    for (const t of ["House", "Wall", "Floor"]) TYPE_PREFER[t] = "house";

    function sectionKind(a) {
        const span = a.querySelector("span.item");
        const token = span && [...span.classList].find((c) => c !== "item" && TYPE_PREFER[c]);
        if (token) return TYPE_PREFER[token];
        const head = a.closest(".card-body")?.parentElement?.querySelector(".card-header");
        const headType = head && head.textContent.trim().split(/\s+/)[0];
        if (headType && TYPE_PREFER[headType]) return TYPE_PREFER[headType];
        // Equipped-item links and older layouts: walk back to the nearest heading
        let el = a;
        for (let depth = 0; depth < 6 && el; depth++, el = el.parentElement) {
            let sib = el.previousElementSibling;
            for (let hop = 0; hop < 6 && sib; hop++, sib = sib.previousElementSibling) {
                if (!/^H[1-6]$/.test(sib.tagName) && !/head|title/i.test(sib.className || "")) continue;
                const t = sib.textContent.trim();
                const hit = Object.keys(TYPE_PREFER).find((k) => new RegExp("\\b" + k + "\\b", "i").test(t));
                if (hit) return TYPE_PREFER[hit];
                if (/item/i.test(t)) return "armor";
            }
        }
        return "armor";
    }
    hover.attach((a) => {
        const href = a.href || "";
        if (!href.includes("aqwwiki.wikidot.com/") || href.includes("system:")) return null;
        return { url: href, prefer: sectionKind(a) };
    });

    /* Inventory spreadsheets: the cells carry plain item names, no links.
       Selectors cover the DevExtreme grid plus the older table layouts that
       AQWikiTools and AqwDoIhave targeted (InventoryAwesome, BuyBack, Wheel). */
    const CELLS = [
        "tr.dx-data-row td:first-child",
        "#listinvFull tbody td:first-child",
        "#wheel tbody td:first-child",
        "table.table-bordered tbody td:first-child",
        "#listinvBuyBk2 tbody td:nth-child(2)",
    ].join(", ");

    /* Every grid names its columns differently (the IoDA select grid, the
       BuyBack table and Awesome Items all shuffle them), so the Type column
       is found by its own header instead of a hardcoded index. DevExtreme
       keeps headers in a sibling table inside the same .dx-datagrid. */
    const typeIdxCache = new WeakMap();   // table -> Type column index (or -1)
    function typeColIndex(td) {
        const table = td.closest("table");
        if (!table) return -1;
        if (typeIdxCache.has(table)) return typeIdxCache.get(table);
        const dx = table.closest(".dx-datagrid");
        const headRow = (dx && dx.querySelector(".dx-header-row")) ||
            table.querySelector("thead tr") || table.rows[0];
        let idx = headRow ? [...headRow.cells].findIndex((c) => /^\s*type\b/i.test(c.textContent)) : -1;
        // the classic Inventory grid layout, should its header ever hide from us
        if (idx === -1 && td.closest("tr.dx-data-row")) idx = 2;
        typeIdxCache.set(table, idx);
        return idx;
    }

    /* The row's type, two ways: the column whose header says Type, and -
       because IoDA, BuyBack and Awesome Items each shuffle their columns
       and hide their headers differently - any sibling cell whose EXACT
       text is a type we know. Type words are distinctive ("Sword", "Pet",
       "Floor Item"); nothing else in a row reads like one. */
    function rowTypePrefer(td) {
        const row = td.closest("tr");
        if (!row) return null;
        const idx = typeColIndex(td);
        if (idx >= 0 && row.cells[idx]) {
            const word = row.cells[idx].textContent.trim().split(/\s+/)[0];
            if (TYPE_PREFER[word]) return TYPE_PREFER[word];
        }
        for (const cell of row.cells) {
            if (cell === td) continue;
            const t = cell.textContent.trim();
            if (TYPE_PREFER[t]) return TYPE_PREFER[t];
            if (/^(Wall|Floor) Item$/i.test(t)) return "house";
        }
        return null;
    }

    function cellTarget(el) {
        const td = el.closest(CELLS);
        if (!td) return null;
        const base = td.textContent.trim().replace(/\s+x[\d,]+$/i, "");
        if (!base || base.length > 90) return null;
        return { url: "https://aqwwiki.wikidot.com/" + AQWE.nameToSlug(base), prefer: rowTypePrefer(td), anchor: td };
    }

    hover.attachCells(cellTarget);

    /* The IoDA selection grid (InventoryAwesomeUse) is the same spreadsheet,
       except the names are selection links - so the cell handler skips them
       and the wiki-link handler ignores them. Resolve those links through
       their cell instead: previews appear, the click still selects. */
    hover.attach((a) => {
        const href = a.href || "";
        if (href.includes("aqwwiki.wikidot.com/")) return null;   // handled above
        return cellTarget(a);
    });

    AQWE.api.storage.onChanged.addListener((ch, area) => {
        if (area !== "local") return;
        if (ch.hoverMode) hover.setMode(ch.hoverMode.newValue);
        if (ch.theme) document.documentElement.dataset.aqweTheme = ch.theme.newValue;
    });
})();


}

function pagesBoot() {
"use strict";
/* ===== src/pages-boot.js ===== */
/* AQW Wiki Enhanced - runs in the <head> of our standalone pages (Armory,
   Farm Goals) so the theme lands before first paint, exactly like boot.js
   does for the wiki. Extension pages cannot run inline scripts under MV3
   CSP, and chrome.storage is async - so the pages keep a synchronous
   localStorage mirror of the theme. setTheme() writes it; chrome.storage
   remains the truth and heals any drift moments later. */
"use strict";
try {
    const aqweBootTheme = localStorage.getItem("aqwe-theme") || "good";
    document.documentElement.dataset.theme = aqweBootTheme;
    document.documentElement.dataset.aqweTheme = aqweBootTheme;
} catch { /* storage blocked - the async read will set it */ }


}

function popupPage() {
"use strict";
/* ===== src/common.js ===== */
/* AQW Wiki Enhanced - shared helpers (content scripts + popup) */
"use strict";

const AQWE = (() => {
    const api = AQWE_API;

    const TYPE_SUFFIX_RE = /\s*\((Class|Armor|Helm|Cape|Weapon|Pet|Battle Pet|Misc|Necklace|Ground|Sword|Dagger|Axe|Mace|Polearm|Staff|Wand|Bow|Gun|HandGun|Rifle|Whip|Gauntlet|House|House Item|Floor Item|Wall Item|Quest Item|Item|Resource|Note|Boost|0 AC|AC|Non-AC|Legend|Non-Legend|Member|Merge|Rare|Special Offer|Special|Permanent|Temporary|Free Player|Quest|Infinity|VIP|Monster|Skill|Enhancement)\)\s*$/i;

    /** Normalize an item name for cross-source matching (wiki <-> inventory).
        HOT PATH: the Armory and the wiki layer key thousands of names, and
        NFKC is by far the most expensive step - pure-ASCII names (nearly
        all of them) skip it and the non-ASCII quote/dash repairs entirely. */
    function normalizeName(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            // escapes, never literal unicode in regex source: a mis-decoded
            // load (any non-UTF-8 embedding) turns literals into broken ranges
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        s = s.replace(/`/g, "'");
        // wiki names stack suffixes ("BladeMaster (Class) (0 AC)") - peel
        // until none remain, or the second one blocks the match
        let prev;
        do { prev = s; s = s.replace(TYPE_SUFFIX_RE, ""); } while (s !== prev);
        return s
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    /** Item name -> aqwwiki slug. Wikidot's own rules, in order:
        accented letters TRANSLITERATE ("Cocar da Legião" is cocar-da-legiao,
        "Dançarinos" keeps its c) - then every run of anything else becomes a
        single hyphen, so "(Un)Lucky Cat Hoodie" stays un-lucky-cat-hoodie. */
    function nameToSlug(name) {
        let s = String(name || "").toLowerCase();
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        }
        return s
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    /* A tab that outlives an extension reload keeps its old content script,
       and every API call from it rejects with "Extension context invalidated".
       Nothing useful can happen in that orphan - fail silent: get() answers
       with the caller's own defaults, set() and send() become no-ops. */
    /** normalizeName WITHOUT the type-suffix strip - for items whose real
        in-game name carries the parenthetical, like "Shadow Orb (Rare)". */
    function normalizeFull(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        return s.replace(/`/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
    }

    /** The ownership index: your inventory's copies, resolvable against the
        wiki's decorated names. One brain for the wiki layer, the popup
        search and the goal math.

        The wiki writes variant suffixes after a name (and stacks them:
        "BladeMaster (Class) (0 AC)"); the game's own names carry at most
        (Rare). Every trailing parenthetical is peeled and answered:
        - (Legend) needs a Legend-tagged copy (the API's Member flag);
          (Non-Legend) and (Free Player) need an untagged one.
        - (AC) and (0 AC) need an untagged copy ONLY when the name also
          has a (Legend) page (the shipped AQWE_LEGEND_PAGES set): there
          the Legend copy lights the Legend page and the price pages stay
          honestly dark - the ShadowFire pair. Where no Legend page
          exists, the pair is split by PRICE alone (DoomKnight (AC) and
          (0 AC) - ex-member classes carry the flag with no Legend page
          to catch it), so the flag says nothing and everything lights.
          (Non-AC) means bought with gold and CAN itself be Legend, so it
          never gates.
        - type suffixes ((Sword), (Pet), (Misc)...) answer to the copy's
          own API type - a copy has exactly one type, so this gate is
          safe. One API quirk: a literal "Misc" type ALWAYS means a
          Ground item, so the (Ground) gate accepts it and the (Misc)
          gate does not.
        - (Rare) matches only copies actually NAMED with it, and a bare
          link never lights because of a (Rare)-named copy.
        - numbered page variants ((1), (2)) all match: the inventory sees
          one name for both.
        - anything else ((Special), (Merge), (Quest)...) is wiki-side
          bookkeeping the inventory cannot see - no gating, any copy
          lights it (Blood Ancient (AC) and (Merge) both light from one
          Legend-tagged copy: no Legend page exists, and which variant
          you bought is unknowable, so the name match wins).
        A bare, suffix-free link carries no variant information at all: any
        non-(Rare) copy lights it. Spacing around "+" is ignored on both
        sides: the wiki spells the same item "Hat+ Locks" on its page and
        "Hat + Locks" in lists. */
    const WEAPON_TYPES = ["Sword", "Axe", "Gauntlet", "Dagger", "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand"];
    const TYPE_GATES = {};
    for (const t of [...WEAPON_TYPES, "Class", "Armor", "Helm", "Cape", "Pet", "Necklace", "Ground", "House", "Resource", "Note"]) {
        TYPE_GATES[t.toLowerCase()] = new Set([t]);
    }
    TYPE_GATES["battle pet"] = new Set(["Pet"]);
    TYPE_GATES["gun"] = new Set(["Gun", "HandGun", "Rifle"]);
    TYPE_GATES["weapon"] = new Set(WEAPON_TYPES);
    // API law, verified against a live inventory: a literal "Misc" type from
    // the API is ALWAYS a Ground item - the Misc category's real members
    // (Note, Resource, Item, Quest Item, Boost, Enhancement) each report
    // their own type string. House pieces report exactly House, Floor
    // Item or Wall Item.
    TYPE_GATES["misc"] = new Set(["Item", "Quest Item", "Resource", "Note", "Boost", "Enhancement"]);
    TYPE_GATES["item"] = TYPE_GATES["misc"];
    TYPE_GATES["ground"] = new Set(["Ground", "Misc"]);
    TYPE_GATES["house"] = new Set(["House"]);
    TYPE_GATES["house item"] = new Set(["Floor Item", "Wall Item", "House"]);
    TYPE_GATES["floor item"] = new Set(["Floor Item"]);
    TYPE_GATES["wall item"] = new Set(["Wall Item"]);

    function ownedIndex(items) {
        const tighten = (s) => s.replace(/\s*\+\s*/g, "+");
        const keyOf = (s) => tighten(normalizeName(String(s || "").replace(/\s*\(\d+\)\s*$/, "")));
        const map = new Map();
        for (const it of items || []) {
            const raw = String(it.n || "").replace(/\s+x\d+$/i, "");
            const key = keyOf(raw);
            const full = tighten(normalizeFull(raw));
            let entry = map.get(key);
            if (!entry) { entry = []; map.set(key, entry); }
            let c = entry.find((x) => x.full === full && x.t === it.t && x.m === !!it.m);
            if (!c) {
                c = { full, t: it.t || "", m: !!it.m, rare: /\(rare\)$/.test(full), qi: 0, qb: 0 };
                entry.push(c);
            }
            if (it.b) c.qb += it.q; else c.qi += it.q;
        }
        const legendSet = (typeof AQWE_LEGEND_PAGES !== "undefined" && AQWE_LEGEND_PAGES)
            ? new Set(AQWE_LEGEND_PAGES.split("|")) : null;
        function get(rawText) {
            const key = keyOf(rawText);
            const entry = map.get(key);
            if (!entry) return null;
            let full = tighten(normalizeFull(rawText));
            const sfxs = [];
            let m;
            while ((m = full.match(/\s*\(([^()]+)\)$/))) {
                full = full.slice(0, m.index);
                sfxs.push(m[1].trim());
            }
            const wantsRare = sfxs.includes("rare");
            let copies = entry.filter((c) => c.rare === wantsRare);
            for (const sfx of sfxs) {
                if (sfx === "legend") copies = copies.filter((c) => c.m);
                else if (sfx === "non-legend" || sfx === "free player") copies = copies.filter((c) => !c.m);
                else if (sfx === "ac" || sfx === "0 ac") {
                    // the flag arbitrates only when a Legend page exists to
                    // catch the Legend copy; a price pair alone says
                    // nothing about the lock
                    if (legendSet && legendSet.has(key)) copies = copies.filter((c) => !c.m);
                } else if (TYPE_GATES[sfx]) {
                    const ok = TYPE_GATES[sfx];
                    copies = copies.filter((c) => ok.has(c.t));
                }
            }
            if (!copies.length) return null;
            let qi = 0, qb = 0;
            for (const c of copies) { qi += c.qi; qb += c.qb; }
            return { qi, qb };
        }
        return { size: map.size, get };
    }

    const storage = {
        get: (keys) => api.storage.local.get(keys).catch(() =>
            (keys && typeof keys === "object" && !Array.isArray(keys)) ? { ...keys } : {}),
        set: (obj) => api.storage.local.set(obj).catch(() => {}),
    };

    const send = (msg) => api.runtime.sendMessage(msg).catch(() => ({ ok: false, error: "No response" }));
    const assetUrl = (path) => api.runtime.getURL(path);

    /* Telemetry counters (docs/TELEMETRY.md): numbers only, ever. count()
       buffers increments and flushes once things go quiet, so a hover
       spree costs one storage write, not thirty. Whether anything ever
       LEAVES the machine is decided elsewhere: the background sends the
       week's counters only when the user said yes AND a TELEMETRY_URL is
       configured. Counting locally is free and always safe. */
    let tmBuffer = null, tmTimer = 0;
    function count(key, n = 1) {
        if (!tmBuffer) tmBuffer = {};
        tmBuffer[key] = (tmBuffer[key] || 0) + n;
        clearTimeout(tmTimer);
        tmTimer = setTimeout(async () => {
            const buf = tmBuffer;
            tmBuffer = null;
            const st = await storage.get({ tmCounts: {} });
            for (const k of Object.keys(buf)) st.tmCounts[k] = (st.tmCounts[k] || 0) + buf[k];
            storage.set({ tmCounts: st.tmCounts });
        }, 1500);
    }

    return { api, normalizeName, normalizeFull, nameToSlug, ownedIndex, storage, send, assetUrl, count };
})();


/* ===== src/popup/popup.js ===== */
/* AQW Wiki Enhanced - popup controller. Everything lives here; no options page. */
"use strict";

const $ = (sel) => document.querySelector(sel);
const WIKI = "http://aqwwiki.wikidot.com";

const LINKS = {
    github: "https://github.com/60GHz/aqw-wiki-enhanced",
    donate: "https://ko-fi.com/60ghz",
};

document.getElementById("version").textContent = AQWE.api.runtime.getManifest().version;

let cachedInventory = null;

init();

async function init() {
    const st = await AQWE.storage.get({
        theme: "good", hoverMode: "clean",
        inventory: null, inventoryError: null, boost: null, goals: [],
        telemetryAvailable: false, telemetry: null,
    });
    cachedInventory = st.inventory;

    applyTheme(st.theme, false);
    paintHoverMode(st.hoverMode);
    paintInventory(st.inventory, st.inventoryError);
    paintBoost(st.boost);
    paintGoals(st.goals);
    paintNote(st.telemetryAvailable, st.telemetry);
    AQWE.count("popupOpen");

    // First open with nothing synced yet: try quietly, no tabs, no fuss.
    if (!st.inventory) {
        const res = await AQWE.send({ type: "SYNC_NOW" }).catch(() => null);
        if (res && res.ok) {
            const fresh = await AQWE.storage.get({ inventory: null });
            cachedInventory = fresh.inventory;
            paintInventory(fresh.inventory, null);
        }
    }
}

/* ---- Theme ---- */
function applyTheme(theme, persist = true) {
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll("[data-theme-btn]").forEach((b) =>
        b.classList.toggle("active", b.dataset.themeBtn === theme));
    if (typeof themeSlider !== "undefined") themeSlider.paint();
    if (persist) AQWE.storage.set({ theme });
}
// theme buttons are wired through the shared slider (below)

/* ---- Inventory ---- */
function paintInventory(inv, err) {
    const dot = $("#inv-dot"), title = $("#inv-title"), meta = $("#inv-meta");
    if (inv && inv.items) {
        dot.classList.remove("err");
        // real data + a failed refresh = amber; the age figure says how stale
        dot.classList.toggle("stale", !!err);
        title.textContent = "Inventory Synced";
        const age = Math.round((Date.now() - inv.at) / 3600000 * 10) / 10;
        meta.innerHTML = `<strong>${inv.total.toLocaleString()} items</strong> · ${inv.bank.toLocaleString()} in bank · ${age} h ago`;
    } else if (err) {
        dot.classList.remove("stale");
        dot.classList.add("err");
        title.textContent = "Sync Failed";
        meta.textContent = "Waiting for your Manage Account login";
    }
}
$("#sync-btn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.classList.add("spin");
    let res = await AQWE.send({ type: "SYNC_NOW" }).catch(() => ({ ok: false, error: "No response" }));
    if (!res.ok) {
        // Escalation ladder: background retried with a session warm-up
        // already; next, any open account.aq.com page syncs in place (the
        // only route incognito has); the login page opens only when nothing
        // else could work - and closes itself after the sync lands.
        const login = await AQWE.send({ type: "OPEN_LOGIN" }).catch(() => null);
        if (login && login.viaTab) res = { ok: true };
    }
    btn.classList.remove("spin");
    const st = await AQWE.storage.get({ inventory: null, inventoryError: null });
    cachedInventory = st.inventory;
    paintInventory(st.inventory, res.ok ? null : (res.error || st.inventoryError));
});
/* A sync finishing in the background (the quiet login tab, an account
   visit) repaints the card while the popup is still open - the amber
   light clears itself. */
AQWE.api.storage.onChanged.addListener((ch, area) => {
    if (area !== "local" || (!ch.inventory && !ch.inventoryError)) return;
    AQWE.storage.get({ inventory: null, inventoryError: null }).then((st) => {
        cachedInventory = st.inventory;
        paintInventory(st.inventory, st.inventoryError);
    });
});
/* The one consent that exists (docs/TELEMETRY.md): shown only while a
   telemetry endpoint is configured AND the user hasn't answered. Same two
   lines as the note it replaces - the popup never moves a hair. */
function paintNote(available, choice) {
    const note = document.getElementById("note");
    if (!available || choice) return;   // the built-in note stays
    note.innerHTML = '<strong>Count anonymous usage?</strong> Plain weekly numbers. ' +
        'Never your items, account credentials or anything about you. <a id="tm-yes">Sure</a> · <a id="tm-no">No</a>';
    const decide = (enabled) => {
        AQWE.storage.set({ telemetry: { enabled, at: Date.now() } });
        note.innerHTML = "<strong>Everything else just works.</strong> Ownership badges, recipes and automatic inventory sync are built in.";
    };
    note.querySelector("#tm-yes").addEventListener("click", () => decide(true));
    note.querySelector("#tm-no").addEventListener("click", () => decide(false));
}

document.getElementById("github-link").href = LINKS.github;
document.getElementById("donate").addEventListener("click", (e) => {
    e.preventDefault();
    AQWE.api.tabs.create({ url: LINKS.donate });
});

/* ---- Server Boosts (core + event, max two compact cards) ----
   Full name when a card has the row to itself; when two share the row the
   "Boost" suffix goes (the bolt and the panel already say it) so nothing
   ever ellipsizes. Core names need no tooltip; event cards carry the
   calendar's actual name, because "Dage Boost" alone tells a newcomer
   nothing about what drops are doubled. */
const BOOST_META = {
    xp:    { name: "Double XP Boost",    short: "Double XP",    color: "var(--boost-xp)" },
    class: { name: "Double Class Boost", short: "Double Class", color: "var(--boost-class)" },
    rep:   { name: "Double Rep Boost",   short: "Double Rep",   color: "var(--boost-rep)" },
    gold:  { name: "Double Gold Boost",  short: "Double Gold",  color: "var(--boost-gold)" },
    all:   { name: "Double All Boost",   short: "Double All",   color: "var(--boost-all)" },
    event: { name: "Event Boost",        color: "var(--boost-event)" },
};
/* The Thursday resource boosts, matched by their calendar names. One grammar
   for every card: Double <Thing> Boost solo, Double <Thing> when two share
   the row. Core boosts explain themselves; the event cards say on hover
   exactly what gets doubled. */
const EVENT_KINDS = [
    // [match, solo name, two-card name, color, hover explanation]
    [/unidentified\s*34/i, "Uni 34/35", "Uni 34/35", "var(--boost-uni)", "Double Rewards from Unidentified 34 & 35 Quests"],
    [/essences?\s*(\+|and|&)\s*totems?/i, "Nulgath", "Nulgath", "var(--boost-event)", "Double Rewards from Essence & Totem Quests"],
    [/legion\s*token/i, "Dage", "Dage", "var(--boost-dage)", "Double Rewards from Legion Token Quests & Dark Unicorn Rib Drops"],
    [/dungeon/i, "Dungeon", "Dungeon", "var(--boost-dungeon)", "Double Rewards from Dungeon Drops"],
    [/void\s*aura/i, "Void Aura", "Void Aura", "var(--boost-void)", "Double Rewards from Void Aura Quests"],
];
function eventMeta(label) {
    for (const [re, thing, brief, color, tip] of EVENT_KINDS)
        if (re.test(label)) return { name: "Double " + thing + " Boost", short: "Double " + brief, color, tip };
    return { name: label, color: "var(--boost-event)" };
}
function paintBoost(boost) {
    const row = $("#boost");
    const list = (boost && boost.list) || [];
    if (!list.length) return;
    row.classList.add("show");
    row.innerHTML = "";
    const bolt = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z"/></svg>';
    for (const b of list.slice(0, 2)) {
        const meta = b.kind === "event" ? eventMeta(b.label) : (BOOST_META[b.kind] || BOOST_META.event);
        const name = list.length > 1 && meta.short ? meta.short : meta.name;
        const card = document.createElement("div");
        card.className = "boost-card";
        card.style.color = meta.color;
        card.style.background = `color-mix(in srgb, ${meta.color} 11%, transparent)`;
        card.style.borderColor = `color-mix(in srgb, ${meta.color} 38%, transparent)`;
        card.innerHTML =
            `<span class="b-ico" style="background: color-mix(in srgb, ${meta.color} 16%, transparent)">${bolt}</span>` +
            `<span class="b-copy"><span class="b-name"></span><span class="sub">${list.length > 1 ? "ends " + b.ends : "Live on all servers"}</span></span>` +
            (list.length === 1 ? `<span class="b-ends">ends ${b.ends}</span>` : "");
        card.querySelector(".b-name").textContent = name;
        if (meta.tip) card.title = meta.tip;
        row.appendChild(card);
    }
}

/* ---- Farm Goals: three rows, live progress, View All page ---- */
/* one ownership brain (common.js ownedIndex), rebuilt only when the
   inventory itself changes */
let _ownedIdx = null, _ownedSrc = null;
function ownedIdx() {
    if (_ownedSrc !== cachedInventory) {
        _ownedSrc = cachedInventory;
        _ownedIdx = AQWE.ownedIndex(cachedInventory && cachedInventory.items);
    }
    return _ownedIdx;
}
function bestRecipePct(doc, idx) {
    let best = null;
    for (const li of doc.querySelectorAll("#page-content ul > li")) {
        if (!/^Merge the following\b/i.test(li.textContent.trim())) continue;
        const ul = li.querySelector("ul");
        if (!ul) continue;
        let sum = 0, n = 0;
        for (const row of ul.children) {
            const a = row.querySelector("a");
            if (!a) continue;
            const need = parseInt(((row.textContent.match(/x\s*([\d,]+)/i) || [])[1] || "1").replace(/,/g, ""), 10);
            const rec = idx.get(a.textContent);
            const have = rec ? rec.qi + rec.qb : 0;
            sum += Math.min(have / need, 1);
            n++;
        }
        if (n) best = Math.max(best ?? 0, Math.round((sum / n) * 100));
    }
    return best;
}
async function goalPct(url, name) {
    if (name && ownedIdx().get(name)) return 100;
    const st = await AQWE.storage.get({ goalProgress: {} });
    const c = st.goalProgress[url];
    if (c && Date.now() - c.at < 6 * 3600e3) return c.pct;
    const res = await AQWE.send({ type: "FETCH_WIKI_PAGE", url: WIKI + url }).catch(() => null);
    if (!res || !res.ok) return c ? c.pct : null;
    const doc = new DOMParser().parseFromString(res.html, "text/html");
    const pct = bestRecipePct(doc, ownedIdx());
    st.goalProgress[url] = { pct, at: Date.now() };
    await AQWE.storage.set({ goalProgress: st.goalProgress });
    return pct;
}
function paintGoals(goals) {
    const box = $("#goals");
    const cnt = $("#goal-count");
    cnt.textContent = goals.length ? `View All (${goals.length})` : "";
    cnt.onclick = (e) => {
        e.preventDefault();
        AQWE.api.tabs.create({ url: AQWE.api.runtime.getURL("src/popup/goals.html") });
    };
    if (!goals.length) {
        box.innerHTML = '<div class="goal-empty"><span class="ge-star">☆</span><div><strong>No goals yet.</strong><br>Star any item on the wiki and it lands here with live progress.</div></div>';
        return;
    }
    box.innerHTML = "";
    for (const g of goals.slice(0, 3)) {
        const row = document.createElement("div");
        row.className = "goal";
        const a = document.createElement("a");
        a.href = WIKI + g.url;
        a.target = "_blank";
        a.textContent = g.name;
        const bar = document.createElement("span");
        bar.className = "goal-bar";
        bar.innerHTML = "<span style='width:0%'></span>";
        const pct = document.createElement("span");
        pct.className = "goal-pct";
        pct.textContent = "";
        const del = document.createElement("button");
        del.textContent = "✕";
        del.title = "Remove goal";
        del.addEventListener("click", async () => {
            const st = await AQWE.storage.get({ goals: [] });
            const next = st.goals.filter((x) => x.url !== g.url);
            await AQWE.storage.set({ goals: next });
            paintGoals(next);
        });
        row.append(a, bar, pct, del);
        box.appendChild(row);
        goalPct(g.url, g.name).then((v) => {
            if (v == null) {
                bar.title = "No merge recipe on this page";
                pct.textContent = "N/A";   // the wiki's own idiom for "nothing to measure"
                return;
            }
            pct.textContent = v + "%";
            // two frames of zero first: the fill SWEEPS in every time, even
            // when the answer was cached and instant - the sweep is the brand
            requestAnimationFrame(() => requestAnimationFrame(() => {
                bar.firstChild.style.width = v + "%";
            }));
        });
    }
}

/* ---- Sliding, draggable segmented controls (theme + hover previews) ---- */
function initSlider(container, ind, commit) {
    const btns = () => [...container.querySelectorAll("button")];
    const move = (b) => { ind.style.left = b.offsetLeft + "px"; ind.style.width = b.offsetWidth + "px"; };
    const paint = () => {
        const b = btns().find((x) => x.classList.contains("active"));
        if (b) requestAnimationFrame(() => move(b));
    };
    let dragging = false, startX = 0, moved = false, downBtn = null;
    container.addEventListener("pointerdown", (e) => {
        dragging = true; moved = false; startX = e.clientX;
        downBtn = e.target.closest("button");
        container.classList.add("dragging");
        container.setPointerCapture(e.pointerId);
    });
    container.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        if (Math.abs(e.clientX - startX) > 3) moved = true;
        if (!moved) return;
        const r = container.getBoundingClientRect();
        ind.style.left = Math.max(2, Math.min(e.clientX - r.left - ind.offsetWidth / 2, r.width - ind.offsetWidth - 2)) + "px";
    });
    container.addEventListener("pointerup", (e) => {
        if (!dragging) return;
        dragging = false;
        container.classList.remove("dragging");
        let btn = null;
        if (!moved) {
            btn = downBtn;                              // plain click (capture retargets e.target)
        } else {
            const c = ind.offsetLeft + ind.offsetWidth / 2;
            btn = btns().reduce((best, b) =>
                Math.abs(b.offsetLeft + b.offsetWidth / 2 - c) < Math.abs(best.offsetLeft + best.offsetWidth / 2 - c) ? b : best);
        }
        if (btn) commit(btn); else paint();             // snaps with the spring
    });
    return { paint };
}
const themeSlider = initSlider($("#theme-switch"), $("#theme-ind"), (b) => applyTheme(b.dataset.themeBtn));
const hoverSlider = initSlider($("#hover-seg"), $("#seg-ind"), (b) => {
    paintHoverMode(b.dataset.mode);
    AQWE.storage.set({ hoverMode: b.dataset.mode });
});
function paintHoverMode(mode) {
    document.querySelectorAll("#hover-seg button").forEach((b) =>
        b.classList.toggle("active", b.dataset.mode === mode));
    hoverSlider.paint();
}

/* ---- Search: whole-wiki suggestions, or the Search-by-Tag builder ---- */
const input = $("#search"), suggest = $("#suggest");
let tagMode = false;
const tagToggle = $("#tag-toggle");
function applyTagMode(on) {
    tagMode = on;
    tagToggle.classList.toggle("on", on);
    input.placeholder = on ? "Search by tag · rare category:Pets" : "Search items, monsters, locations";
}
AQWE.storage.get({ tagMode: false }).then((st) => applyTagMode(st.tagMode));
tagToggle.addEventListener("click", (e) => {
    e.preventDefault();
    applyTagMode(!tagMode);
    AQWE.storage.set({ tagMode });
    input.value = "";
    suggest.classList.remove("open");
    input.focus();
});

/* The official tool's category list and URL algorithm (decoded from its source). */
const AQWE_CATS = ["All", "Armors", "Capes & Back Items", "Classes", "Enhancements", "Grounds", "Helmets & Hoods", "Houses", "Floor Items", "Wall Items", "Misc. Items", "Use Items", "Necklaces", "Pets", "Battle Pets", "Axes", "Bows", "Daggers", "Gauntlets", "Guns", "HandGuns", "Maces", "Polearms", "Rifles", "Staffs", "Swords", "Wands", "Whips", "Cutscene Scripts", "Events", "Factions", "Locations", "Mini-Games", "Monsters", "NPCs", "Quests", "Shops", "Hair Shops", "Merge Shops", "Wars", "Book of Lore Badges", "Character Page Badges"];
/* Order values read the way the official tool writes them - the bar shows
   order:Newest First, the URL builder maps case-blind to the wiki key. */
const AQWE_ORDERS = [["Name", "title"], ["Newest First", "created_at desc"], ["Oldest First", "created_at"], ["Newest Updated", "updated_at desc"], ["Oldest Updated", "updated_at"], ["Random", "random"]];
const FILTER_KEYS = ["category:", "order:", "gender:", "per:"];
const KEY_RE = /\b(category|cat|order|gender|per):/gi;

/* No quotes anywhere: a key's value runs until the next key or the end. */
function parseTagQuery(q) {
    const marks = [];
    KEY_RE.lastIndex = 0;
    let m;
    while ((m = KEY_RE.exec(q))) marks.push({ key: m[1].toLowerCase(), start: m.index, valStart: KEY_RE.lastIndex });
    const out = { tag: (marks.length ? q.slice(0, marks[0].start) : q).trim().toLowerCase() || null,
                  cat: null, order: null, per: null, gender: null, marks };
    marks.forEach((mk, i) => {
        const end = i + 1 < marks.length ? marks[i + 1].start : q.length;
        mk.val = q.slice(mk.valStart, end).trim();
        mk.end = end;
        if (mk.key === "category" || mk.key === "cat") out.cat = mk.val;
        else if (mk.key === "order") out.order = mk.val.toLowerCase();
        else if (mk.key === "per") out.per = mk.val;
        else if (mk.key === "gender") out.gender = mk.val.toLowerCase();
    });
    return out;
}

/* ---- manual tags typed after the filters ----
   The grammar says a key's value runs to the end of the line, so a tag
   typed after per:25 would otherwise drown inside that value. The moment a
   stray token is a complete valid tag (a space follows it), it teleports
   into the tag zone and the caret follows; while it is still being typed,
   the suggestions treat it as a tag fragment. */
const VALID_VALUE = {
    category: (v) => AQWE_CATS.some((c) => c.toLowerCase() === v.toLowerCase()),
    cat: (v) => VALID_VALUE.category(v),
    order: (v) => AQWE_ORDERS.some(([k]) => k.toLowerCase() === v.toLowerCase()),
    gender: (v) => ["m", "f", "male", "female"].includes(v.toLowerCase()),
    per: (v) => /^\d+$/.test(v),
};
function validPrefixLen(key, tokens) {
    const check = VALID_VALUE[key === "cat" ? "category" : key];
    if (!check) return 0;
    for (let n = tokens.length; n >= 1; n--) {
        if (check(tokens.slice(0, n).join(" "))) return n;
    }
    return 0;
}
function reflowStrayTags(q) {
    const parsed = parseTagQuery(q);
    const last = parsed.marks[parsed.marks.length - 1];
    if (!last) return null;
    const val = q.slice(last.valStart);
    if (!/\s$/.test(val)) return null;                 // token still being typed
    const tokens = val.trim().split(/\s+/).filter(Boolean);
    const keep = validPrefixLen(last.key, tokens);
    if (!keep || tokens.length <= keep) return null;
    const strays = tokens.slice(keep);
    const pool = (typeof AQWE_TAGS !== "undefined") ? AQWE_TAGS : [];
    const movable = strays.filter((t) => pool.includes(t.replace(/^[+-]/, "").toLowerCase()));
    if (!movable.length) return null;
    const leftover = strays.filter((t) => !movable.includes(t));
    const zone = q.slice(0, parsed.marks[0].start).trimEnd();
    const newZone = (zone ? zone + " " : "") + movable.join(" ") + " ";
    const keysPart = q.slice(parsed.marks[0].start, last.valStart) + tokens.slice(0, keep).join(" ");
    const tail = leftover.length ? " " + leftover.join(" ") : "";
    return { value: newZone + keysPart + tail, caret: newZone.length };
}

function buildTagUrl(q) {
    const { tag, cat, order, per, gender } = parseTagQuery(q);
    const orderVal = (AQWE_ORDERS.find(([k]) => k.toLowerCase() === order) || [null, "title"])[1];
    const perVal = per && +per >= 1 && +per <= 250 ? Math.floor(+per) : 50;
    const parent = !cat || /^all$/i.test(cat) ? "-=" : cat.replace(/ /g, "%20");
    return WIKI + "/search-items-by-tag" + (gender === "f" || gender === "female" ? "-f" : "") +
        "/parent/" + parent +
        "/tags/" + encodeURIComponent(((tag || "") + " -_index -_redirect").trim()) +
        "/perPage/" + perVal +
        "/order/" + encodeURIComponent(orderVal);
}

function paintTagSuggestions(q, atZone) {
    const parsed = parseTagQuery(q);
    const active = parsed.marks.length ? parsed.marks[parsed.marks.length - 1] : null;
    const endsOpen = !atZone && active && active.end === q.length && !/\s$/.test(q);   // cursor inside the last key's value
    const used = new Set(parsed.marks.map((mk) => (mk.key === "cat" ? "category" : mk.key) + ":"));
    const replaceActive = (text) => {
        input.value = q.slice(0, active.start) + text + " ";
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
        input.scrollLeft = input.scrollWidth;   // the view follows the caret
        input.dispatchEvent(new Event("input"));
    };
    let options = [];
    // A tag being typed beyond a filter's finished value suggests as a tag;
    // picking one completes it and the input handler teleports it home.
    let strayFrag = null;
    if (endsOpen && active) {
        const toks = active.val.trim().split(/\s+/).filter(Boolean);
        const keep = validPrefixLen(active.key, toks);
        if (keep && toks.length > keep) strayFrag = toks[toks.length - 1];
    }
    if (strayFrag !== null) {
        const fPrefix = /^[+-]/.test(strayFrag) ? strayFrag[0] : "";
        const fCore = strayFrag.replace(/^[+-]/, "").toLowerCase();
        // tags already sitting in the zone never re-suggest, here either
        const zoneDone = (parsed.marks.length ? q.slice(0, parsed.marks[0].start) : q)
            .split(/\s+/).filter(Boolean).map((t) => t.replace(/^[+-]/, "").toLowerCase());
        const zoneUsed = new Set(zoneDone);
        const keyOpts = fPrefix ? [] : FILTER_KEYS.filter((kk) => !used.has(kk) && kk.slice(0, -1).startsWith(fCore))
            .map((kk) => [kk.slice(0, -1), "add filter", () => {
                input.value = q.slice(0, q.length - strayFrag.length) + kk;
                input.focus();
                input.setSelectionRange(input.value.length, input.value.length);
                input.scrollLeft = input.scrollWidth;
                input.dispatchEvent(new Event("input"));
            }]);
        const sPool = (typeof AQWE_TAGS !== "undefined") ? AQWE_TAGS : [];
        const sTop = (typeof AQWE_TOP_TAGS !== "undefined") ? AQWE_TOP_TAGS : [];
        const fragTags = [...sTop.filter((t) => t.includes(fCore)), ...sPool.filter((t) => t.includes(fCore) && !sTop.includes(t))]
            .filter((t) => !zoneUsed.has(t))
            .map((t) => [t, "tag", () => {
                input.value = q.slice(0, q.length - strayFrag.length) + fPrefix + t + " ";
                input.focus();
                input.dispatchEvent(new Event("input"));
            }]);
        options = [...keyOpts, ...fragTags];
    } else if (endsOpen && (active.key === "category" || active.key === "cat")) {
        // the WHOLE list, always - the dropdown scrolls, and a category
        // nobody sees is a category nobody uses
        const frag = active.val.toLowerCase();
        options = AQWE_CATS.filter((c) => c.toLowerCase().includes(frag))
            .map((c) => [c, "category", () => replaceActive("category:" + c)]);
    } else if (endsOpen && active.key === "order") {
        options = AQWE_ORDERS.filter(([k]) => k.toLowerCase().startsWith(active.val.toLowerCase()))
            .map(([k]) => [k, "order", () => replaceActive("order:" + k)]);
    } else if (endsOpen && active.key === "gender") {
        options = ["Male", "Female"].filter((g) => g.toLowerCase().startsWith(active.val.toLowerCase()))
            .map((g) => [g, "gender", () => replaceActive("gender:" + g)]);
    } else if (endsOpen && active.key === "per") {
        options = ["25", "50", "75", "100", "250"].filter((n) => n.startsWith(active.val))
            .map((n) => [n, "per page", () => replaceActive("per:" + n)]);
    } else {
        // Tag zone. Tags stack (space-separated; + means AND, - excludes), so
        // suggestions follow the TOKEN being typed - its +/- prefix stripped
        // for matching, kept on insert - and keep coming after every finished
        // tag. Filter keys appear at token boundaries only, above the tags,
        // because each key is one-shot while tags repeat.
        const zone = parsed.marks.length ? q.slice(0, parsed.marks[0].start) : q;
        const rest = q.slice(zone.length);
        const tokens = zone.split(/\s+/).filter(Boolean);
        // The token being typed is the one at the CARET - once filters
        // exist, new tags are typed mid-line ahead of them, so the zone's
        // end says nothing about what the user is writing.
        const caret = Math.min(input.selectionStart ?? zone.length, zone.length);
        const upToCaret = zone.slice(0, caret);
        const beforeTokens = upToCaret.split(/\s+/).filter(Boolean);
        const typing = (/\s$/.test(upToCaret) || !beforeTokens.length) ? "" : beforeTokens[beforeTokens.length - 1];
        const done = typing ? tokens.filter((t, i) => i !== beforeTokens.length - 1) : tokens;
        const prefix = /^[+-]/.test(typing) ? typing[0] : "";
        const frag = typing.replace(/^[+-]/, "").toLowerCase();
        const usedTags = new Set(done.map((t) => t.replace(/^[+-]/, "").toLowerCase()));

        if (!typing && (done.length || parsed.marks.length)) {
            options = FILTER_KEYS.filter((k) => !used.has(k)).map((k) => [k.slice(0, -1), "add filter", () => {
                input.value = q.trimEnd() + " " + k;
                input.focus();
                input.setSelectionRange(input.value.length, input.value.length);
                input.scrollLeft = input.scrollWidth;
                input.dispatchEvent(new Event("input"));
            }]);
        }
        // Typing a filter's name by hand offers the filter itself, above the
        // tags - picking it swaps the fragment for the key. The fragment
        // sits at the CARET, not the end (after a tag teleport the user
        // types ahead of the filters) - cut it exactly there, then let the
        // key land where filters live: at the end of the line.
        if (typing && !prefix) {
            const tfrag = typing.toLowerCase();
            options = FILTER_KEYS.filter((kk) => !used.has(kk) && kk.slice(0, -1).startsWith(tfrag))
                .map((kk) => [kk.slice(0, -1), "add filter", () => {
                    const left = (q.slice(0, caret - typing.length) + q.slice(caret))
                        .replace(/\s+/g, " ").trim();
                    input.value = left + (left ? " " : "") + kk;
                    input.focus();
                    input.setSelectionRange(input.value.length, input.value.length);
                    input.scrollLeft = input.scrollWidth;
                    input.dispatchEvent(new Event("input"));
                }]);
        }
        // The whole vocabulary stays reachable: top tags lead, the rest follow,
        // and the dropdown scrolls - six rows visible, the seventh peeking.
        const pool = (typeof AQWE_TAGS !== "undefined") ? AQWE_TAGS : [];
        const top = (typeof AQWE_TOP_TAGS !== "undefined") ? AQWE_TOP_TAGS : [];
        const tagOpts = [...top.filter((t) => t.includes(frag)), ...pool.filter((t) => t.includes(frag) && !top.includes(t))]
            .filter((t) => !usedTags.has(t))
            .map((t) => [t, "tag", () => {
                const before = done.join(" ");
                const zoneNew = (before ? before + " " : "") + prefix + t + " ";
                // Two-step write so the VIEW follows the caret: set the tag
                // zone alone (view lands at its end), then splice the filters
                // back in behind the caret - setRangeText does not scroll.
                input.value = zoneNew;
                input.focus();
                input.setSelectionRange(zoneNew.length, zoneNew.length);
                input.scrollLeft = input.scrollWidth;
                if (rest) input.setRangeText(rest, zoneNew.length, zoneNew.length, "start");
                input.dispatchEvent(new Event("input"));
            }]);
        options = [...options, ...tagOpts];
    }
    for (const [label, kind, act] of options.slice(0, 700)) {
        const a = document.createElement("a");
        a.href = "#";
        a.innerHTML = `<span></span><span class="tag-chip">${kind}</span>`;
        a.firstChild.textContent = label;
        a.addEventListener("pointerdown", (e) => e.preventDefault());   // no focus steal
        a.addEventListener("click", (e) => { e.preventDefault(); act(); });
        suggest.appendChild(a);
    }
    suggest.classList.toggle("open", options.length > 0);
}

/* Whole-wiki suggestions from the bundled 47k-item index (the wiki's own
   search backend is offline, so local is both faster and the only option). */
function itemSuggest(qLower) {
    const starts = [], contains = [];
    for (const entry of AQWE_ITEMS) {
        const n = entry[0].toLowerCase();
        if (n.startsWith(qLower)) starts.push(entry);
        else if (n.includes(qLower)) contains.push(entry);
        if (starts.length >= 25) break;
    }
    const results = [...starts, ...contains].slice(0, 25);
    suggest.innerHTML = "";
    const idx = ownedIdx();
    for (const [name, slug] of results) {
        const a = document.createElement("a");
        a.href = WIKI + "/" + slug;
        a.target = "_blank";
        // the suggestion is a wiki page TITLE, suffixes and all - the index
        // peels them and gates Legend/type variants against your copies
        const isOwned = !!idx.get(name);
        a.innerHTML = `<span></span>${isOwned ? '<span class="own">Owned ✓</span>' : ""}`;
        a.firstChild.textContent = name;
        a.addEventListener("pointerdown", (e) => e.preventDefault());
        suggest.appendChild(a);
    }
    if (!results.length) {
        const none = document.createElement("a");
        none.href = `${WIKI}/${AQWE.nameToSlug(input.value.trim())}`;
        none.target = "_blank";
        none.textContent = `Try the page "${AQWE.nameToSlug(input.value.trim())}"`;
        suggest.appendChild(none);
    }
    suggest.classList.add("open");
}

input.addEventListener("input", () => {
    let q = input.value;
    suggest.innerHTML = "";
    if (tagMode) {
        // Typing a new tag right where the filters begin glues it onto the
        // key ("legcategory:") and the key drowns - give the fragment its
        // separating space back the instant it happens, caret staying put.
        const caret0 = input.selectionStart ?? q.length;
        if (/(^|\s)\S+$/.test(q.slice(0, caret0)) && /^(category|cat|order|gender|per):/i.test(q.slice(caret0))) {
            q = q.slice(0, caret0) + " " + q.slice(caret0);
            input.value = q;
            input.setSelectionRange(caret0, caret0);
        }
        // a finished valid tag typed after the filters teleports home,
        // caret and view following it
        const moved = reflowStrayTags(q);
        if (moved) {
            const head = moved.value.slice(0, moved.caret);
            const rest = moved.value.slice(moved.caret);
            input.value = head;
            input.focus();
            input.setSelectionRange(head.length, head.length);
            input.scrollLeft = input.scrollWidth;
            if (rest) input.setRangeText(rest, head.length, head.length, "start");
            q = input.value;
        }
        // While the caret sits in the tag zone (as it does right after a
        // teleport), suggestions answer for the zone even though the string
        // ends in per:25 territory.
        const marks0 = parseTagQuery(q).marks[0];
        const caretInZone = !marks0 || input.selectionStart <= marks0.start;
        paintTagSuggestions(q, !!moved || caretInZone);
        suggest.scrollTop = 0;             // fresh matches always enter at the top
        return;
    }
    const needle = q.trim().toLowerCase();
    if (needle.length < 2) { suggest.classList.remove("open"); return; }
    itemSuggest(needle);
    suggest.scrollTop = 0;
});
/* Tag mode greets the click with the vocabulary itself - top tags first,
   everything else scrollable below, no typing needed to discover a tag. */
input.addEventListener("focus", () => {
    if (tagMode && !suggest.classList.contains("open")) {
        suggest.innerHTML = "";
        paintTagSuggestions(input.value);
    }
});
/* Clicking anywhere else puts the suggestions away. */
document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".search-box")) suggest.classList.remove("open");
});

function runSearch() {
    if (!input.value.trim()) return;
    AQWE.count(tagMode ? "tagSearch" : "search");
    if (tagMode) {
        AQWE.api.tabs.create({ url: buildTagUrl(input.value) });
        return;
    }
    // Exact name -> its page. Anything else opens the literal slug, so an
    // ambiguous "deady" lands on the wiki's own disambiguation page instead
    // of whichever suggestion happened to sort first. Clicking a suggestion
    // is the way to pick a specific variant.
    const needle = input.value.trim().toLowerCase();
    const hit = AQWE_ITEMS.find((e) => e[0].toLowerCase() === needle);
    AQWE.api.tabs.create({ url: hit ? WIKI + "/" + hit[1] : WIKI + "/" + AQWE.nameToSlug(input.value.trim()) });
}
document.getElementById("search-go").addEventListener("click", runSearch);
input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") runSearch();
    if (e.key === "Tab" && suggest.classList.contains("open")) {
        const first = suggest.querySelector("a");
        if (first) { e.preventDefault(); first.click(); }
    }
});

/* Ctrl+K focuses the search bar */
document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.focus();
        input.select();
    }
});

$("#armory").addEventListener("click", (e) => {
    e.preventDefault();
    AQWE.count("armoryOpen");
    AQWE.api.tabs.create({ url: AQWE.api.runtime.getURL("src/armory/armory.html") });
});


}

function goalsPage() {
"use strict";
/* ===== src/common.js ===== */
/* AQW Wiki Enhanced - shared helpers (content scripts + popup) */
"use strict";

const AQWE = (() => {
    const api = AQWE_API;

    const TYPE_SUFFIX_RE = /\s*\((Class|Armor|Helm|Cape|Weapon|Pet|Battle Pet|Misc|Necklace|Ground|Sword|Dagger|Axe|Mace|Polearm|Staff|Wand|Bow|Gun|HandGun|Rifle|Whip|Gauntlet|House|House Item|Floor Item|Wall Item|Quest Item|Item|Resource|Note|Boost|0 AC|AC|Non-AC|Legend|Non-Legend|Member|Merge|Rare|Special Offer|Special|Permanent|Temporary|Free Player|Quest|Infinity|VIP|Monster|Skill|Enhancement)\)\s*$/i;

    /** Normalize an item name for cross-source matching (wiki <-> inventory).
        HOT PATH: the Armory and the wiki layer key thousands of names, and
        NFKC is by far the most expensive step - pure-ASCII names (nearly
        all of them) skip it and the non-ASCII quote/dash repairs entirely. */
    function normalizeName(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            // escapes, never literal unicode in regex source: a mis-decoded
            // load (any non-UTF-8 embedding) turns literals into broken ranges
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        s = s.replace(/`/g, "'");
        // wiki names stack suffixes ("BladeMaster (Class) (0 AC)") - peel
        // until none remain, or the second one blocks the match
        let prev;
        do { prev = s; s = s.replace(TYPE_SUFFIX_RE, ""); } while (s !== prev);
        return s
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    /** Item name -> aqwwiki slug. Wikidot's own rules, in order:
        accented letters TRANSLITERATE ("Cocar da Legião" is cocar-da-legiao,
        "Dançarinos" keeps its c) - then every run of anything else becomes a
        single hyphen, so "(Un)Lucky Cat Hoodie" stays un-lucky-cat-hoodie. */
    function nameToSlug(name) {
        let s = String(name || "").toLowerCase();
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        }
        return s
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    /* A tab that outlives an extension reload keeps its old content script,
       and every API call from it rejects with "Extension context invalidated".
       Nothing useful can happen in that orphan - fail silent: get() answers
       with the caller's own defaults, set() and send() become no-ops. */
    /** normalizeName WITHOUT the type-suffix strip - for items whose real
        in-game name carries the parenthetical, like "Shadow Orb (Rare)". */
    function normalizeFull(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        return s.replace(/`/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
    }

    /** The ownership index: your inventory's copies, resolvable against the
        wiki's decorated names. One brain for the wiki layer, the popup
        search and the goal math.

        The wiki writes variant suffixes after a name (and stacks them:
        "BladeMaster (Class) (0 AC)"); the game's own names carry at most
        (Rare). Every trailing parenthetical is peeled and answered:
        - (Legend) needs a Legend-tagged copy (the API's Member flag);
          (Non-Legend) and (Free Player) need an untagged one.
        - (AC) and (0 AC) need an untagged copy ONLY when the name also
          has a (Legend) page (the shipped AQWE_LEGEND_PAGES set): there
          the Legend copy lights the Legend page and the price pages stay
          honestly dark - the ShadowFire pair. Where no Legend page
          exists, the pair is split by PRICE alone (DoomKnight (AC) and
          (0 AC) - ex-member classes carry the flag with no Legend page
          to catch it), so the flag says nothing and everything lights.
          (Non-AC) means bought with gold and CAN itself be Legend, so it
          never gates.
        - type suffixes ((Sword), (Pet), (Misc)...) answer to the copy's
          own API type - a copy has exactly one type, so this gate is
          safe. One API quirk: a literal "Misc" type ALWAYS means a
          Ground item, so the (Ground) gate accepts it and the (Misc)
          gate does not.
        - (Rare) matches only copies actually NAMED with it, and a bare
          link never lights because of a (Rare)-named copy.
        - numbered page variants ((1), (2)) all match: the inventory sees
          one name for both.
        - anything else ((Special), (Merge), (Quest)...) is wiki-side
          bookkeeping the inventory cannot see - no gating, any copy
          lights it (Blood Ancient (AC) and (Merge) both light from one
          Legend-tagged copy: no Legend page exists, and which variant
          you bought is unknowable, so the name match wins).
        A bare, suffix-free link carries no variant information at all: any
        non-(Rare) copy lights it. Spacing around "+" is ignored on both
        sides: the wiki spells the same item "Hat+ Locks" on its page and
        "Hat + Locks" in lists. */
    const WEAPON_TYPES = ["Sword", "Axe", "Gauntlet", "Dagger", "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand"];
    const TYPE_GATES = {};
    for (const t of [...WEAPON_TYPES, "Class", "Armor", "Helm", "Cape", "Pet", "Necklace", "Ground", "House", "Resource", "Note"]) {
        TYPE_GATES[t.toLowerCase()] = new Set([t]);
    }
    TYPE_GATES["battle pet"] = new Set(["Pet"]);
    TYPE_GATES["gun"] = new Set(["Gun", "HandGun", "Rifle"]);
    TYPE_GATES["weapon"] = new Set(WEAPON_TYPES);
    // API law, verified against a live inventory: a literal "Misc" type from
    // the API is ALWAYS a Ground item - the Misc category's real members
    // (Note, Resource, Item, Quest Item, Boost, Enhancement) each report
    // their own type string. House pieces report exactly House, Floor
    // Item or Wall Item.
    TYPE_GATES["misc"] = new Set(["Item", "Quest Item", "Resource", "Note", "Boost", "Enhancement"]);
    TYPE_GATES["item"] = TYPE_GATES["misc"];
    TYPE_GATES["ground"] = new Set(["Ground", "Misc"]);
    TYPE_GATES["house"] = new Set(["House"]);
    TYPE_GATES["house item"] = new Set(["Floor Item", "Wall Item", "House"]);
    TYPE_GATES["floor item"] = new Set(["Floor Item"]);
    TYPE_GATES["wall item"] = new Set(["Wall Item"]);

    function ownedIndex(items) {
        const tighten = (s) => s.replace(/\s*\+\s*/g, "+");
        const keyOf = (s) => tighten(normalizeName(String(s || "").replace(/\s*\(\d+\)\s*$/, "")));
        const map = new Map();
        for (const it of items || []) {
            const raw = String(it.n || "").replace(/\s+x\d+$/i, "");
            const key = keyOf(raw);
            const full = tighten(normalizeFull(raw));
            let entry = map.get(key);
            if (!entry) { entry = []; map.set(key, entry); }
            let c = entry.find((x) => x.full === full && x.t === it.t && x.m === !!it.m);
            if (!c) {
                c = { full, t: it.t || "", m: !!it.m, rare: /\(rare\)$/.test(full), qi: 0, qb: 0 };
                entry.push(c);
            }
            if (it.b) c.qb += it.q; else c.qi += it.q;
        }
        const legendSet = (typeof AQWE_LEGEND_PAGES !== "undefined" && AQWE_LEGEND_PAGES)
            ? new Set(AQWE_LEGEND_PAGES.split("|")) : null;
        function get(rawText) {
            const key = keyOf(rawText);
            const entry = map.get(key);
            if (!entry) return null;
            let full = tighten(normalizeFull(rawText));
            const sfxs = [];
            let m;
            while ((m = full.match(/\s*\(([^()]+)\)$/))) {
                full = full.slice(0, m.index);
                sfxs.push(m[1].trim());
            }
            const wantsRare = sfxs.includes("rare");
            let copies = entry.filter((c) => c.rare === wantsRare);
            for (const sfx of sfxs) {
                if (sfx === "legend") copies = copies.filter((c) => c.m);
                else if (sfx === "non-legend" || sfx === "free player") copies = copies.filter((c) => !c.m);
                else if (sfx === "ac" || sfx === "0 ac") {
                    // the flag arbitrates only when a Legend page exists to
                    // catch the Legend copy; a price pair alone says
                    // nothing about the lock
                    if (legendSet && legendSet.has(key)) copies = copies.filter((c) => !c.m);
                } else if (TYPE_GATES[sfx]) {
                    const ok = TYPE_GATES[sfx];
                    copies = copies.filter((c) => ok.has(c.t));
                }
            }
            if (!copies.length) return null;
            let qi = 0, qb = 0;
            for (const c of copies) { qi += c.qi; qb += c.qb; }
            return { qi, qb };
        }
        return { size: map.size, get };
    }

    const storage = {
        get: (keys) => api.storage.local.get(keys).catch(() =>
            (keys && typeof keys === "object" && !Array.isArray(keys)) ? { ...keys } : {}),
        set: (obj) => api.storage.local.set(obj).catch(() => {}),
    };

    const send = (msg) => api.runtime.sendMessage(msg).catch(() => ({ ok: false, error: "No response" }));
    const assetUrl = (path) => api.runtime.getURL(path);

    /* Telemetry counters (docs/TELEMETRY.md): numbers only, ever. count()
       buffers increments and flushes once things go quiet, so a hover
       spree costs one storage write, not thirty. Whether anything ever
       LEAVES the machine is decided elsewhere: the background sends the
       week's counters only when the user said yes AND a TELEMETRY_URL is
       configured. Counting locally is free and always safe. */
    let tmBuffer = null, tmTimer = 0;
    function count(key, n = 1) {
        if (!tmBuffer) tmBuffer = {};
        tmBuffer[key] = (tmBuffer[key] || 0) + n;
        clearTimeout(tmTimer);
        tmTimer = setTimeout(async () => {
            const buf = tmBuffer;
            tmBuffer = null;
            const st = await storage.get({ tmCounts: {} });
            for (const k of Object.keys(buf)) st.tmCounts[k] = (st.tmCounts[k] || 0) + buf[k];
            storage.set({ tmCounts: st.tmCounts });
        }, 1500);
    }

    return { api, normalizeName, normalizeFull, nameToSlug, ownedIndex, storage, send, assetUrl, count };
})();


/* ===== src/content/hover.js ===== */
/* AQW Wiki Enhanced - shared hover preview engine (v4).
   Used on the wiki (direct fetch) and on account.aq.com CharPage (via background).

   Image rules:
   - Pair images ONLY when the page tabs are Male/Female (armors/classes).
   - New/Old and combat-animation tabs -> first (New/normal) tab only.
   - Class skill icons are never previews.
   - Sizing is per CATEGORY (from the fetched page's breadcrumbs), so a helm
     never looms over an armor and square capes match rectangular ones.

   Link resolution:
   - Seasonal year slugs ("...-10"): if the page is missing OR has no art,
     retry without the two trailing digits (four-digit years are left alone).
   - Disambiguation pages follow Non-AC > Legend > AC > 0 AC; a caller-supplied
     preference ("class" on CharPage class rows, "armor" otherwise) wins first. */
"use strict";

const AQWEHover = (mode0, fetchHtml, owned) => {
    let mode = mode0;
    const cache = new Map();
    let card = null, showTimer = null, token = 0;
    let mouse = { x: 0, y: 0 };
    document.addEventListener("mousemove", (e) => { mouse = { x: e.clientX, y: e.clientY }; });

    const BAD = ["/image-tags/", "acsmall", "aclarge", "raresmall", "legendsmall", "membersmall", "classes-skills", "skill"];
    const okImg = (src) => src && !BAD.some((w) => src.toLowerCase().includes(w));
    const notExist = (html) => html.includes("This page doesn't exist yet");

    const WEAPON_CATS = ["Axes", "Bows", "Daggers", "Gauntlets", "Guns", "HandGuns", "Maces", "Polearms", "Rifles", "Staffs", "Swords", "Wands", "Whips"];
    function categoryOf(doc) {
        const crumbs = [...doc.querySelectorAll("#breadcrumbs a")].map((a) => a.textContent.trim());
        const c = crumbs[2] || crumbs[1] || "";
        if (WEAPON_CATS.includes(c)) return "weapon";
        if (c === "Armors" || c === "Classes") return "armor";
        if (c.startsWith("Helmets")) return "helm";
        if (c.startsWith("Capes")) return "cape";
        if (c === "Houses" || c.startsWith("Wall") || c.startsWith("Floor")) return "house";
        return "other";
    }

    // Art always loads over https: pages fetched through the background come
    // back as wikidot's http flavor, and secure surfaces (account.aq.com,
    // the extension's own pages) would refuse or double-handle http images.
    const httpsImg = (src) => src.replace(/^http:\/\//i, "https://");
    function pickImages(doc) {
        const labels = [...doc.querySelectorAll(".yui-nav a em")].map((e) => e.textContent.trim().toLowerCase());
        const tab0 = doc.querySelector("#wiki-tab-0-0 img");
        const tab1 = doc.querySelector("#wiki-tab-0-1 img");
        const images = [];
        const malePair = labels.length >= 2 && /male/.test(labels[0]) && /male/.test(labels[1]);
        if (malePair) {
            if (tab0 && okImg(tab0.src)) images.push(httpsImg(tab0.src));
            if (tab1 && okImg(tab1.src)) images.push(httpsImg(tab1.src));
        } else if (tab0 && okImg(tab0.src)) {
            images.push(httpsImg(tab0.src));
        }
        if (!images.length) {
            const any = [...doc.querySelectorAll("#page-content img")].find((i) => okImg(i.src));
            if (any) images.push(httpsImg(any.src));
        }
        return images;
    }

    async function fetchDoc(url, depth, prefer) {
        let html = await fetchHtml(url);

        // Missing seasonal slugs retry without their year: trailing two
        // digits ("frostmoglin-on-your-back-10"), trailing four
        // ("maximillian-arctic-armor-2011"), or a LEADING year
        // ("2017-new-year-s-ball" -> new-year-s-ball). "Unidentified NN"
        // is a canonical name, never a year. "+10"-style enhancement pages
        // exist, so the retry only ever fires when the page is missing.
        const yearRetries = [];
        if (/-\d{2}$/.test(url) && !/-\d{3,}$/.test(url) && !/unidentified/i.test(url)) {
            yearRetries.push(url.replace(/-\d{2}$/, ""));
        }
        if (/-(19|20)\d{2}$/.test(url)) yearRetries.push(url.replace(/-\d{4}$/, ""));
        const lead = url.match(/^(https?:\/\/[^/]+\/)(19|20)\d{2}-(.+)$/);
        if (lead) yearRetries.push(lead[1] + lead[3]);
        for (const alt of yearRetries) {
            if (!notExist(html)) break;
            const retry = await fetchHtml(alt);
            if (!notExist(retry)) html = retry;
        }
        if (notExist(html)) return null;

        let doc = new DOMParser().parseFromString(html, "text/html");

        // Page exists but is an artless stub (some seasonal stubs) -> try
        // the year-stripped candidates for art too.
        if (yearRetries.length && !pickImages(doc).length) {
            for (const alt of yearRetries) {
                const retry = await fetchHtml(alt);
                if (notExist(retry)) continue;
                const doc2 = new DOMParser().parseFromString(retry, "text/html");
                if (pickImages(doc2).length) { doc = doc2; break; }
            }
        }

        // Disambiguation: follow the best variant (images are shared across them).
        const bodyText = doc.querySelector("#page-content")?.textContent || "";
        if (depth < 2 && /usually refers to/i.test(bodyText)) {
            // Any caller preference becomes its "(type)" token - (sword) under a
            // Sword section, (cape) under Cape... Pets and houses need synonyms.
            const PREFER_SPECIAL = {
                pet: ["(pet)", "(battle"],
                house: ["(house", "(floor", "(wall"],
            };
            const preferTokens = PREFER_SPECIAL[prefer] || (prefer ? ["(" + prefer + ")"] : ["(armor)"]);
            // The disambiguation hierarchy: Free Player > Non-Legend >
            // Merge > Quest > Non-AC > Legend > AC > 0 AC > Special >
            // Permanent > Temporary > Infinity. The free tiers lead, then
            // Legend (Non-AC can mean Legend), then the AC prices, then
            // 0 AC (born from a 10k AC chest), then the niches. Mirrored
            // in tools/scrape.py SUFFIX_PRIORITY - change both, then
            // rerun `py tools/scrape.py build`.
            const priority = [
                ...preferTokens,
                "(free player)", "(non-legend)", "(merge)", "(quest)",
                "(non-ac)", "(legend)", "(ac)", "(0 ac)", "(special",
                "(permanent)", "(temporary)", "(infinity)",
            ];
            const links = [...doc.querySelectorAll("#page-content a[href^='/']")];
            let pick = null;
            for (const t of priority) {
                pick = links.find((a) => a.textContent.toLowerCase().includes(t));
                if (pick) break;
            }
            pick = pick || links[0];
            if (pick) {
                const base = url.match(/^https?:\/\/[^/]+/)[0];
                return fetchDoc(base + pick.getAttribute("href"), depth + 1, prefer);
            }
        }
        return doc;
    }

    async function getData(url, prefer) {
        const key = (prefer || "") + "|" + url;
        if (cache.has(key)) return cache.get(key);
        const doc = await fetchDoc(url, 0, prefer);
        if (!doc) { cache.set(key, null); return null; }

        const images = pickImages(doc);
        const text = doc.querySelector("#page-content")?.textContent || "";
        const grab = (re) => (text.match(re) || [])[1]?.trim().slice(0, 110) || "";
        // Warm the art while the pointer is still settling: the download
        // overlaps the show timer instead of starting after it - this is
        // most of the "sometimes it takes a second".
        for (const src of images) { const im = new Image(); im.src = src; }
        const data = !images.length ? null : {
            images,
            category: categoryOf(doc),
            title: doc.querySelector("#page-title")?.textContent.trim() || "",
            fields: {
                rarity: grab(/Rarity:\s*([^\n]+)/),
                location: grab(/Locations?:\s*([^\n]+)/),
                price: grab(/Price:\s*([^\n]+)/),
                sellback: grab(/Sellback:\s*([^\n]+)/),
                desc: grab(/Description:\s*([^\n]+)/),
            },
        };
        cache.set(key, data);
        return data;
    }

    function remove() { card?.remove(); card = null; }

    function place() {
        if (!card) return;
        const pad = 18, W = card.offsetWidth, H = card.offsetHeight;
        let x = mouse.x + pad;
        if (x + W > innerWidth - 8) x = mouse.x - W - pad;
        let y = mouse.y - H / 3;
        y = Math.max(8, Math.min(y, innerHeight - H - 8));
        card.style.left = Math.max(8, x) + "px";
        card.style.top = y + "px";
    }

    function show(data) {
        remove();
        if (typeof AQWE !== "undefined" && AQWE.count) AQWE.count("hoverShow");
        card = document.createElement("div");
        card.className = "aqwe-hover ctg-" + data.category + (data.images.length > 1 ? " pair" : "");
        const imgs = data.images.map((src) => {
            const img = document.createElement("img");
            img.src = src;
            card.appendChild(img);
            return img;
        });
        if (mode === "detailed") {
            const f = data.fields, cap = document.createElement("div");
            cap.className = "aqwe-hover-cap";
            const own = owned ? owned(data.title) : null;
            const nameCls = own === "inv" ? " aqwe-name-inv" : own === "bank" ? " aqwe-name-bank" : "";
            const row = (k, v) => v ? `<div><span class="aqwe-f">${k}</span>${v}</div>` : "";
            cap.innerHTML = `<div class="aqwe-hover-name${nameCls}">${data.title}</div>` +
                row("Rarity", f.rarity) + row("Location", f.location) +
                row("Price", f.price + (f.sellback ? ` · Sellback: ${f.sellback}` : "")) +
                (f.desc ? `<div class="aqwe-hover-desc">${f.desc}</div>` : "");
            card.appendChild(cap);
        }
        card.style.visibility = "hidden";
        document.body.appendChild(card);
        Promise.all(imgs.map((i) => i.decode().catch(() => {}))).then(() => {
            if (!card) return;
            // One sizing system for every single-image card, calibrated
            // against a hand-graded set of real wiki art:
            // - portraits (r <= 0.85) keep their category heights;
            // - squares sit at their category's square size;
            // - wide art ramps SMOOTHLY from that size to 620px, reaching
            //   full width at r = 1.9. No more ratio cliff where a 2.4
            //   sword ballooned to 735 while a 1.9 gauntlet stayed clipped
            //   at the container's old 560 cap.
            // Upscaling caps at 2.2x so small sources never turn to mush.
            if (imgs.length === 1) {
                const img = imgs[0];
                const w = img.naturalWidth, h = img.naturalHeight;
                if (w && h) {
                    const r = w / h;
                    const SQUARE_W = { helm: 320, cape: 400, armor: 340, weapon: 400, house: 340, other: 320 };
                    const PORTRAIT_H = { helm: 320, cape: 410, armor: 430, weapon: 360, house: 380, other: 360 };
                    const WIDE_MAX = { helm: 440, cape: 620, armor: 560, weapon: 620, house: 620, other: 620 };
                    const base = SQUARE_W[data.category] || 320;
                    let cssW;
                    if (r <= 0.85) {
                        cssW = Math.round((PORTRAIT_H[data.category] || 360) * r);
                    } else if (r <= 1.15) {
                        cssW = base;
                    } else {
                        const peak = WIDE_MAX[data.category] || 620;
                        cssW = Math.round(base + (peak - base) * Math.min(1, (r - 1.15) / 0.75));
                        // Super-horizontal art tapers back from the peak: full
                        // width up to r = 2, then sliding down so a 2.4 sword
                        // sits near 585 and a 3:1 staff near 530 - bigger than
                        // the old clipped days, calmer than a full 620 band.
                        if (r > 2) cssW = Math.max(530, cssW - Math.round((r - 2) * 90));
                        // The eye reads AREA, not width: mid-wide art at the
                        // full ramp looks huge next to a "just right" sword.
                        // Weapons/capes cap at that sword card's area; grounds,
                        // pets and misc (the "other" bucket) at a touch less.
                        // Houses keep their full 620 - graded exactly
                        // right as they are.
                        if (data.category === "weapon" || data.category === "cape") {
                            cssW = Math.min(cssW, Math.round(Math.sqrt(160000 * r)));
                        } else if (data.category === "other") {
                            cssW = Math.min(cssW, Math.round(Math.sqrt(140000 * r)));
                        }
                    }
                    cssW = Math.min(cssW, Math.round(w * 2.2));   // blur guard
                    img.style.width = cssW + "px";
                    img.style.maxWidth = "none";
                    img.style.maxHeight = "none";
                }
            }
            place();
            card.style.visibility = "visible";
        });
    }

    /* One hover ZONE at a time. The zone is whatever element the resolver
       anchors the preview to - a wiki link, or a whole spreadsheet cell.
       Moving between children of the same zone (the IoDA cells wrap their
       names in selection links, leaving hoverable strips above and below)
       neither restarts nor tears down the card: no more show-hide flicker
       while the pointer crosses a row. */
    let currentAnchor = null;

    function endHover() {
        token++;
        clearTimeout(showTimer);
        remove();
        currentAnchor = null;
    }

    document.addEventListener("mouseout", (e) => {
        if (!currentAnchor) return;
        if (!currentAnchor.contains(e.target)) return;                       // not our zone
        if (e.relatedTarget && currentAnchor.contains(e.relatedTarget)) return;   // still inside it
        endHover();
    });

    function beginHover(anchorEl, target) {
        if (anchorEl === currentAnchor) return;   // same zone - the card is up or on its way
        currentAnchor = anchorEl;
        const my = ++token;
        const dataP = getData(target.url, target.prefer).catch(() => null);
        clearTimeout(showTimer);
        showTimer = setTimeout(async () => {
            const data = await dataP;
            if (data && my === token && anchorEl.matches(":hover")) show(data);
        }, 60);
    }

    return {
        setMode(m) { mode = m; },
        /* Plain-text targets (inventory spreadsheet cells and the like). */
        attachCells(resolver) {
            document.addEventListener("mouseover", (e) => {
                if (mode === "off") return;
                if (e.target.closest("a")) return;      // links are handled by attach()
                const target = resolver(e.target);
                if (target) beginHover(target.anchor || e.target, target);
            });
        },
        attach(linkFilter) {
            document.addEventListener("mouseover", (e) => {
                if (mode === "off") return;
                const a = e.target.closest("a");
                let target = a && linkFilter(a);
                if (!target) return;
                if (typeof target === "string") target = { url: target };
                beginHover(target.anchor || a, target);
            });
        },
    };
};


/* ===== src/popup/goals.js ===== */
/* AQW Wiki Enhanced - Farm Goals page: reorder by drag, live progress bars. */
"use strict";

const WIKI = "http://aqwwiki.wikidot.com";
const list = document.getElementById("list");
let goals = [], inventoryMap = null;

init();

function setTheme(theme) {
    // data-theme drives this page's tokens; data-aqwe-theme drives hover.css
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.aqweTheme = theme;
    try { localStorage.setItem("aqwe-theme", theme); } catch {}   // pre-paint mirror
}

async function init() {
    const st = await AQWE.storage.get({ theme: "good", hoverMode: "clean", goals: [], inventory: null });
    setTheme(st.theme);
    goals = st.goals;
    inventoryMap = AQWE.ownedIndex(st.inventory && st.inventory.items);
    render();
    goals.forEach((g) => fillProgress(g.url));

    /* Hover previews on goal names - same engine as everywhere else */
    const hover = AQWEHover(st.hoverMode, async (url) => {
        const res = await AQWE.send({ type: "FETCH_WIKI_PAGE", url });
        if (!res || !res.ok) throw new Error(res && res.error || "fetch failed");
        return res.html;
    }, (title) => (inventoryMap.get(title) ? "inv" : null));
    hover.attach((a) => {
        const href = a.href || "";
        return href.includes("aqwwiki.wikidot.com/") ? { url: href } : null;
    });

    AQWE.api.storage.onChanged.addListener((ch, area) => {
        if (area !== "local") return;
        if (ch.theme) setTheme(ch.theme.newValue);
        if (ch.hoverMode) hover.setMode(ch.hoverMode.newValue);
    });
}

function render() {
    list.innerHTML = "";
    if (!goals.length) {
        list.innerHTML = '<p class="empty">No goals yet. Star any item on the wiki to add one.</p>';
        return;
    }
    goals.forEach((g, i) => {
        const card = document.createElement("div");
        card.className = "card";
        card.dataset.url = g.url;
        card.innerHTML =
            `<span class="handle" draggable="true" title="Drag to reorder">⋮⋮</span>` +
            `<span class="num">${i + 1}</span>` +
            `<span class="copy"><a href="${WIKI + g.url}" target="_blank"></a>` +
            `<span class="meter"><span class="bar"><span style="width:0%"></span></span><span class="pct"></span></span></span>` +
            `<button class="del" title="Remove goal">✕</button>`;
        card.querySelector("a").textContent = g.name;
        card.querySelector(".del").addEventListener("click", async () => {
            goals = goals.filter((x) => x.url !== g.url);
            await AQWE.storage.set({ goals });
            render();
            goals.forEach((x) => fillProgress(x.url, true));
        });
        wireDrag(card);
        list.appendChild(card);
    });
}

/* ---- drag to reorder (spring animation via CSS transitions) ---- */
let dragCard = null;
function wireDrag(card) {
    const handle = card.querySelector(".handle");
    handle.addEventListener("dragstart", (e) => {
        dragCard = card;
        card.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setDragImage(card, 20, 20);
    });
    handle.addEventListener("dragend", async () => {
        card.classList.remove("dragging");
        dragCard = null;
        // persist the new order + renumber
        const order = [...list.querySelectorAll(".card")].map((c) => c.dataset.url);
        goals.sort((a, b) => order.indexOf(a.url) - order.indexOf(b.url));
        await AQWE.storage.set({ goals });
        [...list.querySelectorAll(".num")].forEach((n, i) => (n.textContent = i + 1));
    });
    card.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (!dragCard || dragCard === card) return;
        const r = card.getBoundingClientRect();
        const before = e.clientY < r.top + r.height / 2;
        list.insertBefore(dragCard, before ? card : card.nextSibling);
    });
}

/* ---- progress: best merge recipe on the goal's page vs your inventory ---- */
async function fillProgress(url, force) {
    const el = list.querySelector(`.card[data-url="${CSS.escape(url)}"]`);
    if (!el) return;
    const pct = await goalPct(url, force, true);
    if (pct == null) {
        el.querySelector(".pct").textContent = "N/A";
        el.querySelector(".meter").title = "No merge recipe on this page";
        return;
    }
    el.querySelector(".pct").textContent = pct + "%";
    requestAnimationFrame(() => requestAnimationFrame(() => {
        el.querySelector(".bar span").style.width = pct + "%";
    }));
}

async function goalPct(url, force, name) {
    if (name) {
        const g = goals.find((x) => x.url === url);
        if (g && inventoryMap.get(g.name)) return 100;
    }
    const st = await AQWE.storage.get({ goalProgress: {} });
    const c = st.goalProgress[url];
    if (!force && c && Date.now() - c.at < 6 * 3600e3) return c.pct;
    const res = await AQWE.send({ type: "FETCH_WIKI_PAGE", url: WIKI + url }).catch(() => null);
    if (!res || !res.ok) return c ? c.pct : null;
    const doc = new DOMParser().parseFromString(res.html, "text/html");
    const pct = bestRecipePct(doc, inventoryMap);
    st.goalProgress[url] = { pct, at: Date.now() };
    await AQWE.storage.set({ goalProgress: st.goalProgress });
    return pct;
}

function bestRecipePct(doc, ownedMap) {
    let best = null;
    for (const li of doc.querySelectorAll("#page-content ul > li")) {
        if (!/^Merge the following/i.test(li.textContent.trim())) continue;
        const ul = li.querySelector("ul");
        if (!ul) continue;
        let sum = 0, n = 0;
        for (const row of ul.children) {
            const a = row.querySelector("a");
            if (!a) continue;
            const need = parseInt(((row.textContent.match(/x\s*([\d,]+)/i) || [])[1] || "1").replace(/,/g, ""), 10);
            const rec = ownedMap.get(a.textContent);
            const have = rec ? rec.qi + rec.qb : 0;
            sum += Math.min(have / need, 1);
            n++;
        }
        if (n) best = Math.max(best ?? 0, Math.round((sum / n) * 100));
    }
    return best;
}


}

function armoryPage() {
"use strict";
/* ===== src/common.js ===== */
/* AQW Wiki Enhanced - shared helpers (content scripts + popup) */
"use strict";

const AQWE = (() => {
    const api = AQWE_API;

    const TYPE_SUFFIX_RE = /\s*\((Class|Armor|Helm|Cape|Weapon|Pet|Battle Pet|Misc|Necklace|Ground|Sword|Dagger|Axe|Mace|Polearm|Staff|Wand|Bow|Gun|HandGun|Rifle|Whip|Gauntlet|House|House Item|Floor Item|Wall Item|Quest Item|Item|Resource|Note|Boost|0 AC|AC|Non-AC|Legend|Non-Legend|Member|Merge|Rare|Special Offer|Special|Permanent|Temporary|Free Player|Quest|Infinity|VIP|Monster|Skill|Enhancement)\)\s*$/i;

    /** Normalize an item name for cross-source matching (wiki <-> inventory).
        HOT PATH: the Armory and the wiki layer key thousands of names, and
        NFKC is by far the most expensive step - pure-ASCII names (nearly
        all of them) skip it and the non-ASCII quote/dash repairs entirely. */
    function normalizeName(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            // escapes, never literal unicode in regex source: a mis-decoded
            // load (any non-UTF-8 embedding) turns literals into broken ranges
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        s = s.replace(/`/g, "'");
        // wiki names stack suffixes ("BladeMaster (Class) (0 AC)") - peel
        // until none remain, or the second one blocks the match
        let prev;
        do { prev = s; s = s.replace(TYPE_SUFFIX_RE, ""); } while (s !== prev);
        return s
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    /** Item name -> aqwwiki slug. Wikidot's own rules, in order:
        accented letters TRANSLITERATE ("Cocar da Legião" is cocar-da-legiao,
        "Dançarinos" keeps its c) - then every run of anything else becomes a
        single hyphen, so "(Un)Lucky Cat Hoodie" stays un-lucky-cat-hoodie. */
    function nameToSlug(name) {
        let s = String(name || "").toLowerCase();
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        }
        return s
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    /* A tab that outlives an extension reload keeps its old content script,
       and every API call from it rejects with "Extension context invalidated".
       Nothing useful can happen in that orphan - fail silent: get() answers
       with the caller's own defaults, set() and send() become no-ops. */
    /** normalizeName WITHOUT the type-suffix strip - for items whose real
        in-game name carries the parenthetical, like "Shadow Orb (Rare)". */
    function normalizeFull(name) {
        let s = String(name || "");
        if (/[^\x00-\x7F]/.test(s)) {
            s = s.normalize("NFKC").replace(/[\u2018\u2019\u02bc\u00b4]/g, "'").replace(/[\u2013\u2014\u2212]/g, "-");
        }
        return s.replace(/`/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
    }

    /** The ownership index: your inventory's copies, resolvable against the
        wiki's decorated names. One brain for the wiki layer, the popup
        search and the goal math.

        The wiki writes variant suffixes after a name (and stacks them:
        "BladeMaster (Class) (0 AC)"); the game's own names carry at most
        (Rare). Every trailing parenthetical is peeled and answered:
        - (Legend) needs a Legend-tagged copy (the API's Member flag);
          (Non-Legend) and (Free Player) need an untagged one.
        - (AC) and (0 AC) need an untagged copy ONLY when the name also
          has a (Legend) page (the shipped AQWE_LEGEND_PAGES set): there
          the Legend copy lights the Legend page and the price pages stay
          honestly dark - the ShadowFire pair. Where no Legend page
          exists, the pair is split by PRICE alone (DoomKnight (AC) and
          (0 AC) - ex-member classes carry the flag with no Legend page
          to catch it), so the flag says nothing and everything lights.
          (Non-AC) means bought with gold and CAN itself be Legend, so it
          never gates.
        - type suffixes ((Sword), (Pet), (Misc)...) answer to the copy's
          own API type - a copy has exactly one type, so this gate is
          safe. One API quirk: a literal "Misc" type ALWAYS means a
          Ground item, so the (Ground) gate accepts it and the (Misc)
          gate does not.
        - (Rare) matches only copies actually NAMED with it, and a bare
          link never lights because of a (Rare)-named copy.
        - numbered page variants ((1), (2)) all match: the inventory sees
          one name for both.
        - anything else ((Special), (Merge), (Quest)...) is wiki-side
          bookkeeping the inventory cannot see - no gating, any copy
          lights it (Blood Ancient (AC) and (Merge) both light from one
          Legend-tagged copy: no Legend page exists, and which variant
          you bought is unknowable, so the name match wins).
        A bare, suffix-free link carries no variant information at all: any
        non-(Rare) copy lights it. Spacing around "+" is ignored on both
        sides: the wiki spells the same item "Hat+ Locks" on its page and
        "Hat + Locks" in lists. */
    const WEAPON_TYPES = ["Sword", "Axe", "Gauntlet", "Dagger", "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand"];
    const TYPE_GATES = {};
    for (const t of [...WEAPON_TYPES, "Class", "Armor", "Helm", "Cape", "Pet", "Necklace", "Ground", "House", "Resource", "Note"]) {
        TYPE_GATES[t.toLowerCase()] = new Set([t]);
    }
    TYPE_GATES["battle pet"] = new Set(["Pet"]);
    TYPE_GATES["gun"] = new Set(["Gun", "HandGun", "Rifle"]);
    TYPE_GATES["weapon"] = new Set(WEAPON_TYPES);
    // API law, verified against a live inventory: a literal "Misc" type from
    // the API is ALWAYS a Ground item - the Misc category's real members
    // (Note, Resource, Item, Quest Item, Boost, Enhancement) each report
    // their own type string. House pieces report exactly House, Floor
    // Item or Wall Item.
    TYPE_GATES["misc"] = new Set(["Item", "Quest Item", "Resource", "Note", "Boost", "Enhancement"]);
    TYPE_GATES["item"] = TYPE_GATES["misc"];
    TYPE_GATES["ground"] = new Set(["Ground", "Misc"]);
    TYPE_GATES["house"] = new Set(["House"]);
    TYPE_GATES["house item"] = new Set(["Floor Item", "Wall Item", "House"]);
    TYPE_GATES["floor item"] = new Set(["Floor Item"]);
    TYPE_GATES["wall item"] = new Set(["Wall Item"]);

    function ownedIndex(items) {
        const tighten = (s) => s.replace(/\s*\+\s*/g, "+");
        const keyOf = (s) => tighten(normalizeName(String(s || "").replace(/\s*\(\d+\)\s*$/, "")));
        const map = new Map();
        for (const it of items || []) {
            const raw = String(it.n || "").replace(/\s+x\d+$/i, "");
            const key = keyOf(raw);
            const full = tighten(normalizeFull(raw));
            let entry = map.get(key);
            if (!entry) { entry = []; map.set(key, entry); }
            let c = entry.find((x) => x.full === full && x.t === it.t && x.m === !!it.m);
            if (!c) {
                c = { full, t: it.t || "", m: !!it.m, rare: /\(rare\)$/.test(full), qi: 0, qb: 0 };
                entry.push(c);
            }
            if (it.b) c.qb += it.q; else c.qi += it.q;
        }
        const legendSet = (typeof AQWE_LEGEND_PAGES !== "undefined" && AQWE_LEGEND_PAGES)
            ? new Set(AQWE_LEGEND_PAGES.split("|")) : null;
        function get(rawText) {
            const key = keyOf(rawText);
            const entry = map.get(key);
            if (!entry) return null;
            let full = tighten(normalizeFull(rawText));
            const sfxs = [];
            let m;
            while ((m = full.match(/\s*\(([^()]+)\)$/))) {
                full = full.slice(0, m.index);
                sfxs.push(m[1].trim());
            }
            const wantsRare = sfxs.includes("rare");
            let copies = entry.filter((c) => c.rare === wantsRare);
            for (const sfx of sfxs) {
                if (sfx === "legend") copies = copies.filter((c) => c.m);
                else if (sfx === "non-legend" || sfx === "free player") copies = copies.filter((c) => !c.m);
                else if (sfx === "ac" || sfx === "0 ac") {
                    // the flag arbitrates only when a Legend page exists to
                    // catch the Legend copy; a price pair alone says
                    // nothing about the lock
                    if (legendSet && legendSet.has(key)) copies = copies.filter((c) => !c.m);
                } else if (TYPE_GATES[sfx]) {
                    const ok = TYPE_GATES[sfx];
                    copies = copies.filter((c) => ok.has(c.t));
                }
            }
            if (!copies.length) return null;
            let qi = 0, qb = 0;
            for (const c of copies) { qi += c.qi; qb += c.qb; }
            return { qi, qb };
        }
        return { size: map.size, get };
    }

    const storage = {
        get: (keys) => api.storage.local.get(keys).catch(() =>
            (keys && typeof keys === "object" && !Array.isArray(keys)) ? { ...keys } : {}),
        set: (obj) => api.storage.local.set(obj).catch(() => {}),
    };

    const send = (msg) => api.runtime.sendMessage(msg).catch(() => ({ ok: false, error: "No response" }));
    const assetUrl = (path) => api.runtime.getURL(path);

    /* Telemetry counters (docs/TELEMETRY.md): numbers only, ever. count()
       buffers increments and flushes once things go quiet, so a hover
       spree costs one storage write, not thirty. Whether anything ever
       LEAVES the machine is decided elsewhere: the background sends the
       week's counters only when the user said yes AND a TELEMETRY_URL is
       configured. Counting locally is free and always safe. */
    let tmBuffer = null, tmTimer = 0;
    function count(key, n = 1) {
        if (!tmBuffer) tmBuffer = {};
        tmBuffer[key] = (tmBuffer[key] || 0) + n;
        clearTimeout(tmTimer);
        tmTimer = setTimeout(async () => {
            const buf = tmBuffer;
            tmBuffer = null;
            const st = await storage.get({ tmCounts: {} });
            for (const k of Object.keys(buf)) st.tmCounts[k] = (st.tmCounts[k] || 0) + buf[k];
            storage.set({ tmCounts: st.tmCounts });
        }, 1500);
    }

    return { api, normalizeName, normalizeFull, nameToSlug, ownedIndex, storage, send, assetUrl, count };
})();


/* ===== src/content/hover.js ===== */
/* AQW Wiki Enhanced - shared hover preview engine (v4).
   Used on the wiki (direct fetch) and on account.aq.com CharPage (via background).

   Image rules:
   - Pair images ONLY when the page tabs are Male/Female (armors/classes).
   - New/Old and combat-animation tabs -> first (New/normal) tab only.
   - Class skill icons are never previews.
   - Sizing is per CATEGORY (from the fetched page's breadcrumbs), so a helm
     never looms over an armor and square capes match rectangular ones.

   Link resolution:
   - Seasonal year slugs ("...-10"): if the page is missing OR has no art,
     retry without the two trailing digits (four-digit years are left alone).
   - Disambiguation pages follow Non-AC > Legend > AC > 0 AC; a caller-supplied
     preference ("class" on CharPage class rows, "armor" otherwise) wins first. */
"use strict";

const AQWEHover = (mode0, fetchHtml, owned) => {
    let mode = mode0;
    const cache = new Map();
    let card = null, showTimer = null, token = 0;
    let mouse = { x: 0, y: 0 };
    document.addEventListener("mousemove", (e) => { mouse = { x: e.clientX, y: e.clientY }; });

    const BAD = ["/image-tags/", "acsmall", "aclarge", "raresmall", "legendsmall", "membersmall", "classes-skills", "skill"];
    const okImg = (src) => src && !BAD.some((w) => src.toLowerCase().includes(w));
    const notExist = (html) => html.includes("This page doesn't exist yet");

    const WEAPON_CATS = ["Axes", "Bows", "Daggers", "Gauntlets", "Guns", "HandGuns", "Maces", "Polearms", "Rifles", "Staffs", "Swords", "Wands", "Whips"];
    function categoryOf(doc) {
        const crumbs = [...doc.querySelectorAll("#breadcrumbs a")].map((a) => a.textContent.trim());
        const c = crumbs[2] || crumbs[1] || "";
        if (WEAPON_CATS.includes(c)) return "weapon";
        if (c === "Armors" || c === "Classes") return "armor";
        if (c.startsWith("Helmets")) return "helm";
        if (c.startsWith("Capes")) return "cape";
        if (c === "Houses" || c.startsWith("Wall") || c.startsWith("Floor")) return "house";
        return "other";
    }

    // Art always loads over https: pages fetched through the background come
    // back as wikidot's http flavor, and secure surfaces (account.aq.com,
    // the extension's own pages) would refuse or double-handle http images.
    const httpsImg = (src) => src.replace(/^http:\/\//i, "https://");
    function pickImages(doc) {
        const labels = [...doc.querySelectorAll(".yui-nav a em")].map((e) => e.textContent.trim().toLowerCase());
        const tab0 = doc.querySelector("#wiki-tab-0-0 img");
        const tab1 = doc.querySelector("#wiki-tab-0-1 img");
        const images = [];
        const malePair = labels.length >= 2 && /male/.test(labels[0]) && /male/.test(labels[1]);
        if (malePair) {
            if (tab0 && okImg(tab0.src)) images.push(httpsImg(tab0.src));
            if (tab1 && okImg(tab1.src)) images.push(httpsImg(tab1.src));
        } else if (tab0 && okImg(tab0.src)) {
            images.push(httpsImg(tab0.src));
        }
        if (!images.length) {
            const any = [...doc.querySelectorAll("#page-content img")].find((i) => okImg(i.src));
            if (any) images.push(httpsImg(any.src));
        }
        return images;
    }

    async function fetchDoc(url, depth, prefer) {
        let html = await fetchHtml(url);

        // Missing seasonal slugs retry without their year: trailing two
        // digits ("frostmoglin-on-your-back-10"), trailing four
        // ("maximillian-arctic-armor-2011"), or a LEADING year
        // ("2017-new-year-s-ball" -> new-year-s-ball). "Unidentified NN"
        // is a canonical name, never a year. "+10"-style enhancement pages
        // exist, so the retry only ever fires when the page is missing.
        const yearRetries = [];
        if (/-\d{2}$/.test(url) && !/-\d{3,}$/.test(url) && !/unidentified/i.test(url)) {
            yearRetries.push(url.replace(/-\d{2}$/, ""));
        }
        if (/-(19|20)\d{2}$/.test(url)) yearRetries.push(url.replace(/-\d{4}$/, ""));
        const lead = url.match(/^(https?:\/\/[^/]+\/)(19|20)\d{2}-(.+)$/);
        if (lead) yearRetries.push(lead[1] + lead[3]);
        for (const alt of yearRetries) {
            if (!notExist(html)) break;
            const retry = await fetchHtml(alt);
            if (!notExist(retry)) html = retry;
        }
        if (notExist(html)) return null;

        let doc = new DOMParser().parseFromString(html, "text/html");

        // Page exists but is an artless stub (some seasonal stubs) -> try
        // the year-stripped candidates for art too.
        if (yearRetries.length && !pickImages(doc).length) {
            for (const alt of yearRetries) {
                const retry = await fetchHtml(alt);
                if (notExist(retry)) continue;
                const doc2 = new DOMParser().parseFromString(retry, "text/html");
                if (pickImages(doc2).length) { doc = doc2; break; }
            }
        }

        // Disambiguation: follow the best variant (images are shared across them).
        const bodyText = doc.querySelector("#page-content")?.textContent || "";
        if (depth < 2 && /usually refers to/i.test(bodyText)) {
            // Any caller preference becomes its "(type)" token - (sword) under a
            // Sword section, (cape) under Cape... Pets and houses need synonyms.
            const PREFER_SPECIAL = {
                pet: ["(pet)", "(battle"],
                house: ["(house", "(floor", "(wall"],
            };
            const preferTokens = PREFER_SPECIAL[prefer] || (prefer ? ["(" + prefer + ")"] : ["(armor)"]);
            // The disambiguation hierarchy: Free Player > Non-Legend >
            // Merge > Quest > Non-AC > Legend > AC > 0 AC > Special >
            // Permanent > Temporary > Infinity. The free tiers lead, then
            // Legend (Non-AC can mean Legend), then the AC prices, then
            // 0 AC (born from a 10k AC chest), then the niches. Mirrored
            // in tools/scrape.py SUFFIX_PRIORITY - change both, then
            // rerun `py tools/scrape.py build`.
            const priority = [
                ...preferTokens,
                "(free player)", "(non-legend)", "(merge)", "(quest)",
                "(non-ac)", "(legend)", "(ac)", "(0 ac)", "(special",
                "(permanent)", "(temporary)", "(infinity)",
            ];
            const links = [...doc.querySelectorAll("#page-content a[href^='/']")];
            let pick = null;
            for (const t of priority) {
                pick = links.find((a) => a.textContent.toLowerCase().includes(t));
                if (pick) break;
            }
            pick = pick || links[0];
            if (pick) {
                const base = url.match(/^https?:\/\/[^/]+/)[0];
                return fetchDoc(base + pick.getAttribute("href"), depth + 1, prefer);
            }
        }
        return doc;
    }

    async function getData(url, prefer) {
        const key = (prefer || "") + "|" + url;
        if (cache.has(key)) return cache.get(key);
        const doc = await fetchDoc(url, 0, prefer);
        if (!doc) { cache.set(key, null); return null; }

        const images = pickImages(doc);
        const text = doc.querySelector("#page-content")?.textContent || "";
        const grab = (re) => (text.match(re) || [])[1]?.trim().slice(0, 110) || "";
        // Warm the art while the pointer is still settling: the download
        // overlaps the show timer instead of starting after it - this is
        // most of the "sometimes it takes a second".
        for (const src of images) { const im = new Image(); im.src = src; }
        const data = !images.length ? null : {
            images,
            category: categoryOf(doc),
            title: doc.querySelector("#page-title")?.textContent.trim() || "",
            fields: {
                rarity: grab(/Rarity:\s*([^\n]+)/),
                location: grab(/Locations?:\s*([^\n]+)/),
                price: grab(/Price:\s*([^\n]+)/),
                sellback: grab(/Sellback:\s*([^\n]+)/),
                desc: grab(/Description:\s*([^\n]+)/),
            },
        };
        cache.set(key, data);
        return data;
    }

    function remove() { card?.remove(); card = null; }

    function place() {
        if (!card) return;
        const pad = 18, W = card.offsetWidth, H = card.offsetHeight;
        let x = mouse.x + pad;
        if (x + W > innerWidth - 8) x = mouse.x - W - pad;
        let y = mouse.y - H / 3;
        y = Math.max(8, Math.min(y, innerHeight - H - 8));
        card.style.left = Math.max(8, x) + "px";
        card.style.top = y + "px";
    }

    function show(data) {
        remove();
        if (typeof AQWE !== "undefined" && AQWE.count) AQWE.count("hoverShow");
        card = document.createElement("div");
        card.className = "aqwe-hover ctg-" + data.category + (data.images.length > 1 ? " pair" : "");
        const imgs = data.images.map((src) => {
            const img = document.createElement("img");
            img.src = src;
            card.appendChild(img);
            return img;
        });
        if (mode === "detailed") {
            const f = data.fields, cap = document.createElement("div");
            cap.className = "aqwe-hover-cap";
            const own = owned ? owned(data.title) : null;
            const nameCls = own === "inv" ? " aqwe-name-inv" : own === "bank" ? " aqwe-name-bank" : "";
            const row = (k, v) => v ? `<div><span class="aqwe-f">${k}</span>${v}</div>` : "";
            cap.innerHTML = `<div class="aqwe-hover-name${nameCls}">${data.title}</div>` +
                row("Rarity", f.rarity) + row("Location", f.location) +
                row("Price", f.price + (f.sellback ? ` · Sellback: ${f.sellback}` : "")) +
                (f.desc ? `<div class="aqwe-hover-desc">${f.desc}</div>` : "");
            card.appendChild(cap);
        }
        card.style.visibility = "hidden";
        document.body.appendChild(card);
        Promise.all(imgs.map((i) => i.decode().catch(() => {}))).then(() => {
            if (!card) return;
            // One sizing system for every single-image card, calibrated
            // against a hand-graded set of real wiki art:
            // - portraits (r <= 0.85) keep their category heights;
            // - squares sit at their category's square size;
            // - wide art ramps SMOOTHLY from that size to 620px, reaching
            //   full width at r = 1.9. No more ratio cliff where a 2.4
            //   sword ballooned to 735 while a 1.9 gauntlet stayed clipped
            //   at the container's old 560 cap.
            // Upscaling caps at 2.2x so small sources never turn to mush.
            if (imgs.length === 1) {
                const img = imgs[0];
                const w = img.naturalWidth, h = img.naturalHeight;
                if (w && h) {
                    const r = w / h;
                    const SQUARE_W = { helm: 320, cape: 400, armor: 340, weapon: 400, house: 340, other: 320 };
                    const PORTRAIT_H = { helm: 320, cape: 410, armor: 430, weapon: 360, house: 380, other: 360 };
                    const WIDE_MAX = { helm: 440, cape: 620, armor: 560, weapon: 620, house: 620, other: 620 };
                    const base = SQUARE_W[data.category] || 320;
                    let cssW;
                    if (r <= 0.85) {
                        cssW = Math.round((PORTRAIT_H[data.category] || 360) * r);
                    } else if (r <= 1.15) {
                        cssW = base;
                    } else {
                        const peak = WIDE_MAX[data.category] || 620;
                        cssW = Math.round(base + (peak - base) * Math.min(1, (r - 1.15) / 0.75));
                        // Super-horizontal art tapers back from the peak: full
                        // width up to r = 2, then sliding down so a 2.4 sword
                        // sits near 585 and a 3:1 staff near 530 - bigger than
                        // the old clipped days, calmer than a full 620 band.
                        if (r > 2) cssW = Math.max(530, cssW - Math.round((r - 2) * 90));
                        // The eye reads AREA, not width: mid-wide art at the
                        // full ramp looks huge next to a "just right" sword.
                        // Weapons/capes cap at that sword card's area; grounds,
                        // pets and misc (the "other" bucket) at a touch less.
                        // Houses keep their full 620 - graded exactly
                        // right as they are.
                        if (data.category === "weapon" || data.category === "cape") {
                            cssW = Math.min(cssW, Math.round(Math.sqrt(160000 * r)));
                        } else if (data.category === "other") {
                            cssW = Math.min(cssW, Math.round(Math.sqrt(140000 * r)));
                        }
                    }
                    cssW = Math.min(cssW, Math.round(w * 2.2));   // blur guard
                    img.style.width = cssW + "px";
                    img.style.maxWidth = "none";
                    img.style.maxHeight = "none";
                }
            }
            place();
            card.style.visibility = "visible";
        });
    }

    /* One hover ZONE at a time. The zone is whatever element the resolver
       anchors the preview to - a wiki link, or a whole spreadsheet cell.
       Moving between children of the same zone (the IoDA cells wrap their
       names in selection links, leaving hoverable strips above and below)
       neither restarts nor tears down the card: no more show-hide flicker
       while the pointer crosses a row. */
    let currentAnchor = null;

    function endHover() {
        token++;
        clearTimeout(showTimer);
        remove();
        currentAnchor = null;
    }

    document.addEventListener("mouseout", (e) => {
        if (!currentAnchor) return;
        if (!currentAnchor.contains(e.target)) return;                       // not our zone
        if (e.relatedTarget && currentAnchor.contains(e.relatedTarget)) return;   // still inside it
        endHover();
    });

    function beginHover(anchorEl, target) {
        if (anchorEl === currentAnchor) return;   // same zone - the card is up or on its way
        currentAnchor = anchorEl;
        const my = ++token;
        const dataP = getData(target.url, target.prefer).catch(() => null);
        clearTimeout(showTimer);
        showTimer = setTimeout(async () => {
            const data = await dataP;
            if (data && my === token && anchorEl.matches(":hover")) show(data);
        }, 60);
    }

    return {
        setMode(m) { mode = m; },
        /* Plain-text targets (inventory spreadsheet cells and the like). */
        attachCells(resolver) {
            document.addEventListener("mouseover", (e) => {
                if (mode === "off") return;
                if (e.target.closest("a")) return;      // links are handled by attach()
                const target = resolver(e.target);
                if (target) beginHover(target.anchor || e.target, target);
            });
        },
        attach(linkFilter) {
            document.addEventListener("mouseover", (e) => {
                if (mode === "off") return;
                const a = e.target.closest("a");
                let target = a && linkFilter(a);
                if (!target) return;
                if (typeof target === "string") target = { url: target };
                beginHover(target.anchor || a, target);
            });
        },
    };
};


/* ===== src/armory/armory.js ===== */
/* AQW Wiki Enhanced - the Armory: your synced inventory in the game's own
   order, with search, rarity filters, acquire dates and hover previews.
   design/armory.html is the blessed spec; this mirrors it with real data. */
"use strict";

const WIKI = "http://aqwwiki.wikidot.com";
const PAGE = 400;
const NEW_MS = 7 * 864e5;   // acquired within a week (and not banked) = New

/* Game order: Misc types first, then the weapon types in the game's
   sequence, then Class, Armor, Helm, Cape, Pet, Ground, Necklace, House.
   The Misc TAB sits near the end of the bag bar; game-order sorting still
   puts Misc items first, exactly like the game. */
const MISC_TYPES = ["Note", "Resource", "Item", "Quest Item", "Boost", "Enhancement"];
const WEAPON_TYPES = ["Sword", "Axe", "Gauntlet", "Dagger", "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand"];
const HOUSE_SUBS = [["House Design", "House"], ["Wall Item Design", "Wall Item"], ["Floor Item Design", "Floor Item"]];
const CATS = {
    Misc: MISC_TYPES, Weapon: WEAPON_TYPES, Class: ["Class"], Armor: ["Armor"], Helm: ["Helm"],
    Cape: ["Cape"], Pet: ["Pet"], Ground: ["Ground"], Necklace: ["Necklace"],
    House: ["House", "Wall Item", "Floor Item"],
};
const TYPE_PREFER = {};
for (const t of ["Class", "Armor", "Helm", "Cape", "Sword", "Axe", "Gauntlet", "Dagger",
    "HandGun", "Rifle", "Gun", "Whip", "Bow", "Mace", "Polearm", "Staff", "Wand",
    "Pet", "Necklace", "Ground"]) TYPE_PREFER[t] = t.toLowerCase();
for (const t of ["House", "Wall Item", "Floor Item"]) TYPE_PREFER[t] = "house";
for (const t of ["Note", "Resource", "Item", "Quest Item", "Boost", "Enhancement"]) TYPE_PREFER[t] = "misc";
const TYPE_ORDER = [...MISC_TYPES, ...WEAPON_TYPES, "Class", "Armor", "Helm", "Cape", "Pet", "Ground", "Necklace", "House", "Wall Item", "Floor Item"];

/* Rarity -> color family (docs/rarities.md is the law). Order matters:
   rainbow and merch outrank the word-Rare test (Super Ultra Rare,
   Collector's Rare). The wiki names one tier several ways (Seasonal/
   Seasonal Item, Legendary/Legendary Item, Event/Event Item, Collector/
   Collector's Rare) - each pair shares a family, displayed verbatim. */
const RAINBOW = new Set(["Super Ultra Rare", "Super Mega Ultra Rare", "Benevolent", "Founder", "Custom Item"]);
// Kickstarter Backer alone keeps the slate violet: funded-the-game items,
// beyond IoDA, above the yellow merch tier. Infinity items are (for now)
// just the other game's normal items - they render neutral gray.
const INFINITY_TIER = new Set(["Kickstarter Backer"]);
const HARD = new Set(["Epic", "Expensive", "Impossible", "1% Drop", "5% Drop"]);
const CHANNEL = new Set(["Upgrade Pack", "Achievement Tracker", "Verification Shop"]);
const MERCH = new Set(["Collector", "Collector's Rare", "Promotional Item"]);
const SEASONAL = new Set(["Seasonal", "Seasonal Item"]);
function rarityFamily(r) {
    if (r === "God") return "rar-god";
    if (RAINBOW.has(r)) return "rar-rainbow";
    if (INFINITY_TIER.has(r)) return "rar-infinity";
    if (r === "Champion") return "rar-champion";
    if (r === "Artifact") return "rar-artifact";
    if (SEASONAL.has(r)) return "rar-seasonal";
    if (r === "Frostval Gifting") return "rar-frostval";
    if (r === "Legendary" || r === "Legendary Item") return "rar-prestige";
    if (HARD.has(r)) return "rar-hard";
    if (CHANNEL.has(r)) return "rar-channel";
    if (MERCH.has(r)) return "rar-merch";
    if (/(^|\s|-)rare(\s|$)/i.test(r) || r === "Limited Quantity" || r.startsWith("Limited Time")) return "rar-gone";
    return "";
}
/* The Tier order: rainbow above all; then Kickstarter
   Backer (funded-the-game, beyond IoDA, code-bearing); yellow merch sits
   beyond IoDA's reach too; cyan Frostval is the donation niche; green Rare
   is the fuel of the economy; then the farming chain red > gold > orange >
   purple > pink; blue shop tiers are purchasable; gray is everyday (AQW
   Infinity items live here now); unranked data sorts last. */
const TIER_RANK = {
    "rar-god": -1,   // above everything - see loadItems for how one is born
    "rar-rainbow": 0, "rar-infinity": 1, "rar-merch": 2, "rar-frostval": 3,
    "rar-gone": 4, "rar-champion": 5, "rar-prestige": 6, "rar-artifact": 7,
    "rar-hard": 8, "rar-seasonal": 9, "rar-channel": 10, "": 11,
};
/* The same patience the hover engine has: exact name first, then the
   seasonal year strips - trailing two digits (Reign Doggy 11), trailing
   four (Maximillian Arctic Armor 2011), leading four (2017 New Year's
   Ball). "+10" enhancement names never match (the space guard), and
   Unidentified NN is a real name, not a year. */
function nameCandidates(k, full) {
    const out = [];
    if (full && full !== k) out.push({ k: full, year: false });   // literal name first
    out.push({ k, year: false });
    const m2 = k.match(/^(.*\S) \d{2}$/);
    if (m2 && !/unidentified/i.test(k)) out.push({ k: m2[1], year: true });
    const m4 = k.match(/^(.*\S) (?:19|20)\d{2}$/);
    if (m4) out.push({ k: m4[1], year: true });
    const lead = k.match(/^(?:19|20)\d{2} (.*)$/);
    if (lead) out.push({ k: lead[1], year: true });
    return out;
}
const BOOST_NAME_RE = /boost!?(\s*\(|\s*$)|\((?:\d+\s*min|\d+\s*hrs?)\)/i;

const BAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8V7a6 6 0 0 1 12 0v1"/><path d="M4 8h16l-1.3 12a2 2 0 0 1-2 1.8H7.3a2 2 0 0 1-2-1.8z"/></svg>';
const BANK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h18M5 10V7l7-4 7 4v3M6 10v8M10 10v8M14 10v8M18 10v8M4 21h16"/></svg>';
const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>';

let items = [];             // {n, q, t, b, c, m, a} straight from the sync
let scope = "all", cat = "All", type = null, order = "game", onlyNew = false, shown = PAGE;
const rarityOn = new Set();

/* Computed ONCE: Object.keys over the 47k-entry rarity map costs ~3ms per
   call - inside the row loop that was 1.2s per render. The dataset never
   changes while the page lives. */
const RARITY_DB = (typeof AQWE_RARITIES !== "undefined") && Object.keys(AQWE_RARITIES).length > 0;
const rarityKnown = () => RARITY_DB;
// Banking an item is acknowledging it - the New mark's job is done.
const isNew = (it) => !it.b && it.ts && (Date.now() - it.ts) <= NEW_MS;

/* PERFORMANCE CONTRACT: AQWE.normalizeName runs exactly once per item, right
   here. Renders, sorts, counts and hover lookups all read the precomputed
   fields (it.k = key, it.r = rarity) - the page stays instant at any
   inventory size. Never call normalizeName inside render paths. */
let ownedMap = new Map();   // normalized name -> "inv" | "bank" (hover lookups)
function loadItems(inv) {
    const raw = (inv && Array.isArray(inv.items)) ? inv.items : [];
    const wikiTypes = (typeof AQWE_WIKI_TYPES !== "undefined") ? AQWE_WIKI_TYPES : {};
    const rarities = (typeof AQWE_RARITIES !== "undefined") ? AQWE_RARITIES : {};
    const known = (typeof AQWE_WIKI_NAMES !== "undefined" && AQWE_WIKI_NAMES)
        ? new Set(AQWE_WIKI_NAMES.split("|")) : null;
    // an item acquired after the dataset was built may simply be NEWER
    // than the crawl - absence from the name list proves nothing about
    // it, so the God tier waits for the next refresh (+1 day of slack)
    const dataAt = (typeof AQWE_RARITIES_AT !== "undefined") ? +new Date(AQWE_RARITIES_AT) + 864e5 : 0;
    ownedMap = new Map();
    items = raw.map((it) => {
        const k = AQWE.normalizeName(it.n);
        // API LAW: a literal "Misc" type is ALWAYS a Ground item (the Misc
        // category's real members report their own types). The wiki's own
        // category still wins whenever it knows better.
        let t = wikiTypes[k] || (it.t === "Misc" ? "Ground" : it.t);
        // Boost items carry their own uniform - "... Boost! (20 min)" - but
        // the API files them as plain Items; the name says otherwise.
        if (t !== "Boost" && MISC_TYPES.includes(t) && BOOST_NAME_RE.test(it.n)) t = "Boost";
        if (!it.b) ownedMap.set(k, "inv");
        else if (!ownedMap.has(k)) ownedMap.set(k, "bank");
        const cat = Object.keys(CATS).find((c) => CATS[c].includes(t)) || "Misc";
        // Misc items have NO rarity in the game; a same-named page from
        // another category (Shadow Orb the pet) must never bleed onto them.
        let r = "", linkName = it.n;
        if (cat !== "Misc") {
            const full = AQWE.normalizeFull(it.n);
            const cands = nameCandidates(k, full);
            // context beats the alias: a Sword-typed item asks the (Sword)
            // page before the shared base name (Oblivion Blade of Nulgath)
            const typed = k + " (" + t.toLowerCase() + ")";
            if (typed !== full) cands.splice(full !== k ? 1 : 0, 0, { k: typed, year: false });
            for (const c of cands) {
                if (rarities[c.k]) {
                    // A yearly variant IS the no-longer-obtainable release:
                    // whatever the base page says, the year makes it
                    // Seasonal Rare.
                    r = c.year ? "Seasonal Rare" : rarities[c.k];
                    if (c.k !== k && c.k !== full) linkName = c.k;
                    break;
                }
            }
            // No rarity anywhere AND no page under any candidate name:
            // mod items, one-of-ones, pages the wiki staff forgot - God tier.
            if (!r && known && !cands.some((c) => known.has(c.k)) &&
                (!dataAt || !it.a || +new Date(it.a) <= dataAt)) r = "God";
        }
        const f = r ? rarityFamily(r) : "";
        return {
            ...it, t, k, r, f, cat,
            slug: AQWE.nameToSlug(linkName),              // year variants link home
            tr: r ? TIER_RANK[f] : 12,                    // tier sort rank
            nl: it.n.toLowerCase(),                       // search + sort key
            ti: TYPE_ORDER.indexOf(t),                    // game-order rank
            ts: it.a ? +new Date(it.a) : 0,               // acquire timestamp
        };
    });
}
/* plain code-unit compare - localeCompare is 50-100x slower and was the
   last thing between a keystroke and an instant render */
const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);

function pool() {
    const needle = document.getElementById("q").value.trim().toLowerCase();
    return items.filter((it) =>
        (scope === "all" || (scope === "bank") === !!it.b) &&
        (cat === "All" || it.cat === cat) &&
        (!type || it.t === type) &&
        (!onlyNew || isNew(it)) &&
        (!needle || it.nl.includes(needle)));
}

function render() {
    const list = document.getElementById("list");
    const base = pool();
    const rows = rarityOn.size ? base.filter((it) => rarityOn.has(it.r)) : base.slice();
    const sorters = {
        game: (a, b) => a.ti - b.ti || cmp(a.nl, b.nl),
        name: (a, b) => cmp(a.nl, b.nl),
        tier: (a, b) => a.tr - b.tr || cmp(a.r, b.r) || cmp(a.nl, b.nl),
        newest: (a, b) => b.ts - a.ts || cmp(a.nl, b.nl),
        oldest: (a, b) => a.ts - b.ts || cmp(a.nl, b.nl),
    };
    rows.sort(sorters[order]);

    list.innerHTML = "";
    if (!items.length) {
        list.innerHTML =
            '<div class="empty"><span class="e-ico">' + STAR + "</span><div><strong>Nothing here yet.</strong> " +
            "Sync your inventory from the popup and every item you own lands on this page.</div></div>";
    } else if (!rows.length) {
        list.innerHTML = '<div class="empty"><div>Nothing matches.</div></div>';
    }
    let count = 0;
    for (const it of rows) {
        if (++count > shown) break;
        const row = document.createElement("div");
        row.className = "row";
        const grow = document.createElement("div");
        grow.className = "grow";
        const a = document.createElement("a");
        a.href = WIKI + "/" + it.slug;
        a.target = "_blank";
        a.dataset.t = it.t;   // hover previews resolve variants by type
        a.textContent = it.n;
        grow.appendChild(a);
        if (it.q > 1) grow.insertAdjacentHTML("beforeend", `<span class="qty">x${it.q.toLocaleString()}</span>`);
        if (isNew(it)) grow.insertAdjacentHTML("beforeend", '<span class="tag new">New</span>');
        if (it.c) grow.insertAdjacentHTML("beforeend", '<span class="tag ac">AC</span>');
        if (it.m) grow.insertAdjacentHTML("beforeend", '<span class="tag legend">Legend</span>');
        row.appendChild(grow);
        row.insertAdjacentHTML("beforeend", `<span class="type"></span>`);
        row.lastChild.textContent = it.t;
        const r = it.r;
        const rarCol = document.createElement("span");
        rarCol.className = "rar-col" + (rarityKnown() ? "" : " hidden");
        if (r) {
            const chip = document.createElement("span");
            chip.className = "rarity " + it.f;
            chip.textContent = r;
            rarCol.appendChild(chip);
        }
        row.appendChild(rarCol);
        row.insertAdjacentHTML("beforeend",
            `<span class="pill ${it.b ? "bank" : "inv"}">${it.b ? BANK + "Bank" : BAG + "Inventory"}</span>`);
        list.appendChild(row);
    }
    if (rows.length > shown) {
        const more = document.createElement("button");
        more.className = "more";
        more.textContent = `Show more (${(rows.length - shown).toLocaleString()} left)`;
        more.addEventListener("click", () => { shown += PAGE; render(); });
        list.appendChild(more);
    }

    // The stat describes what you are LOOKING AT - it follows every filter,
    // and each scope tells what its own view cannot say for itself: All
    // splits the bag, Inventory counts the fresh drops, Bank appraises
    // its vault in AC and Legend items.
    const nTotal = `<strong>${rows.length.toLocaleString()} items</strong>`;
    let stat;
    if (scope !== "all") {
        const acN = rows.filter((i) => i.c).length;
        const legendN = rows.filter((i) => i.m).length;
        stat = `${nTotal} · ${acN.toLocaleString()} AC tagged · ${legendN.toLocaleString()} Legend tagged`;
    } else {
        const bank = rows.filter((i) => i.b).length;
        const fresh = rows.filter(isNew).length;
        stat = `${nTotal} · ${bank.toLocaleString()} in bank · ${fresh} new this week`;
    }
    document.getElementById("stat").innerHTML = stat;
    paintRarity(base);
}

/* ---- sub-type slider (Weapon / Misc / House get the game's sub-order) ---- */
function subDefs() {
    if (cat === "Weapon") return WEAPON_TYPES.map((t) => [t, t]);
    if (cat === "Misc") return MISC_TYPES.map((t) => [t, t]);
    if (cat === "House") return HOUSE_SUBS;
    return [];
}
function paintSubs() {
    const wrap = document.getElementById("subwrap");
    const bar = document.getElementById("subs");
    const defs = subDefs();
    if (!defs.length) {
        // collapse with the old buttons still inside - no empty-bar flash;
        // the next open rebuilds them anyway
        wrap.classList.remove("open");
        return;
    }
    for (const b of [...bar.querySelectorAll("button")]) b.remove();
    const all = document.createElement("button");
    all.textContent = "All";
    all.dataset.t = "";
    all.className = type ? "" : "active";
    bar.appendChild(all);
    for (const [label, t] of defs) {
        const b = document.createElement("button");
        b.textContent = label;
        b.dataset.t = t;
        if (type === t) b.classList.add("active");
        bar.appendChild(b);
    }
    wrap.classList.add("open");
    subSlider.paint();
}

/* ---- rarity popover: All + alphabetical, counts from the current view.
        The whole control stays hidden until the rarity dataset ships. ---- */
function paintRarity(base) {
    document.getElementById("rarity-wrap").classList.toggle("hidden", !rarityKnown());
    if (!rarityKnown()) return;
    if (!base) base = pool();
    const counts = new Map();
    for (const it of base) {
        if (it.r) counts.set(it.r, (counts.get(it.r) || 0) + 1);
    }
    const listEl = document.getElementById("rarity-list");
    listEl.innerHTML = "";
    // "All" holds the checkmark whenever no rarity is chosen; choosing one
    // hands it over, clearing hands it back.
    const allLab = document.createElement("label");
    const allCb = document.createElement("input");
    allCb.type = "checkbox";
    allCb.checked = rarityOn.size === 0;
    allCb.addEventListener("change", () => { rarityOn.clear(); render(); });
    allLab.append(allCb, document.createTextNode("All"));
    allLab.insertAdjacentHTML("beforeend", `<span class="cnt">${base.length}</span>`);
    listEl.appendChild(allLab);
    [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0])).forEach(([r, n]) => {
        const lab = document.createElement("label");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = rarityOn.has(r);
        cb.addEventListener("change", () => { cb.checked ? rarityOn.add(r) : rarityOn.delete(r); render(); });
        lab.append(cb, document.createTextNode(r));
        lab.insertAdjacentHTML("beforeend", `<span class="cnt">${n}</span>`);
        listEl.appendChild(lab);
    });
    paintChips();
}
function paintChips() {
    const rc = document.getElementById("rarity-chip");
    rc.classList.toggle("gold-on", rarityOn.size > 0);
    rc.innerHTML = rarityOn.size ? `Rarity<span class="n">${rarityOn.size}</span>` : "Rarity";
    document.getElementById("new-chip").classList.toggle("gold-on", onlyNew);
}

/* ---- wiring ---- */
document.getElementById("q").addEventListener("input", () => { shown = PAGE; render(); });
document.getElementById("order").addEventListener("change", (e) => { order = e.target.value; shown = PAGE; render(); });
document.getElementById("new-chip").addEventListener("click", () => { onlyNew = !onlyNew; shown = PAGE; render(); });
document.getElementById("rarity-chip").addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("rarity-pop").classList.toggle("open");
});
document.getElementById("rarity-pop").addEventListener("click", (e) => e.stopPropagation());
document.addEventListener("click", () => document.getElementById("rarity-pop").classList.remove("open"));
document.getElementById("rarity-clear").addEventListener("click", () => { rarityOn.clear(); render(); });

/* sliding, draggable + clickable segmented controls - the signature */
function initSlider(container, commit) {
    const ind = container.querySelector(".ind");
    const btns = () => [...container.querySelectorAll("button")];
    const move = (b) => { ind.style.left = b.offsetLeft + "px"; ind.style.width = b.offsetWidth + "px"; };
    const paint = () => {
        const b = btns().find((x) => x.classList.contains("active"));
        if (b) { ind.style.opacity = 1; requestAnimationFrame(() => move(b)); }
        else ind.style.opacity = 0;
    };
    let dragging = false, startX = 0, moved = false, downBtn = null;
    container.addEventListener("pointerdown", (e) => {
        dragging = true; moved = false; startX = e.clientX;
        downBtn = e.target.closest("button");
        container.classList.add("dragging");
        container.setPointerCapture(e.pointerId);
    });
    container.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        if (Math.abs(e.clientX - startX) > 3) moved = true;
        if (!moved) return;
        const r = container.getBoundingClientRect();
        ind.style.left = Math.max(2, Math.min(e.clientX - r.left - ind.offsetWidth / 2, r.width - ind.offsetWidth - 2)) + "px";
    });
    container.addEventListener("pointerup", () => {
        if (!dragging) return;
        dragging = false;
        container.classList.remove("dragging");
        let btn = null;
        if (!moved) {
            btn = downBtn;                              // plain click (capture retargets e.target)
        } else {
            const c = ind.offsetLeft + ind.offsetWidth / 2;
            btn = btns().reduce((best, b) =>
                Math.abs(b.offsetLeft + b.offsetWidth / 2 - c) < Math.abs(best.offsetLeft + best.offsetWidth / 2 - c) ? b : best);
        }
        if (btn) {
            btns().forEach((x) => x.classList.toggle("active", x === btn));
            commit(btn);
        }
        paint();
    });
    paint();
    return { paint };
}
const scopeSlider = initSlider(document.getElementById("scope"), (b) => { scope = b.dataset.v; shown = PAGE; render(); });
const catSlider = initSlider(document.getElementById("cats"), (b) => {
    cat = b.dataset.v;
    type = null;
    shown = PAGE;
    paintSubs();
    render();
});
const subSlider = initSlider(document.getElementById("subs"), (b) => {
    type = b.dataset.t || null;
    shown = PAGE;
    render();
});

/* ---- boot: real data, hover previews, live sync ---- */
function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.aqweTheme = theme;   // hover.css follows
    try { localStorage.setItem("aqwe-theme", theme); } catch {}   // pre-paint mirror
    scopeSlider.paint(); catSlider.paint(); subSlider.paint();
}

init();
async function init() {
    const st = await AQWE.storage.get({ theme: "good", hoverMode: "clean", inventory: null });
    setTheme(st.theme);
    loadItems(st.inventory);
    paintSubs();
    render();

    const ownedState = (title) => ownedMap.get(AQWE.normalizeName(title)) || null;
    const hover = AQWEHover(st.hoverMode, async (url) => {
        const res = await AQWE.send({ type: "FETCH_WIKI_PAGE", url });
        if (!res || !res.ok) throw new Error(res && res.error || "fetch failed");
        return res.html;
    }, ownedState);
    hover.attach((a) => {
        const href = a.href || "";
        if (!href.includes("aqwwiki.wikidot.com/")) return null;
        // Same rule as the CharPage: the row's type picks the wiki variant -
        // Shadow Orb under Misc previews (Misc), under Pet previews (Pet).
        return { url: href, prefer: TYPE_PREFER[a.dataset.t] || null };
    });

    AQWE.api.storage.onChanged.addListener((ch, area) => {
        if (area !== "local") return;
        if (ch.theme) setTheme(ch.theme.newValue);
        if (ch.hoverMode) hover.setMode(ch.hoverMode.newValue);
        if (ch.inventory) {   // the popup's sync button refreshes this page live
            loadItems(ch.inventory.newValue);
            shown = PAGE;
            render();
        }
    });
}


}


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
    loading.textContent = "Loading AQW Wiki Enhanced\u2026";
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
        if (/^\/CharPage/i.test(p) || /^\/AQW\//i.test(p)) {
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
