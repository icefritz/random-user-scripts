/* Userscript stand-in for webextension-polyfill: the "browser" object the
   Augmented Steam code imports. Storage lives in the userscript manager's
   values, the background code runs in the same page, and messages between
   the two are passed in-process (structured-cloned, as the browser would). */

const HAS_GM = typeof GM !== "undefined" && GM;
const VERSION = __US_VERSION;
const CDN = __US_CDN;

/* ---------------- resources ---------------- */
export function resourceUrl(path) {
    path = String(path || "").replace(/^\/+/, "");
    if (path.startsWith("html/options.html")) {
        return "https://store.steampowered.com/about/?augmentedsteam-options" + (path.includes("#") ? path.slice(path.indexOf("#")) : "");
    }
    if (path === "changelog.json") return "us-asset:changelog.json";
    return CDN + "src/" + path;
}

/* ---------------- network ---------------- */
function gmXhr() {
    return (HAS_GM && GM.xmlHttpRequest) || (typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null);
}

export async function usFetch(input, init = {}) {
    const nativeFetch = globalThis.fetch.bind(globalThis);
    let url = input instanceof Request ? input.url : String(input instanceof URL ? input.href : input);
    if (url === "us-asset:changelog.json") {
        return new Response(JSON.stringify(globalThis.__US_ASSETS.changelog), { headers: { "content-type": "application/json" } });
    }
    let target;
    try { target = new URL(url, location.href); } catch { return nativeFetch(input, init); }
    if (target.origin === location.origin || !/^https?:$/.test(target.protocol)) return nativeFetch(input, init);
    const xhr = gmXhr();
    if (!xhr) return nativeFetch(input, init);

    const method = (init.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
    const headers = {};
    new Headers(init.headers || (input instanceof Request ? input.headers : undefined)).forEach((v, k) => { headers[k] = v; });
    let body = init.body;
    if (body instanceof URLSearchParams) {
        body = body.toString();
        headers["content-type"] = headers["content-type"] || "application/x-www-form-urlencoded;charset=UTF-8";
    } else if (typeof FormData !== "undefined" && body instanceof FormData) {
        const plain = [...body.entries()].every(([, v]) => typeof v === "string");
        if (plain) {
            body = new URLSearchParams([...body.entries()]).toString();
            headers["content-type"] = "application/x-www-form-urlencoded;charset=UTF-8";
        }
    } else if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
        body = new Blob([body]);
    }
    const credentials = init.credentials || (input instanceof Request ? input.credentials : "same-origin");

    return new Promise((resolve, reject) => {
        xhr({
            method, url: target.href, headers, data: body,
            responseType: "arraybuffer",
            anonymous: credentials !== "include",
            timeout: 60000,
            onload(r) {
                const h = new Headers();
                for (const line of String(r.responseHeaders || "").split(/\r?\n/)) {
                    const i = line.indexOf(":");
                    if (i > 0) { try { h.append(line.slice(0, i).trim(), line.slice(i + 1).trim()); } catch { } }
                }
                const status = r.status >= 200 && r.status <= 599 ? r.status : 500;
                const noBody = [101, 204, 205, 304].includes(status);
                const res = new Response(noBody ? null : r.response, { status, statusText: r.statusText || "", headers: h });
                Object.defineProperty(res, "url", { value: r.finalUrl || target.href });
                Object.defineProperty(res, "redirected", { value: !!r.finalUrl && r.finalUrl !== target.href });
                resolve(res);
            },
            onerror: () => reject(new TypeError("Failed to fetch")),
            ontimeout: () => reject(new TypeError("Failed to fetch (timeout)")),
            onabort: () => reject(new DOMException("Aborted", "AbortError")),
        });
    });
}

globalThis.__usFetch = usFetch;

/* ---------------- storage ---------------- */
async function gmGet(key) {
    if (HAS_GM && GM.getValue) return GM.getValue(key);
    if (typeof GM_getValue === "function") return GM_getValue(key);
    return undefined;
}
async function gmSet(key, value) {
    if (HAS_GM && GM.setValue) return GM.setValue(key, value);
    if (typeof GM_setValue === "function") return GM_setValue(key, value);
}
async function gmDelete(key) {
    if (HAS_GM && GM.deleteValue) return GM.deleteValue(key);
    if (typeof GM_deleteValue === "function") return GM_deleteValue(key);
}
async function gmList() {
    if (HAS_GM && GM.listValues) return GM.listValues();
    if (typeof GM_listValues === "function") return GM_listValues();
    return [];
}

function makeEvent() {
    const set = new Set();
    return {
        addListener: (fn) => set.add(fn),
        removeListener: (fn) => set.delete(fn),
        hasListener: (fn) => set.has(fn),
        _fire: (...args) => { for (const fn of [...set]) { try { fn(...args); } catch (e) { console.error(e); } } },
        _listeners: set,
    };
}

const anyChanged = makeEvent();
const ownRevs = new Set();
const seenRevs = new Set();
let lastSeenT = Date.now();

