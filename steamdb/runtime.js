/* ------------------------------------------------------------------
   Userscript runtime: stands in for the browser-extension APIs the
   original SteamDB extension expects (storage, i18n, the background
   worker, runtime.getURL), then runs each content script entry from the
   extension's manifest on the pages it was meant for.
   ------------------------------------------------------------------ */
"use strict";

const HAS_GM = typeof GM !== "undefined" && GM;
const IN_FRAME = (() => { try { return window.top !== window.self; } catch { return true; } })();
const OPTIONS_URL = "https://store.steampowered.com/about/?steamdb-userscript-options";

/* ---------------- Storage (sync + local areas) on GM values ---------------- */
async function gmGetRaw(key) {
    if (HAS_GM && GM.getValue) return GM.getValue(key);
    if (typeof GM_getValue === "function") return GM_getValue(key);
    return undefined;
}
async function gmSetRaw(key, value) {
    if (HAS_GM && GM.setValue) return GM.setValue(key, value);
    if (typeof GM_setValue === "function") return GM_setValue(key, value);
}
function makeArea(area) {
    const listeners = new Set();
    const prefix = area + ":";
    const api = {
        async get(keys) {
            let names, defaults = {};
            if (keys == null) names = [];
            else if (typeof keys === "string") names = [keys];
            else if (Array.isArray(keys)) names = keys;
            else { names = Object.keys(keys); defaults = keys; }
            const out = {};
            for (const k of names) {
                const raw = await gmGetRaw(prefix + k);
                let v;
                if (raw !== undefined && raw !== null) { try { v = JSON.parse(raw); } catch { } }
                if (v !== undefined) out[k] = v;
                else if (k in defaults) out[k] = defaults[k];
            }
            return out;
        },
        async set(obj) {
            const changes = {};
            for (const k of Object.keys(obj || {})) {
                await gmSetRaw(prefix + k, JSON.stringify(obj[k]));
                changes[k] = { newValue: obj[k] };
            }
            for (const fn of listeners) { try { fn(changes, area); } catch (e) { console.error(e); } }
        },
        onChanged: { addListener: (fn) => listeners.add(fn) },
    };
    return api;
}
const storageSync = makeArea("sync");
const storageLocal = makeArea("local");

/* ---------------- i18n: English is built in; other languages are fetched
   once from the extension's repo and cached. ---------------- */
let MESSAGES = MESSAGES_EN;
const UI_LANG = (navigator.language || "en").replace("-", "_");
const LOCALE = (() => {
    if (LOCALES.includes(UI_LANG)) return UI_LANG;
    const base = UI_LANG.split("_")[0];
    if (LOCALES.includes(base)) return base;
    const loose = LOCALES.find((l) => l.split("_")[0] === base);
    return loose || "en";
})();
async function loadLocale() {
    if (LOCALE === "en") return;
    const cacheKey = "i18n:" + LOCALE + "@" + COMMIT;
    let data;
    try { const raw = await gmGetRaw(cacheKey); if (raw) data = JSON.parse(raw); } catch { }
    if (!data) {
        try {
            const r = await http(CDN_BASE + "_locales/" + LOCALE + "/messages.json", { credentials: false });
            if (r.ok) {
                data = JSON.parse(r.text.replace(/^﻿/, ""));
                await gmSetRaw(cacheKey, JSON.stringify(data));
            }
        } catch { }
    }
    if (data) MESSAGES = Object.assign({}, MESSAGES_EN, data);
}
function getMessage(name, subs) {
    if (name === "@@bidi_dir") return /^(ar|he|fa|ur)/.test(LOCALE) ? "rtl" : "ltr";
    if (name === "@@ui_locale") return LOCALE;
    const entry = MESSAGES[name] || MESSAGES_EN[name];
    if (!entry) return "";
    const list = subs == null ? [] : Array.isArray(subs) ? subs : [subs];
    let msg = String(entry.message);
    const ph = entry.placeholders || {};
    msg = msg.replace(/\$([a-z0-9_@]+)\$/gi, (m, n) => {
        const p = ph[n.toLowerCase()] || ph[n];
        return p ? String(p.content) : m;
    });
    return msg.replace(/\$(\$|[1-9])/g, (m, d) => d === "$" ? "$" : (list[+d - 1] ?? ""));
}

/* ---------------- Network for the background code: a fetch() look-alike
   that uses the manager's cross-site request when leaving this origin. */
