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