function makeArea(area) {
    const prefix = area + ":";
    const onChanged = makeEvent();
    const read = async (k) => {
        const raw = await gmGet(prefix + k);
        if (raw === undefined || raw === null) return undefined;
        try { return JSON.parse(raw); } catch { return undefined; }
    };
    const notify = async (changes) => {
        const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
        ownRevs.add(id);
        let log = [];
        try { log = JSON.parse((await gmGet("__log")) || "[]"); } catch { }
        log = log.filter((e) => Date.now() - e.t < 60e3).slice(-40);
        log.push({ id, area, keys: Object.keys(changes), t: Date.now() });
        await gmSet("__log", JSON.stringify(log));
        onChanged._fire(changes);
        anyChanged._fire(changes, area);
    };
    const api = {
        async get(keys) {
            let names, defaults = {};
            if (keys == null) {
                names = (await gmList()).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));
            } else if (typeof keys === "string") names = [keys];
            else if (Array.isArray(keys)) names = keys;
            else { names = Object.keys(keys); defaults = keys; }
            const out = {};
            for (const k of names) {
                const v = await read(k);
                if (v !== undefined) out[k] = v;
                else if (k in defaults) out[k] = defaults[k];
            }
            return out;
        },
        async set(obj) {
            const changes = {};
            for (const [k, v] of Object.entries(obj || {})) {
                const oldValue = await read(k);
                await gmSet(prefix + k, JSON.stringify(v));
                changes[k] = { oldValue, newValue: structuredClone(v) };
            }
            if (Object.keys(changes).length) await notify(changes);
        },
        async remove(keys) {
            const changes = {};
            for (const k of [].concat(keys)) {
                const oldValue = await read(k);
                await gmDelete(prefix + k);
                changes[k] = { oldValue };
            }
            if (Object.keys(changes).length) await notify(changes);
        },
        async clear() {
            const all = await api.get(null);
            await api.remove(Object.keys(all));
        },
        onChanged,
        _read: read,
    };
    return api;
}
const local = makeArea("local");
const sync = makeArea("sync");

async function pollChanges() {
    let log = [];
    try { log = JSON.parse((await gmGet("__log")) || "[]"); } catch { }
    const fresh = log.filter((e) => e.t > lastSeenT - 3000 && !ownRevs.has(e.id) && !seenRevs.has(e.id));
    if (!fresh.length) return;
    for (const e of fresh) { seenRevs.add(e.id); lastSeenT = Math.max(lastSeenT, e.t); }
    for (const [area, api] of [["local", local], ["sync", sync]]) {
        const keys = [...new Set(fresh.filter((e) => e.area === area).flatMap((e) => e.keys))];
        if (!keys.length) continue;
        const changes = {};
        for (const k of keys) changes[k] = { newValue: await api._read(k) };
        api.onChanged._fire(changes);
        anyChanged._fire(changes, area);
    }
}
setInterval(() => { if (!document.hidden) pollChanges(); }, 2000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) pollChanges(); });

/* ---------------- messaging ---------------- */
let context = "content";
export function setContext(c) { context = c; }

const backgroundOnMessage = makeEvent();
const contentOnMessage = makeEvent();
const TAB = { id: 1, url: location.href, active: true };

function dispatch(event, message, sender) {
    const msg = structuredClone(message);
    for (const fn of [...event._listeners]) {
        let replied = false, reply;
        const sendResponse = (v) => { replied = true; reply = v; };
        const r = fn(msg, sender, sendResponse);
        if (r && typeof r.then === "function") return r.then((v) => v === undefined ? v : structuredClone(v));
        if (replied) return Promise.resolve(reply);
    }
    return Promise.resolve(undefined);
}

/* ---------------- tabs (only what the ITAD sign-in needs) ---------------- */
const tabsOnUpdated = makeEvent();
const tabsOnRemoved = makeEvent();
let nextTabId = 100;
function openTab(url) {
    if (HAS_GM && GM.openInTab) return GM.openInTab(url, false);
    if (typeof GM_openInTab === "function") return GM_openInTab(url, { active: true });
    window.open(url, "_blank", "noopener");
}
async function watchAuthTab(tabId, startedAt) {
    // The redirect page on isthereanydeal.com is matched by this userscript too;
    // it records its own URL, and we hand it to the waiting listener.
    for (let i = 0; i < 600; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        let rec = null;
        try { rec = JSON.parse((await gmGet("itad-redirect")) || "null"); } catch { }
        if (rec && rec.t >= startedAt) {
            await gmDelete("itad-redirect");
            tabsOnUpdated._fire(tabId, { url: rec.url }, { id: tabId, url: rec.url });
            return;
        }
    }
    tabsOnRemoved._fire(tabId, {});
}

const noopEvent = () => makeEvent();

const browser = {
    runtime: {
        id: "augmented-steam-userscript",
        get lastError() { return undefined; },
        getURL: resourceUrl,
        getManifest: () => ({ version: VERSION, manifest_version: 3 }),
        onInstalled: noopEvent(),
        onStartup: noopEvent(),
        get onMessage() { return context === "background" ? backgroundOnMessage : contentOnMessage; },
        sendMessage(message) {
            return dispatch(backgroundOnMessage, message, { tab: TAB, url: location.href, id: "augmented-steam-userscript" });
        },
    },
    storage: { local, sync, onChanged: anyChanged },
    tabs: {
        async create({ url }) {
            const id = nextTabId++;
            openTab(url);
            if (/\/oauth\/authorize\//.test(url)) watchAuthTab(id, Date.now());
            return { id, url };
        },
        async get(id) { if (id === TAB.id) return TAB; throw new Error("No tab"); },
        async remove() { },
        async query() { return [TAB]; },
        sendMessage(_id, message) { return dispatch(contentOnMessage, message, { id: "augmented-steam-userscript" }); },
        onUpdated: tabsOnUpdated,
        onRemoved: tabsOnRemoved,
    },
    permissions: {
        contains: async () => true,
        request: async () => true,
        remove: async () => false,
        onAdded: noopEvent(),
        onRemoved: noopEvent(),
    },
    contextMenus: {
        create: () => {}, update: () => Promise.resolve(), remove: () => Promise.resolve(), removeAll: () => Promise.resolve(),
        onClicked: noopEvent(),
    },
    webRequest: { onCompleted: noopEvent() },
    i18n: { getUILanguage: () => navigator.language, getMessage: () => "" },
};

export const webRequest = browser.webRequest;
export default browser;