function http(url, { method = "GET", headers = {}, body, credentials = true } = {}) {
    const xhr = (HAS_GM && GM.xmlHttpRequest) || (typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null);
    if (!xhr) return Promise.reject(new Error("Cross-site requests unavailable"));
    return new Promise((resolve, reject) => {
        xhr({
            method, url, headers, data: body,
            anonymous: !credentials,
            timeout: 30000,
            onload: (r) => resolve({
                status: r.status, ok: r.status >= 200 && r.status < 300,
                text: r.responseText || "", headers: r.responseHeaders || "",
            }),
            onerror: () => reject(new TypeError("Network error")),
            ontimeout: () => reject(new TypeError("Timeout")),
        });
    });
}
async function bgFetch(url, init = {}) {
    let sameOrigin = false;
    try { sameOrigin = new URL(url, location.href).origin === location.origin; } catch { }
    if (sameOrigin) return fetch(url, init);
    const headers = Object.assign({}, init.headers || {});
    let body = init.body;
    if (typeof FormData !== "undefined" && body instanceof FormData) {
        body = new URLSearchParams([...body.entries()].map(([k, v]) => [k, String(v)])).toString();
        headers["Content-Type"] = "application/x-www-form-urlencoded; charset=UTF-8";
    }
    const r = await http(url, { method: init.method || "GET", headers, body, credentials: init.credentials === "include" });
    const h = new Headers();
    for (const line of r.headers.split(/\r?\n/)) {
        const i = line.indexOf(":");
        if (i > 0) { try { h.append(line.slice(0, i).trim(), line.slice(i + 1).trim()); } catch { } }
    }
    const status = r.status >= 200 && r.status <= 599 ? r.status : 500;
    return new Response([101, 204, 205, 304].includes(status) ? null : r.text, { status, headers: h });
}

/* ---------------- Resources ---------------- */
function getURL(path) {
    path = String(path || "").replace(/^\/+/, "");
    if (path.startsWith("options/options.html")) return OPTIONS_URL;
    if (ICONS[path]) return ICONS[path];
    return CDN_BASE + path;
}

/* ---------------- The background worker, run in-page ---------------- */
let backgroundListener = null;
const BG_API = {
    runtime: {
        onInstalled: { addListener: () => {} },
        onMessage: { addListener: (fn) => { backgroundListener = fn; } },
        getURL,
        OnInstalledReason: { INSTALL: "install" },
    },
    tabs: { create: ({ url }) => openTab(url) },
    storage: { local: storageLocal, sync: storageSync },
};
function sendMessage(msg) {
    return new Promise((resolve) => {
        if (!backgroundListener) { resolve({ success: false, error: "No background" }); return; }
        backgroundListener(msg, { tab: { id: 0 } }, resolve);
    });
}

function openTab(url) {
    if (HAS_GM && GM.openInTab) return GM.openInTab(url, false);
    if (typeof GM_openInTab === "function") return GM_openInTab(url, { active: true });
    window.open(url, "_blank", "noopener");
}

/* ---------------- The ExtensionApi handed to content scripts ---------------- */
const EXT_API = {
    storage: { sync: storageSync, local: storageLocal },
    i18n: { getMessage, getUILanguage: () => LOCALE.replace("_", "-") },
    runtime: { sendMessage, getURL, id: "steamdb-userscript" },
    permissions: {
        request: () => Promise.resolve(true),
        contains: () => Promise.resolve(true),
        onAdded: { addListener: () => {} },
        onRemoved: { addListener: () => {} },
    },
};

/* ---------------- Manifest match patterns ---------------- */
function patternToRegex(p) {
    const m = p.match(/^(\*|https?):\/\/([^/]+)(\/.*)$/);
    const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    const scheme = m[1] === "*" ? "https?" : m[1];
    const host = m[2] === "*" ? "[^/]+" : m[2].startsWith("*.") ? "(?:[^/]+\\.)?" + esc(m[2].slice(2)) : esc(m[2]);
    const pathRe = m[3].split("*").map(esc).join(".*");
    return new RegExp("^" + scheme + "://" + host + pathRe + "$");
}
function entryApplies(entry, url) {
    if (IN_FRAME && !entry.all_frames) return false;
    if (!entry.matches.some((p) => patternToRegex(p).test(url))) return false;
    if ((entry.exclude_matches || []).some((p) => patternToRegex(p).test(url))) return false;
    return true;
}

function addStyle(css, id) {
    const s = document.createElement("style");
    if (id) s.id = id;
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
}

function atRunTime(runAt, fn) {
    if (runAt === "document_start") return fn();
    const go = runAt === "document_end" ? fn : () => setTimeout(fn, 0);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
    else go();
}

function whenRoot(fn) {
    if (document.documentElement) return fn();
    const mo = new MutationObserver(() => { if (document.documentElement) { mo.disconnect(); fn(); } });
    mo.observe(document, { childList: true });
}
