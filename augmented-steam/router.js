/* Runs each page module of Augmented Steam on the URLs its manifest entry
   covered, with that entry's stylesheets; mounts the options page; finishes
   the IsThereAnyDeal sign-in hand-off. */
import { resourceUrl, usFetch } from "./shim.js";

const HAS_GM = typeof GM !== "undefined" && GM;
const IN_FRAME = (() => { try { return window.top !== window.self; } catch { return true; } })();

function patternToRegex(p) {
    const m = p.match(/^(\*|https?):\/\/([^/]+)(\/.*)$/);
    const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
    const scheme = m[1] === "*" ? "https?" : m[1];
    const host = m[2] === "*" ? "[^/]+" : m[2].startsWith("*.") ? "(?:[^/]+\\.)?" + esc(m[2].slice(2)) : esc(m[2]);
    return new RegExp("^" + scheme + "://" + host + m[3].split("*").map(esc).join(".*") + "$");
}
const matchesAny = (list, url) => list.some((p) => patternToRegex(p).test(url));

function addStyle(text, id) {
    const s = document.createElement("style");
    if (id) s.id = id;
    s.textContent = text;
    (document.head || document.documentElement).appendChild(s);
    return s;
}
function injectInline(code, el) {
    const s = el || document.createElement("script");
    s.textContent = code;
    (document.head || document.documentElement).appendChild(s);
    s.remove();
}
function whenRoot(fn) {
    if (document.documentElement) return fn();
    const mo = new MutationObserver(() => { if (document.documentElement) { mo.disconnect(); fn(); } });
    mo.observe(document, { childList: true });
}
function whenIdle(fn) {
    const go = () => setTimeout(fn, 0);
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
    else go();
}

export function start(ASSETS, runOptions, pages) {
    globalThis.__US_ASSETS = ASSETS;
    const cdnPrefix = resourceUrl("");

    // DOMHelper.insertScript -> inline <script> with the bundled scriptlet
    globalThis.__usScriptlet = (s, p) => {
        const key = String(p).startsWith(cdnPrefix) ? String(p).slice(cdnPrefix.length) : String(p).replace(/^\/+/, "");
        const code = ASSETS.scriptlets[key];
        if (code == null) { console.warn("[Augmented Steam] missing scriptlet", key); return; }
        s.textContent = code;
    };
    // DOMHelper.insertStylesheet -> fetched and inlined (Steam's CSP blocks outside stylesheets)
    globalThis.__usStylesheet = async (p) => {
        const url = resourceUrl(p);
        try {
            const r = await usFetch(url);
            if (!r.ok) return;
            const base = url.slice(0, url.lastIndexOf("/") + 1);
            const text = (await r.text()).replace(/url\((['"]?)(?!data:|https?:|\/\/)([^)'"]+)\1\)/g, (_m, q, rel) => `url(${q}${new URL(rel, base).href}${q})`);
            addStyle(text);
        } catch { }
    };

    whenRoot(() => route(ASSETS, runOptions, pages));
}

function route(ASSETS, runOptions, pages) {
    const url = location.href.split("#")[0];

    // ITAD sign-in: hand the redirect back to the tab that started it
    if (location.hostname === "isthereanydeal.com") {
        if (location.pathname.startsWith("/connectaugmentedsteam")) {
            const set = (HAS_GM && GM.setValue) ? GM.setValue.bind(GM) : (k, v) => GM_setValue(k, v);
            Promise.resolve(set("itad-redirect", JSON.stringify({ url: location.href, t: Date.now() }))).then(() => {
                setTimeout(() => window.close(), 300);
            });
        }
        return;
    }

    // Options page, mounted on a Steam store URL
    if (location.hostname === "store.steampowered.com" && location.pathname === "/about/" && location.search.includes("augmentedsteam-options")) {
        try { window.stop(); } catch { }
        const de = document.documentElement;
        for (const a of [...de.attributes]) de.removeAttribute(a.name);
        de.innerHTML = '<head><meta charset="UTF-8"><title>Augmented Steam Options</title><base target="_blank"></head><body>' + ASSETS.optionsBody + "</body>";
        addStyle(ASSETS.css["css/options.css"], "as-options-css");
        runOptions();
        document.dispatchEvent(new Event("DOMContentLoaded"));
        return;
    }

    // Steam's own helpers, exposed in the page world at document start
    if (ASSETS.steamScriptlet && matchesAny(ASSETS.steamScriptlet.matches, url)) {
        injectInline(ASSETS.scriptlets[ASSETS.steamScriptlet.file]);
    }
    if (IN_FRAME) return;

    const active = pages.filter((p) => matchesAny(p.matches, url) && !matchesAny(p.excludes, url));
    const seenCss = new Set();
    for (const p of active) {
        for (const c of p.css) {
            if (seenCss.has(c)) continue;
            seenCss.add(c);
            addStyle(ASSETS.css[c], "as-" + c.replace(/\W/g, "-"));
        }
    }
    whenIdle(() => {
        for (const p of active) {
            try { p.run(); } catch (e) { console.error("[Augmented Steam]", e); }
        }
    });

    const reg = (HAS_GM && GM.registerMenuCommand) || (typeof GM_registerMenuCommand === "function" ? GM_registerMenuCommand : null);
    if (reg) {
        try { reg("Augmented Steam options", () => window.open(resourceUrl("html/options.html"), "_blank")); } catch { }
    }
}
