// ==UserScript==
// @name         SteamDB (userscript)
// @namespace    https://github.com/SteamDatabase/BrowserExtension
// @version      4.39.202612071706
// @description  Adds SteamDB links and new features on the Steam store and community. View lowest game prices and stats. Userscript port of the SteamDB browser extension.
// @author       SteamDB; userscript port
// @license      BSD-3-Clause
// @homepageURL  https://github.com/SteamDatabase/BrowserExtension
// @updateURL    https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/steamdb.user.js
// @downloadURL  https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/steamdb.user.js
// @icon         https://cdn.jsdelivr.net/gh/SteamDatabase/BrowserExtension@715d1fec6bce79dd9ace0fdd3b95dce42a1a0875/icons/48.png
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

/* Port of the SteamDB browser extension 4.39
   (https://github.com/SteamDatabase/BrowserExtension, commit 715d1fe).
   Copyright (c) 2013-current, SteamDB. BSD-3-Clause license - see the repository.
   The extension's code is included unchanged except that its browser API
   calls go to the stand-in below, page scripts are inlined, and resources
   are embedded. */

(function () {
"use strict";
const COMMIT = "715d1fec6bce79dd9ace0fdd3b95dce42a1a0875";
const CDN_BASE = "https://cdn.jsdelivr.net/gh/SteamDatabase/BrowserExtension@715d1fec6bce79dd9ace0fdd3b95dce42a1a0875/";
const LOCALES = ["ar","bg","bn","ca","cs","da","de","el","en","es","es_419","et","fa","fi","fil","fr","he","hi","hr","hu","id","it","ja","ka","ko","lt","lv","ms","nl","no","pl","pt_BR","pt_PT","ro","ru","sk","sl","sr","sv","th","tr","uk","vi","zh_CN","zh_TW"];
const MESSAGES_EN = {"extension_description":{"message":"Adds SteamDB links and new features on the Steam store and community. View lowest game prices and stats."},"steamdb_options":{"message":"SteamDB Options"},"steamdb_calculator":{"message":"SteamDB Calculator"},"steamstatus":{"message":"Check on $domain$","placeholders":{"domain":{"content":"steamstat.us","example":"steamstat.us"}}},"steamstatus_downtime":{"message":"Steam appears to be experiencing some downtime. "},"view_on_steamdb":{"message":"View on SteamDB"},"view_on_steam_hunters":{"message":"View on Steam Hunters"},"view_on_pcgamingwiki":{"message":"View on PCGamingWiki"},"view_your_achievements":{"message":"Personal achievements"},"store_page":{"message":"Store Page"},"search":{"message":"Search"},"in_library":{"message":"In Library"},"app_steamdb_rating":{"message":"SteamDB Rating:"},"app_steamdb_rating_tooltip":{"message":"$positive$ of the $total$ reviews are positive (all purchase types)","placeholders":{"positive":{"content":"$1","example":"123,456"},"total":{"content":"$2","example":"456,789"}}},"app_depots_update":{"message":"Last Update:"},"app_depots_updated_short":{"message":"Updated"},"app_stats_online":{"message":"Online Stats"},"app_stats_online_now":{"message":"Online now:"},"app_stats_peak_today":{"message":"24-hour peak:"},"app_stats_alL_time_peak":{"message":"All-time peak:"},"app_stats_followers":{"message":"Followers:"},"app_lowest_price":{"message":"SteamDB lowest recorded price is <b>$price$</b>","placeholders":{"price":{"content":"$1","example":"1,99€"}}},"app_lowest_price_discount":{"message":"SteamDB lowest recorded price is <b>$price$</b> at <b>-$discount$%</b>","placeholders":{"price":{"content":"$1","example":"1,99€"},"discount":{"content":"$2","example":"80"}}},"app_lowest_price_limited":{"message":"SteamDB lowest recorded price is <b>$price$</b> and 2-year low is <b>$price_limited$</b>","placeholders":{"price":{"content":"$1","example":"1,99€"},"price_limited":{"content":"$2","example":"5,99€"}}},"app_lowest_date":{"message":"Price seen on $date$ ($relative$)","placeholders":{"date":{"content":"$1","example":"22 Aug 2018"},"relative":{"content":"$2","example":"71 months ago"}}},"app_lowest_date_multiple":{"message":"Price seen $seen$ times, last on $date$ ($relative$)","placeholders":{"date":{"content":"$1","example":"22 Aug 2018"},"relative":{"content":"$2","example":"71 months ago"},"seen":{"content":"$3","example":"15"}}},"agecheck_option_hint":{"message":"SteamDB has an option to automatically skip these age check pages"},"explore_auto_discover":{"message":"Auto-discover"},"explore_auto_discover_description":{"message":"Automatically discover the queue."},"explore_generating":{"message":"Generating new discovery queue, this can fail if Steam is under high load…"},"explore_exploring":{"message":"Exploring the queue… Request $current$ of $total$","placeholders":{"current":{"content":"$1","example":"1"},"total":{"content":"$2","example":"12"}}},"explore_failed_to_clear_too_many":{"message":"Failed to clear the queue too many times. You can try again later."},"explore_finished":{"message":"Queue has been explored."},"badges_idle_apps":{"message":"Apps to idle: $amount$","placeholders":{"amount":{"content":"$1","example":"5"}}},"badges_idle_apps_on_this_page":{"message":"Apps to idle on this page: $amount$","placeholders":{"amount":{"content":"$1","example":"5"}}},"badges_idle_drops":{"message":"Drops remaining: $amount$","placeholders":{"amount":{"content":"$1","example":"5"}}},"badges_idle_drops_on_this_page":{"message":"Drops remaining on this page: $amount$","placeholders":{"amount":{"content":"$1","example":"5"}}},"hidden_achievement":{"message":"Hidden achievement: "},"achievement_global_unlock":{"message":"$percent$ of players have this achievement","placeholders":{"percent":{"content":"$1","example":"93.5%"}}},"achievements_unlocked_count":{"message":"EARNED ACHIEVEMENTS: $count$","placeholders":{"count":{"content":"$1","example":"69"}}},"achievements_locked_count":{"message":"LOCKED ACHIEVEMENTS: $count$","placeholders":{"count":{"content":"$1","example":"69"}}},"achievements_sort_by_time":{"message":"Sort by time"},"achievements_groups_by_steamhunters":{"message":"Achievement groups are provided by Steam Hunters via SteamDB."},"achievements_csrating_season":{"message":"Season $season$","placeholders":{"season":{"content":"$1","example":"1"}}},"achievements_csrating_date":{"message":"Date"},"achievements_csrating_name":{"message":"CS Rating"},"inventory_quick_sell_tip":{"message":"Mouse over a price to sell"},"inventory_list_at":{"message":"List at $price$","placeholders":{"price":{"content":"%price%","example":"1,99€"}}},"inventory_sell_at":{"message":"Sell at $price$","placeholders":{"price":{"content":"%price%","example":"1,99€"}}},"inventory_sell_multiple":{"message":"Sell multiple items"},"inventory_orders_for_sale":{"message":"$count$ for sale starting at $price$","placeholders":{"count":{"content":"%count%","example":"1,085"},"price":{"content":"%price%","example":"0,37€"}}},"inventory_orders_to_buy":{"message":"$count$ requests to buy at $price$ or lower","placeholders":{"count":{"content":"%count%","example":"97,164"},"price":{"content":"%price%","example":"0,35€"}}},"inventory_orders_or_more":{"message":"$price$ or more","placeholders":{"price":{"content":"%price%","example":"0,42€"}}},"inventory_badge_level":{"message":"Your badge level: $level$","placeholders":{"level":{"content":"%level%","example":"5"}}},"inventory_badge_foil_level":{"message":"Your foil badge level: $level$","placeholders":{"level":{"content":"%level%","example":"1"}}},"inventory_badge_none":{"message":"No badge crafted"},"spoilers_reveal":{"message":"Reveal spoilers"},"popup_charts":{"message":"Charts"},"popup_sales":{"message":"Sales"},"popup_calendar":{"message":"Calendar"},"popup_patches":{"message":"Patches"},"popup_calculator":{"message":"Calculator"},"options":{"message":"Options"},"options_welcome_title":{"message":"👋 Thanks for installing SteamDB extension!"},"options_welcome_description":{"message":"Review the options below and toggle the ones you prefer. To get back here in the future:"},"options_welcome_option1":{"message":"Settings page on SteamDB"},"options_welcome_option2":{"message":"Account dropdown on Steam pages"},"options_welcome_option3":{"message":"Your browser's addons page"},"options_review":{"message":"Leave a review for this extension"},"options_permissions_description":{"message":"This extension requires additional permissions to work correctly on SteamDB, Steam Store, and Steam Community."},"options_permissions_button":{"message":"⚠️ Grant permissions"},"options_permissions_steamchina_button":{"message":"🇨🇳 Enable Steam China support"},"options_footer1":{"message":"Made with 💙 by <a href=\"https://steamdb.info\" target=\"_blank\">SteamDB</a> folks."},"options_footer2":{"message":"It's <a href=\"https://github.com/SteamDatabase/BrowserExtension\" target=\"_blank\">open source</a>, thanks to all the contributors!"},"options_disabled_checkboxes":{"message":"* Disabled checkboxes indicate built-in features."},"options_header_website":{"message":"SteamDB Website"},"options_header_extra_data":{"message":"Extra data"},"options_header_buttons_and_links":{"message":"Buttons and links"},"options_header_inventory":{"message":"Inventory"},"options_header_trade_offers":{"message":"Trade Offers"},"options_header_achievements":{"message":"Achievements"},"options_header_enhancements":{"message":"Enhancements"},"options_website_explanation":{"message":"Explanation"},"options_website_explanation1":{"message":"When this option is enabled, the extension will request some user data (wishlisted, owned, followed, ignored products, and products in cart) from the <a href=\"https://store.steampowered.com/dynamicstore/userdata/\" target=\"_blank\">Steam store</a> and will use these to apply highlights on the site."},"options_website_explanation2":{"message":"You have to be logged in on the store for this to work."},"options_website_explanation3":{"message":"This is contained entirely within your browser and is never sent even to SteamDB backend."},"options_website_explanation4":{"message":"To prevent excessive requests to the Steam Store, your user data is cached in your browser's local storage."},"options_website_highlight":{"message":"Highlight owned and wished products on $domain$","placeholders":{"domain":{"content":"steamdb.info","example":"steamdb.info"}}},"options_website_highlight1":{"message":"Wishlist, follow, and ignore products on the Steam store directly from SteamDB"},"options_website_highlight2":{"message":"<a href=\"https://steamdb.info/freepackages/\" target=\"_blank\">Enable the free packages script</a>"},"options_website_highlight3":{"message":"Enable extra filtering on <a href=\"https://steamdb.info/sales/\" target=\"_blank\">sales page</a> and <a href=\"https://steamdb.info/bundles/\" target=\"_blank\">bundles page</a>"},"options_website_family":{"message":"Highlight family owned apps (requires an extra request)"},"options_extra_data":{"message":"Extra data fetched from $domain$","placeholders":{"domain":{"content":"steamdb.info","example":"steamdb.info"}}},"options_extra_data_players":{"message":"When the \"$options_online_stats$\" or \"$options_steamdb_last_update$\" option are enabled, the extension will do a secure request to $domain$ to get the current amount of players and last game update.","placeholders":{"domain":{"content":"steamdb.info","example":"steamdb.info"},"options_online_stats":{"content":"$1","description":"Uses translation for options_online_stats"},"options_steamdb_last_update":{"content":"$2","description":"Uses translation for options_steamdb_last_update"}}},"options_extra_data_prices":{"message":"When the \"$options_steamdb_lowest_price$\" option is enabled, the extension will do a secure request to $domain$ with your currency (with what Steam thinks it is) to get the recorded price for a specific game.","placeholders":{"domain":{"content":"steamdb.info","example":"steamdb.info"},"options_steamdb_lowest_price":{"content":"$1","description":"Uses translation for options_steamdb_lowest_price"}}},"options_extra_data_achievement_groups":{"message":"When the \"$options_achievement_groups$\" option is enabled, the extension will do a secure request to $domain$ to do achievement grouping on personal achievements page with data provided by Steam Hunters.","placeholders":{"domain":{"content":"steamdb.info","example":"steamdb.info"},"options_achievement_groups":{"content":"$1","description":"Uses translation for options_achievement_groups"}}},"options_steamdb_lowest_price":{"message":"Display the lowest recorded price on product pages"},"options_online_stats":{"message":"Display current concurrent players and max peaks on product pages"},"options_steamdb_last_update":{"message":"Display last update on product pages"},"options_button_app":{"message":"Display a button on product pages"},"options_button_pcgw":{"message":"Display PCGamingWiki button on product pages"},"options_button_sub":{"message":"Display a button on package pages"},"options_button_gamehub":{"message":"Display a button on community hubs"},"options_button_gamecards":{"message":"Display SteamDB and store page buttons on game cards page"},"options_steamdb_dev_pub_links":{"message":"Display SteamDB links next to developer and publisher names"},"options_link_subid":{"message":"Display SubID under each purchase option"},"options_link_subid_widget":{"message":"Display SubID in embed widgets"},"options_link_accountpage":{"message":"Link each package on your licenses page"},"options_profile_calculator":{"message":"Add a calculator link on community profiles"},"options_enhancement_inventory_sidebar":{"message":"Move game selection on inventory page to the side"},"options_link_inventory":{"message":"Link each gift and coupon in your inventory to SteamDB"},"options_enhancement_inventory_no_sell_reload":{"message":"Do not refresh the inventory when selling an item"},"options_enhancement_inventory_quick_sell":{"message":"Add quick sell buttons"},"options_enhancement_inventory_quick_sell_auto":{"message":"Automatically accept quick sell"},"options_enhancement_inventory_badge_info":{"message":"Display badge level on trading cards and booster packs"},"options_enhancement_tradeoffer_url_items":{"message":"Support $for_item$ and $my_item$ parameters","placeholders":{"for_item":{"content":"<code>for_item</code>"},"my_item":{"content":"<code>my_item</code>"}}},"options_github_explanation":{"message":"See explanation on GitHub"},"options_enhancement_tradeoffer_no_gift_confirm":{"message":"Suppress \"this trade appears suspicious\" and \"are you sure this is a gift?\" trade offer alerts"},"options_enhancement_tradeoffer_better_errors":{"message":"Display better error messages, instead of Valve's cryptic error numbers"},"options_enhancement_skip_agecheck":{"message":"Skip age check page"},"options_enhancement_skip_agecheck_description":{"message":"Sets age and birthday cookies to always pass"},"options_enhancement_no_linkfilter":{"message":"Remove \"You are leaving Steam\" link filter from external sites"},"options_enhancement_market_ssa":{"message":"Accept Subscriber Agreement on market, inventory, and activate key pages automatically"},"options_enhancement_hide_install_button":{"message":"Hide \"Install Steam\" button in header"},"options_enhancement_open_desktop_app_button":{"message":"Add a \"$open_desktop_app$\" button in header","placeholders":{"open_desktop_app":{"content":"$1","description":"Uses translation for open_desktop_app"}}},"options_enhancement_hide_mobile_app_button":{"message":"Hide \"Open in Steam\" banner"},"options_steamdb_rating":{"message":"Display SteamDB rating on product pages"},"options_enhancement_appicon":{"message":"Display product icon on store and community pages"},"options_improve_achievements":{"message":"Improve the personal achievements page"},"options_achievements_global_unlock":{"message":"Display global achievement unlock percentage"},"options_modernized_achievements":{"message":"Modernized design"},"options_achievement_groups":{"message":"Group achievements with data from Steam Hunters"},"options_spoiler_achievements":{"message":"Put hidden achievements behind a spoiler element"},"options_prevent_store_images":{"message":"Stop images from loading on product pages"},"options_prevent_store_images_description":{"message":"Some developers put megabytes of images in product descriptions which can take a while to load, click on an image to load"},"options_builtin_collapse_library":{"message":"Add a button to collapse the \"already in your library\" block"},"options_builtin_card_drops":{"message":"Display total amount of card drops remaining on badges page"},"options_builtin_queue_cheat":{"message":"Add a button to automatically discover the queue during sales"},"options_builtin_multibuy_redirect":{"message":"Redirect back to game cards page after buying remaining cards"},"options_builtin_achievements_global":{"message":"Improve global achievements page"},"options_builtin_achievements_link":{"message":"Link to personal achievements page"},"options_builtin_achievements_locked":{"message":"Display a lock icon for locked achievements"},"options_builtin_achievements_csrating":{"message":"Display CS rating history on CS2 achievements page"},"open_desktop_app":{"message":"Open in Desktop App"},"boostercreator_available_at_date":{"message":"You will not be able to create another Booster Pack for this game until $available_date$.","placeholders":{"available_date":{"content":"$1","example":"19 Jul @ 6:44pm"}}}};
const ICONS = {"icons/48.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAMAAABg3Am1AAAAtFBMVEUzMzP////8/Pzf39+pqak0NDTq6urT09P4+PiKiopQUFA2Njbh4eFycnJcXFzj4+PLy8uRkZGNjY1paWlJSUnl5eXb29u9vb2tra2Xl5dvb29FRUXw8PDPz8/Hx8fExMSjo6OgoKB8fHx0dHRAQEA5OTnBwcGzs7N3d3dlZWViYmLX19fV1dWFhYVfX1+cnJxWVlZMTExHR0c8PDy4uLienp6AgIBkZGRaWlpVVVXz8/Py8vIAiue9AAABsklEQVRIx+2U15aCMBCGJxBKAEWaCKxdFHtvu+//XkuwcAjBqz1e7PG7gcz8Icn8E+DDWxg5dquriKYnKmNsO6PX6s26iYoIi0CrUks1hVGrsvedPhoOV79tFNWN0zZ23ThKxgIaR2X96qv48SGE2EoSCw/g/IPkDat3i3qEwWno2UYnJ7AQktnTt4r6ww5W7T1N6H4CQRo5MhPCfidfozmloXovsEnQcyBR09gCyuzCwDcFsWPrj4gejy7kVrtFZXGlyzJYxvT1evQE9GDN6OI+me2fo2kXXHuOcuihOWU1/KG+owPnsBJQQX/lGEf3KuCBRZZkaRer3I6gDFFR1khf84WMCsyRSsr6XprRNuu5wDSfEmha+uyx+hrNavf2HuftTQuh0VyNmZB1Xh241LNeZIImDU6Ay4TmDCboI0pfL8v1fpby2WVvh23WJPZWNW+HL213INwtwkNXuovdIZbvxRpAiZmX3x6x3em0RfUZ8GZ842TERa42booNVi3i82vjotDK/kumqHRbVhj9mXHG/zDOqDZOnAGHmJiIi0F04CNxjDPwVIJqcuO8h3Ef3sEv/A0iGAsAhhcAAAAASUVORK5CYII=","icons/achievements_completed.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIGZpbGw9Im5vbmUiIGNsYXNzPSJfMXVLbGZjMV9aNDlseFJOU2N0Z083eSIgdmlld0JveD0iMCAwIDM2IDM2Ij48cGF0aCBmaWxsPSJ1cmwoI2IpIiBzdHJva2U9InVybCgjYSkiIHN0cm9rZS13aWR0aD0iMS41IiBkPSJtMTAuMTc4IDEwLjAyNi4yMTUtLjIyVjUuNTI5SDE0LjZsLjIyLS4yMjRMMTggMi4wN2wzLjE4IDMuMjM0LjIyLjIyNGg0LjIwN3Y0LjI3OWwuMjE1LjIxOSAyLjczMyAyLjc4LTIuNzMzIDIuNzgtLjIxNS4yMTh2NC4yNzlIMjEuNGwtLjIyLjIyNUwxOCAyMy41NGwtMy4xOC0zLjIzMy0uMjItLjIyNWgtNC4yMDd2LTQuMjc5bC0uMjE1LS4yMTktMi43MzMtMi43OCAyLjczMy0yLjc4Wm00LjU2MiAxOC4wMDYtMy4xOCA1LjM5LTEuNzA4LTMuNDc1LS4yMDYtLjQySDYuMjk1bDIuMzktNC4xNjZoMy40M2wyLjYyNSAyLjY3Wm0xMi4wODEgMS40OTZoLS40NjdsLS4yMDYuNDE5LTEuNzA4IDMuNDc1LTMuMTgtNS4zOSAyLjYyNi0yLjY3aDMuNDNsMi4zOSA0LjE2NkgyNi44MloiLz48Y2lyY2xlIGN4PSIxOCIgY3k9IjEzIiByPSI1LjUiIGZpbGw9IiNGRkM4MkMiIHN0cm9rZT0iI0ZGQUIyQyIvPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0iYiIgeDE9IjcuMDgiIHgyPSIzMy42NjkiIHkxPSIzLjcyIiB5Mj0iMjUuMDciIGdyYWRpZW50VW5pdHM9InVzZXJTcGFjZU9uVXNlIj48c3RvcCBzdG9wLWNvbG9yPSIjMDA1NkQ2Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMUE5RkZGIi8+PC9saW5lYXJHcmFkaWVudD48bGluZWFyR3JhZGllbnQgaWQ9ImEiIHgxPSI3LjA4IiB4Mj0iMzMuNjY5IiB5MT0iMy43MiIgeTI9IjI1LjA3IiBncmFkaWVudFVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHN0b3Agc3RvcC1jb2xvcj0iIzAwNTZENiIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzFBOUZGRiIvPjwvbGluZWFyR3JhZGllbnQ+PC9kZWZzPjwvc3ZnPg==","icons/image.svg":"data:image/svg+xml;base64,PCEtLSBodHRwczovL2x1Y2lkZS5kZXYvaWNvbnMvaW1hZ2Utb2ZmIC0tPgo8c3ZnIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM1MzdjYTYiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj4KCTxsaW5lIHgxPSIyIiB4Mj0iMjIiIHkxPSIyIiB5Mj0iMjIiLz4KCTxwYXRoIGQ9Ik0xMC40MSAxMC40MWEyIDIgMCAxIDEtMi44My0yLjgzIi8+Cgk8bGluZSB4MT0iMTMuNSIgeDI9IjYiIHkxPSIxMy41IiB5Mj0iMjEiLz4KCTxsaW5lIHgxPSIxOCIgeDI9IjIxIiB5MT0iMTIiIHkyPSIxNSIvPgoJPHBhdGggZD0iTTMuNTkgMy41OUExLjk5IDEuOTkgMCAwIDAgMyA1djE0YTIgMiAwIDAgMCAyIDJoMTRjLjU1IDAgMS4wNTItLjIyIDEuNDEtLjU5Ii8+Cgk8cGF0aCBkPSJNMjEgMTVWNWEyIDIgMCAwIDAtMi0ySDkiLz4KPC9zdmc+Cg==","icons/pcgamingwiki.svg":"data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPHN2ZyB2ZXJzaW9uPSIxLjEiIGlkPSJMYXllcl8xIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB4PSIwcHgiIHk9IjBweCIgd2lkdGg9IjE2cHgiIGhlaWdodD0iMTZweCIgdmlld0JveD0iMCAwIDE2IDE2IiBlbmFibGUtYmFja2dyb3VuZD0ibmV3IDAgMCAxNiAxNiIgeG1sOnNwYWNlPSJwcmVzZXJ2ZSI+Cjxwb2x5Z29uIG9wYWNpdHk9IjAuNzUiIGZpbGw9IiNGRkZGRkYiIGVuYWJsZS1iYWNrZ3JvdW5kPSJuZXcgICAgIiBwb2ludHM9IjcuNSwxNS4xMzQgMS41LDEzLjIzIDEuNSwyLjY4MiA3LjUsMC42MzQgIi8+CjxwYXRoIG9wYWNpdHk9IjAuNSIgZmlsbD0iI0ZGRkZGRiIgZW5hYmxlLWJhY2tncm91bmQ9Im5ldyAgICAiIGQ9Ik0xMi44ODEsMS4zMDVMOC4zNDQsMC42MzR2MTQuNWw0LjU4NC0wLjU5NkwxMi44ODEsMS4zMDV6ICAgTTEwLjM0NCwxMy43ODdsLTEsMC4xMTVWOC41aDFWMTMuNzg3eiBNMTIuMzQ0LDYuOTQ3bC0xLjAyMS0wLjA3NWMtMC4xNTEsMC4yMjItMC40MjksMC4zNzctMC43MiwwLjM3NyAgYy0wLjM0MiwwLTAuNDM4LTAuMjAzLTAuNTc0LTAuNDkyTDkuMzQ0LDYuNjg4VjUuODVsMC43NDcsMC4wNzVjMC4xNTEtMC4yMjIsMC4yOTItMC4zNzcsMC41ODMtMC4zNzcgIGMwLjM0MiwwLDAuNjQ0LDAuMjAzLDAuNzc5LDAuNDkybDAuODkxLDAuMDY5VjYuOTQ3eiBNMTIuMzQ0LDQuMjgxbC0zLTAuMjZWMy4xODRsMywwLjI2VjQuMjgxeiIvPgo8L3N2Zz4=","icons/steamhunters.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbDpzcGFjZT0icHJlc2VydmUiIGZpbGwtcnVsZT0iZXZlbm9kZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgc3Ryb2tlLW1pdGVybGltaXQ9IjIiIGNsaXAtcnVsZT0iZXZlbm9kZCIgdmlld0JveD0iMCAwIDE2IDE2Ij48ZyBmaWxsLXJ1bGU9Im5vbnplcm8iPjxwYXRoIGZpbGw9IiM3YmI2ZmYiIGQ9Ik0wIDdoMTJWMy41bDQgNC00IDRWOEgwVjdaIi8+PHBhdGggZmlsbD0iI2ZmZiIgZD0iTTggOWgydjVIOFY5Wm0wLTdoMnY0SDhWMlptNCAxMXYxaDJ2LTNsLTEgMS0xIDFabTItOVYyaC0ybDEgMSAxIDFaTTMgNWMwLS41LjUtMSAxLTEgLjUuMS45LjUgMSAxaDJhMy4yIDMuMiAwIDAgMC0zLTNDMi40IDIgMSAzLjQgMSA1YzAgLjMgMCAuNy4yIDFoMi41Yy0uNC0uMy0uNy0uNy0uNy0xWm0yIDVjMCAuNy0uMiAxLjMtLjYgMS43IDAgLjItLjIuMy0uNC4zLS4zIDAtMS0uNi0xLTFIMWMwIC44LjQgMS41IDEgMmEzIDMgMCAwIDAgMiAxYy43IDAgMS40LS40IDEuOS0xIC44LS44IDEuMi0yIDEuMS0zbC0uMi0xSDQuNGMuMy4zLjUuNy42IDFaIi8+PC9nPjwvc3ZnPg==","icons/white.svg":"data:image/svg+xml;base64,PHN2ZyB4bWxuczpkYz0iaHR0cDovL3B1cmwub3JnL2RjL2VsZW1lbnRzLzEuMS8iIHhtbG5zOnJkZj0iaHR0cDovL3d3dy53My5vcmcvMTk5OS8wMi8yMi1yZGYtc3ludGF4LW5zIyIgeG1sbnM6c3ZnPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB2ZXJzaW9uPSIxLjEiIHZpZXdCb3g9IjAgMCAxMjggMTI4Ij4KCTxwYXRoIGQ9Ik0gNjMuOSAwIEMgMzAuNSAwIDMuMSAxMS45IDAuMSAyNy4xIGwgMzUuNiA2LjcgYyAyLjkgLTAuOSA2LjIgLTEuMyA5LjYgLTEuMyBsIDE2LjcgLTEwIGMgLTAuMiAtMi41IDEuMyAtNS4xIDQuNyAtNy4yIDQuOCAtMy4xIDEyLjMgLTQuOCAxOS45IC00LjggNS4yIC0wLjEgMTAuNSAwLjcgMTUgMi4yIDExLjIgMy44IDEzLjcgMTEuMSA1LjcgMTYuMyAtNS4xIDMuMyAtMTMuMyA1IC0yMS40IDQuOCBsIC0yMiA3LjkgYyAtMC4yIDEuNiAtMS4zIDMuMSAtMy40IDQuNSAtNS45IDMuOCAtMTcuNCA0LjcgLTI1LjYgMS45IC0zLjYgLTEuMiAtNiAtMyAtNyAtNC44IEwgMi41IDM4LjQgQyA0LjggNDIgOC41IDQ1LjMgMTMuMyA0OC4yIDUgNTMgMCA1OSAwIDY1LjUgMCA3MS45IDQuOCA3Ny44IDEyLjkgODIuNiA0LjggODcuMyAwIDkzLjIgMCA5OS42IDAgMTE1LjMgMjguNiAxMjggNjQgMTI4IDk5LjMgMTI4IDEyOCAxMTUuMyAxMjggOTkuNiAxMjggOTMuMiAxMjMuMiA4Ny4zIDExNS4xIDgyLjYgMTIzLjIgNzcuOCAxMjggNzEuOSAxMjggNjUuNSAxMjggNTkgMTIzIDUyLjkgMTE0LjYgNDguMSAxMjIuOSA0MyAxMjcuOSAzNi43IDEyNy45IDI5LjkgMTI3LjkgMTMuNCA5OS4yIDAgNjMuOSAwIFogbSAyMi44IDE0LjIgYyAtNS4yIDAuMSAtMTAuMiAxLjIgLTEzLjQgMy4zIC01LjUgMy42IC0zLjggOC41IDMuOCAxMS4xIDcuNiAyLjYgMTguMSAxLjggMjMuNiAtMS44IDUuNSAtMy42IDMuOCAtOC41IC0zLjggLTExIC0zLjEgLTEgLTYuNyAtMS41IC0xMC4yIC0xLjUgeiBtIDAuMyAxLjcgYyA3LjQgMCAxMy4zIDIuOCAxMy4zIDYuMiAwIDMuNCAtNS45IDYuMiAtMTMuMyA2LjIgLTcuNCAwIC0xMy4zIC0yLjggLTEzLjMgLTYuMiAtMCAtMy40IDUuOSAtNi4yIDEzLjMgLTYuMiB6IG0gLTQxLjcgMTguNSAwIDAgYyAtMS42IDAuMSAtMy4xIDAuMiAtNC42IDAuNCBsIDkuMSAxLjcgYSAxMC44IDUgMCAxIDEgLTguMSA5LjMgbCAtOC45IC0xLjcgYyAxIDAuOSAyLjQgMS43IDQuMyAyLjQgNi40IDIuMiAxNS40IDEuNSAyMCAtMS41IDQuNiAtMyAzLjIgLTcuMiAtMy4yIC05LjMgLTIuNiAtMC45IC01LjcgLTEuMyAtOC42IC0xLjMgeiBtIDYzLjcgMTYuNiAwIDkuMyBjIDAgMTEgLTIwLjIgMTkuOSAtNDUgMTkuOSAtMjQuOSAwIC00NSAtOC45IC00NSAtMTkuOSBsIDAgLTkuMiBjIDExLjUgNS4zIDI3LjQgOC42IDQ0LjkgOC42IDE3LjYgMCAzMy42IC0zLjMgNDUuMiAtOC43IHogbSAwIDM0LjYgMCA4LjggYyAwIDExIC0yMC4yIDE5LjkgLTQ1IDE5LjkgLTI0LjkgMCAtNDUgLTguOSAtNDUgLTE5LjkgbCAwIC04LjggYyAxMS42IDUuMSAyNy40IDguMiA0NSA4LjIgMTcuNiAwIDMzLjUgLTMuMSA0NSAtOC4yIHoiIHN0eWxlPSJmaWxsOiNGRkY7Ii8+Cjwvc3ZnPgo="};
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


/* ===== scripts/common.js (shared by every content script) ===== */
/* exported _t, ExtensionApi, GetCurrentAppID, GetHomepage, GetOption, GetLanguage, GetLocalResource, SendMessageToBackgroundScript, SetOption, WriteLog */

'use strict';

/** @type {typeof chrome|typeof browser} ExtensionApi */
// eslint-disable-next-line no-var
var ExtensionApi = EXT_API;

// exported variable needs to be `var`
/** @type {number|undefined} */
// eslint-disable-next-line no-var
var CurrentAppID;

/**
 * @param {string} url
 * @returns {number}
 */
function GetAppIDFromUrl( url )
{
	const appid = url.match( /\/(?:app|sub|bundle|friendsthatplay|gamecards|recommended|widget)\/(?<id>[0-9]+)/ );

	return appid ? Number.parseInt( appid.groups.id, 10 ) : -1;
}

function GetCurrentAppID()
{
	if( !CurrentAppID )
	{
		CurrentAppID = GetAppIDFromUrl( location.pathname );
	}

	return CurrentAppID;
}

function GetHomepage()
{
	return 'https://steamdb.info/';
}

/**
 * @param {string} message
 * @param {string[]} substitutions
 * @returns {string}
 */
function _t( message, substitutions = [] )
{
	return ExtensionApi.i18n.getMessage( message, substitutions );
}

function GetLanguage()
{
	return ExtensionApi.i18n.getUILanguage();
}

/**
 * @callback GetOptionCallback
 * @param {{[key: string]: any}} items
 */

/**
 * @param {{[key: string]: any}} items
 * @param {GetOptionCallback} callback
 */
function GetOption( items, callback )
{
	ExtensionApi.storage.sync.get( items ).then( callback );
}

/**
 * @param {string} option
 * @param {any} value
 */
function SetOption( option, value )
{
	/** @type {{ [key: string]: any }} */
	const obj = {};
	obj[ option ] = value;

	ExtensionApi.storage.sync.set( obj );
}

/**
 * @param {string} res
 */
function GetLocalResource( res )
{
	return ExtensionApi.runtime.getURL( res );
}

/**
 * @callback SendMessageToBackgroundScriptCallback
 * @param {{success: boolean, error?: string, data?: any}?} data
 */

/**
 * @param {{contentScriptQuery: string, [key: string]: any}} message
 * @param {SendMessageToBackgroundScriptCallback} callback
 */
function SendMessageToBackgroundScript( message, callback )
{
	/** @param {Error} error */
	const errorCallback = ( error ) => callback( { success: false, error: error.message } );

	try
	{
		ExtensionApi.runtime
			// @ts-ignore - janky type definitions
			.sendMessage( message )
			.then( callback )
			.catch( errorCallback );
	}
	catch( error )
	{
		if( error instanceof Error )
		{
			errorCallback( error );
		}
		else
		{
			errorCallback( new Error( String( error ) ) );
		}
	}
}

function WriteLog( )
{
	console.log( '%c[SteamDB]%c', 'color:#2196F3; font-weight:bold;', '', ...arguments );
}


/* ===== scripts/background.js ===== */
(function () {
"use strict";
'use strict';

/** @type {string|null} */
let storeSessionId = null;

/** @type {Record<string, any>|null} */
let userDataCache = null;

/** @type {Record<string, any>|null} */
let userFamilyDataCache = null;

let nextAllowedRequest = 0;

/** @type {typeof chrome|typeof browser} ExtensionApi */
const ExtensionApi = BG_API;

ExtensionApi.runtime.onInstalled.addListener( ( event ) =>
{
	if( event.reason === ExtensionApi.runtime.OnInstalledReason.INSTALL )
	{
		ExtensionApi.tabs.create( {
			url: ExtensionApi.runtime.getURL( 'options/options.html' ) + '?welcome=1',
		} );
	}
} );

ExtensionApi.runtime.onMessage.addListener( ( request, sender, callback ) =>
{
	if( !sender || !sender.tab )
	{
		return false;
	}

	if( !Object.hasOwn( request, 'contentScriptQuery' ) )
	{
		return false;
	}

	switch( request.contentScriptQuery )
	{
		case 'InvalidateCache': InvalidateCache(); callback(); return true;
		case 'FetchSteamUserData': FetchSteamUserData( callback ); return true;
		case 'FetchSteamUserFamilyData': FetchSteamUserFamilyData( callback ); return true;
		case 'FamilyDataIsStale': FamilyDataIsStale( callback ); return true;
		case 'SetSteamUserFamilyData': SetSteamUserFamilyData( request.data, callback ); return true;
		case 'GetApp': GetApp( request.appid, callback ); return true;
		case 'GetAppPrice': GetAppPrice( request, callback ); return true;
		case 'GetAchievementsGroups': GetAchievementsGroups( request.appid, callback ); return true;
		case 'StoreWishlistAdd': StoreWishlistAdd( request.appid, callback ); return true;
		case 'StoreWishlistRemove': StoreWishlistRemove( request.appid, callback ); return true;
		case 'StoreFollow': StoreFollow( request.appid, callback ); return true;
		case 'StoreUnfollow': StoreUnfollow( request.appid, callback ); return true;
		case 'StoreIgnore': StoreIgnore( request.appid, callback ); return true;
		case 'StoreUnignore': StoreUnignore( request.appid, callback ); return true;
		case 'StoreAddToCart': StoreAddToCart( request, callback ); return true;
		case 'StoreAddFreeLicense': StoreAddFreeLicense( request, callback ); return true;
		case 'StoreRemoveFreeLicense': StoreRemoveFreeLicense( request, callback ); return true;
		case 'StoreRequestPlaytestAccess': StoreRequestPlaytestAccess( request, callback ); return true;
	}

	callback( { success: false, error: 'Unknown query' } );
	return false;
} );

async function InvalidateCache()
{
	userDataCache = null;
	userFamilyDataCache = null;

	SetLocalOption( 'userdata.cached', Date.now() );

	// Family data can only be refetched by a store page, so keep serving the old data but mark it stale
	const cacheData = await GetLocalOption( { userfamilydata: false } );
	const cache = cacheData.userfamilydata && JSON.parse( cacheData.userfamilydata );

	SetLocalOption( 'userfamilydata', cache && cache.data ? JSON.stringify( { data: cache.data, cached: 0 } ) : '{}' );
}

/**
 * @param {(obj: {data: Record<string, any>}|{error: string, data?: Record<string, any>}) => void} callback
 */
async function FetchSteamUserData( callback )
{
	if( userDataCache !== null )
	{
		callback( { data: userDataCache } );
		return;
	}

	const now = Date.now();
	const cacheData = await GetLocalOption( { 'userdata.cached': now } );
	let cacheTime = cacheData[ 'userdata.cached' ];

	if( now > cacheTime + 3600000 )
	{
		await SetLocalOption( 'userdata.cached', now );
		cacheTime = now;
	}

	const params = new URLSearchParams();
	params.set( '_', cacheTime );

	try
	{
		const responseFetch = await bgFetch(
			`https://store.steampowered.com/dynamicstore/userdata/?${params.toString()}`,
			{
				credentials: 'include',
				headers: {
				// Pretend we're doing a normal navigation request.
				// This will trigger login.steampowered.com redirect flow if user has expired cookies.
					Accept: 'text/html',
				},
			}
		);
		const response = await responseFetch.json();

		if( !response || !response.rgOwnedPackages || !response.rgOwnedPackages.length )
		{
			throw new Error( 'Are you logged on the Steam Store in this browser?' );
		}

		// Only keep the data we actually need
		userDataCache = {
			rgOwnedPackages: response.rgOwnedPackages || [],
			rgOwnedApps: response.rgOwnedApps || [],

			rgPackagesInCart: response.rgPackagesInCart || [],
			rgAppsInCart: response.rgAppsInCart || [],

			rgIgnoredApps: response.rgIgnoredApps || {}, // object, not array
			rgIgnoredPackages: response.rgIgnoredPackages || {},

			rgFollowedApps: response.rgFollowedApps || [],
			rgWishlist: response.rgWishlist || [],
		};

		callback( { data: userDataCache } );

		await SetLocalOption( 'userdata.stored', JSON.stringify( userDataCache ) );
	}
	catch( error )
	{
		InvalidateCache();

		const data = await GetLocalOption( { 'userdata.stored': false } );

		/** @type {{error: string, data?: any}} */
		const response = {
			error: error instanceof Error ? error.message : String( error ),
		};

		if( data[ 'userdata.stored' ] )
		{
			response.data = JSON.parse( data[ 'userdata.stored' ] );
		}

		callback( response );
	}
}

/**
 * The family library is fetched by scripts/store/family.js because /um/ only works from the Steam host.
 * @param {(obj: {data: Record<string, any>}|{error: string, data?: Record<string, any>}) => void} callback
 */
async function FetchSteamUserFamilyData( callback )
{
	if( userFamilyDataCache !== null )
	{
		callback( { data: userFamilyDataCache } );
		return;
	}

	const cacheData = await GetLocalOption( { userfamilydata: false } );
	const cache = cacheData.userfamilydata && JSON.parse( cacheData.userfamilydata );

	if( cache && cache.data )
	{
		callback( { data: cache.data } );
		return;
	}

	callback( { error: 'Visit the Steam Store while logged in to load your family library.' } );
}

/**
 * @param {(obj: {data: boolean}) => void} callback
 */
async function FamilyDataIsStale( callback )
{
	const cacheData = await GetLocalOption( { userfamilydata: false } );
	const cache = cacheData.userfamilydata && JSON.parse( cacheData.userfamilydata );

	callback( { data: !cache || !cache.cached || Date.now() >= cache.cached + 21600000 } );
}

/**
 * @param {Record<string, any>} data
 * @param {() => void} callback
 */
async function SetSteamUserFamilyData( data, callback )
{
	userFamilyDataCache = data;

	await SetLocalOption( 'userfamilydata', JSON.stringify( {
		data,
		cached: Date.now()
	} ) );

	callback();
}

/**
 * @param {Response} response
 */
function GetJsonWithStatusCheck( response )
{
	if( !response.ok )
	{
		if( response.status === 429 )
		{
			let retryAfter = Number.parseInt( response.headers.get( 'Retry-After' ), 10 );

			if( Number.isNaN( retryAfter ) || retryAfter < 1 )
			{
				retryAfter = 60;
			}

			nextAllowedRequest = Date.now() + ( retryAfter * 1000 ) + ( Math.random() * 10000 );

			console.log( 'Rate limited for', retryAfter, 'seconds, retry after', new Date( nextAllowedRequest ) );
		}

		const e = new Error( `HTTP ${response.status}` );
		e.name = 'ServerError';
		throw e;
	}

	return response.json();
}

/**
 * @param {string} appid
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function GetApp( appid, callback )
{
	if( nextAllowedRequest > 0 && Date.now() < nextAllowedRequest )
	{
		callback( { success: false, error: 'Rate limited' } );
		return;
	}

	const params = new URLSearchParams();
	params.set( 'appid', Number.parseInt( appid, 10 ).toString() );

	bgFetch( `https://extension.steamdb.info/api/ExtensionApp/?${params.toString()}`, {
		headers: {
			Accept: 'application/json',
			'X-Requested-With': 'SteamDB',
		},
	} )
		.then( GetJsonWithStatusCheck )
		.then( callback )
		.catch( ( error ) => callback( { success: false, error: error.message } ) );
}

/**
 * @param {object} obj
 * @param {string} obj.appid
 * @param {string} obj.currency
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function GetAppPrice( { appid, currency }, callback )
{
	if( nextAllowedRequest > 0 && Date.now() < nextAllowedRequest )
	{
		callback( { success: false, error: 'Rate limited' } );
		return;
	}

	const params = new URLSearchParams();
	params.set( 'appid', Number.parseInt( appid, 10 ).toString() );
	params.set( 'currency', currency );

	bgFetch( `https://extension.steamdb.info/api/ExtensionAppPrice/?${params.toString()}`, {
		headers: {
			Accept: 'application/json',
			'X-Requested-With': 'SteamDB',
		},
	} )
		.then( GetJsonWithStatusCheck )
		.then( callback )
		.catch( ( error ) => callback( { success: false, error: error.message } ) );
}

/**
 * @param {string} appid
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function GetAchievementsGroups( appid, callback )
{
	if( nextAllowedRequest > 0 && Date.now() < nextAllowedRequest )
	{
		callback( { success: false, error: 'Rate limited' } );
		return;
	}

	const params = new URLSearchParams();
	params.set( 'appid', Number.parseInt( appid, 10 ).toString() );

	bgFetch( `https://extension.steamdb.info/api/ExtensionGetAchievements/?${params.toString()}`, {
		headers: {
			Accept: 'application/json',
			'X-Requested-With': 'SteamDB',
		},
	} )
		.then( GetJsonWithStatusCheck )
		.then( callback )
		.catch( ( error ) => callback( { success: false, error: error.message } ) );
}

/**
 * @param {string} appid
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function StoreWishlistAdd( appid, callback )
{
	const formData = new FormData();
	formData.set( 'appid', Number.parseInt( appid, 10 ).toString() );
	ExecuteStoreApiCall( 'api/addtowishlist', formData, callback );
}

/**
 * @param {string} appid
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function StoreWishlistRemove( appid, callback )
{
	const formData = new FormData();
	formData.set( 'appid', Number.parseInt( appid, 10 ).toString() );
	ExecuteStoreApiCall( 'api/removefromwishlist', formData, callback );
}

/**
 * @param {string} appid
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function StoreFollow( appid, callback )
{
	const formData = new FormData();
	formData.set( 'appid', Number.parseInt( appid, 10 ).toString() );
	ExecuteStoreApiCall( 'explore/followgame/', formData, callback );
}

/**
 * @param {string} appid
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function StoreUnfollow( appid, callback )
{
	const formData = new FormData();
	formData.set( 'appid', Number.parseInt( appid, 10 ).toString() );
	formData.set( 'unfollow', '1' );
	ExecuteStoreApiCall( 'explore/followgame/', formData, callback );
}

/**
 * @param {string} appid
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function StoreIgnore( appid, callback )
{
	const formData = new FormData();
	formData.set( 'appid', Number.parseInt( appid, 10 ).toString() );
	formData.set( 'ignore_reason', '0' );
	ExecuteStoreApiCall( 'recommended/ignorerecommendation/', formData, callback );
}

/**
 * @param {string} appid
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function StoreUnignore( appid, callback )
{
	const formData = new FormData();
	formData.set( 'appid', Number.parseInt( appid, 10 ).toString() );
	formData.set( 'remove', '1' );
	ExecuteStoreApiCall( 'recommended/ignorerecommendation/', formData, callback );
}

/**
 * @param {Record<string, string>} request
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function StoreAddToCart( request, callback )
{
	const formData = new FormData();
	formData.set( 'action', 'add_to_cart' );

	if( request.subid )
	{
		formData.set( 'subid', Number.parseInt( request.subid, 10 ).toString() );
	}
	else if( request.bundleid )
	{
		formData.set( 'bundleid', Number.parseInt( request.bundleid, 10 ).toString() );
	}
	else
	{
		return;
	}

	ExecuteStoreApiCall( 'cart/addtocart', formData, callback );
}

/**
 * @param {Record<string, string>} request
 * @param {(obj: {success: true}|{success: false, error: string, resultCode: number}) => void} callback
 */
function StoreAddFreeLicense( request, callback )
{
	/**
	 * @param {any} response
	 */
	const freeLicenseResponse = ( response ) =>
	{
		if( Array.isArray( response ) )
		{
			// This api returns [] on success
			callback( { success: true } );

			InvalidateCache();

			return;
		}

		const resultCode = response?.purchaseresultdetail ?? null;
		let message;

		switch( resultCode )
		{
			case 5: message = 'Steam says this is an invalid package.'; break;
			case 9: message = 'This product is already available in your Steam library.'; break;
			case 24: message = 'You do not own the required app.'; break;
			case 53: message = 'You got rate limited, try again later.'; break;
			default: message = resultCode === null ?
				`There was a problem adding this product to your account. ${response?.error ?? ''}` :
				`There was a problem adding this product to your account. PurchaseResultDetail=${resultCode}`;
		}

		callback( {
			success: false,
			error: message,
			resultCode,
		} );
	};

	if( request.subid )
	{
		const subid = Number.parseInt( request.subid, 10 );
		const formData = new FormData();
		formData.set( 'ajax', 'true' );

		ExecuteStoreApiCall( `freelicense/addfreelicense/${subid}`, formData, freeLicenseResponse, true );
	}
	else if( request.bundleid )
	{
		const bundleid = Number.parseInt( request.bundleid, 10 );
		const formData = new FormData();
		formData.set( 'ajax', 'true' );

		ExecuteStoreApiCall( `freelicense/addfreebundle/${bundleid}`, formData, freeLicenseResponse, true );
	}
}

/**
 * @param {Record<string, string>} request
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 */
function StoreRemoveFreeLicense( request, callback )
{
	if( request.subid )
	{
		const subid = Number.parseInt( request.subid, 10 );
		const formData = new FormData();
		formData.set( 'packageid', subid.toString() );
		ExecuteStoreApiCall( 'account/removelicense', formData, callback );
	}
}

/**
 * @param {Record<string, string>} request
 * @param {(obj: {success: boolean, granted: boolean}) => void} callback
 */
function StoreRequestPlaytestAccess( request, callback )
{
	/**
	 * @param {any} response
	 */
	const playtestResponse = ( response ) =>
	{
		if( response?.success )
		{
			const granted = !!response.granted;

			callback( { success: true, granted } );

			if( granted )
			{
				InvalidateCache();
			}
		}
		else
		{
			callback( { success: false, granted: false } );
		}
	};

	if( request.appid )
	{
		const formData = new FormData();
		ExecuteStoreApiCall( `ajaxrequestplaytestaccess/${Number.parseInt( request.appid, 10 )}`, formData, playtestResponse, true );
	}
}

/**
 * @param {string} path
 * @param {FormData} formData
 * @param {(obj: {success: true}|{success: false, error: string}) => void} callback
 * @param {boolean} rawCallback
 */
function ExecuteStoreApiCall( path, formData, callback, rawCallback = false )
{
	GetStoreSessionID( ( session ) =>
	{
		if( !session.success )
		{
			callback( session );
			return;
		}

		formData.set( 'sessionid', session.sessionID );

		const url = `https://store.steampowered.com/${path}`;

		bgFetch( url, {
			credentials: 'include',
			method: 'POST',
			body: formData,
			headers: {
				// Specify that we're doing an AJAX request, which will prevent Steam from
				// nuking users' cookies (even though it won't do that for POST requests either way)
				'X-Requested-With': 'SteamDB',
			},
		} )
			.then( async( response ) =>
			{
				// If we get 401 Unauthorized, it's likely that the login cookie has expired,
				// if that's the case, requesting page to get sessionid again should go through
				// login redirect and set a fresh login cookie.
				// Or the sessionid simply changed.
				// Except for ajaxrequestplaytestaccess which actually can return 401 as part of the api
				if( response.status === 401 && !path.startsWith( 'ajaxrequestplaytestaccess/' ) )
				{
					storeSessionId = null;
				}

				// Handle possible family view requirement
				if( response.status === 403 )
				{
					const text = await response.clone().text();

					if( text.includes( 'data-featuretarget="parentalunlock"' ) || text.includes( 'data-featuretarget="parentalfeaturerequest"' ) )
					{
						throw new Error( 'Your account is currently under Family View restrictions. You need to exit Family View by entering your PIN on the Steam store and then retry this action.' );
					}
				}

				return response.json();
			} )
			.then( ( response ) =>
			{
				if( rawCallback )
				{
					callback( response );
					return;
				}

				if( path === 'explore/followgame/' )
				{
					// This API returns just true/false instead of an object
					response = {
						success: response === true,
					};
				}

				if( response?.success )
				{
					callback( { success: true } );

					InvalidateCache();
				}
				else
				{
					callback( { success: false, error: 'Failed to do the action. Are you logged in on the Steam store?\nThis item may not be available in your country.' } );
				}
			} )
			.catch( ( error ) => callback( { success: false, error: error.message } ) );
	} );
}

/**
 * @param {(obj: {success: true, sessionID: string}|{success: false, error: string}) => void} callback
 */
function GetStoreSessionID( callback )
{
	if( storeSessionId )
	{
		callback( { success: true, sessionID: storeSessionId } );
		return;
	}

	const url = 'https://store.steampowered.com/account/preferences';

	bgFetch( url, {
		credentials: 'include',
		headers: {
			// We have to specify that we're doing a normal request (as if the user was navigating).
			// This will trigger login.steampowered.com redirect flow if user has expired cookies.
			Accept: 'text/html',
		},
	} )
		.then( ( response ) => response.text() )
		.then( ( response ) =>
		{
			const session = response.match( /g_sessionID = "(\w+)";/ );

			if( session?.[ 1 ] )
			{
				storeSessionId = session[ 1 ];

				callback( { success: true, sessionID: session[ 1 ] } );
			}
			else
			{
				callback( {
					success: false,
					error: response.includes( 'login' ) ?
						'Failed to fetch sessionid. It does not look like you are logged in to the Steam store.' :
						'Failed to fetch sessionid. Try reloading the page.',
				} );
			}
		} )
		.catch( ( error ) => callback( { success: false, error: error.message } ) );
}

/**
 * @param {{[key: string]: any}} items
 * @returns {Promise<{[key: string]: any}>}
 */
function GetLocalOption( items )
{
	return ExtensionApi.storage.local.get( items );
}

/**
 * @param {string} option
 * @param {any} value
 */
function SetLocalOption( option, value )
{
	/** @type {{ [key: string]: any }} */
	const obj = {};
	obj[ option ] = value;

	return ExtensionApi.storage.local.set( obj );
}

})();

/* ---------------- Content script entries from manifest.json ---------------- */
const ENTRIES = [
    { matches: ["https://steamdb.info/*"], exclude_matches: ["https://steamdb.info/api/*","https://steamdb.info/static/*","https://steamdb.info/embed/*"], run_at: "document_start", all_frames: false, css: [],
      js: function entry0() {
"use strict";
/* ===== scripts/steamdb/global.js ===== */
'use strict';

const EXTENSION_INTEROP_VERSION = 2;

const OnPageLoadedInit = () =>
{
	window.postMessage( {
		version: EXTENSION_INTEROP_VERSION,
		type: 'steamdb:extension-init',
		data: {
			options_url: GetLocalResource( 'options/options.html' ),
		},
	}, GetHomepage() );
};

if( document.readyState === 'loading' )
{
	document.addEventListener( 'readystatechange', OnPageLoadedInit, { once: true } );
}
else
{
	OnPageLoadedInit();
}

window.addEventListener( 'message', ( request ) =>
{
	if( !request || !request.data || request.origin !== window.location.origin )
	{
		return;
	}

	switch( request.data.type )
	{
		case 'steamdb:extension-query':
		{
			if( request.data.contentScriptQuery )
			{
				SendMessageToBackgroundScript( request.data, ( response ) =>
				{
					window.postMessage( {
						version: EXTENSION_INTEROP_VERSION,
						type: 'steamdb:extension-response',
						request: request.data,
						response,
					}, GetHomepage() );
				} );
			}
			break;
		}
		case 'steamdb:extension-invalidate-cache':
		{
			WriteLog( 'Invalidating userdata cache' );
			SendMessageToBackgroundScript( {
				contentScriptQuery: 'InvalidateCache',
			}, () =>
			{
				// noop
			} );
			break;
		}
	}
} );

GetOption( { 'steamdb-highlight': true, 'steamdb-highlight-family': true }, async( items ) =>
{
	if( !items[ 'steamdb-highlight' ] )
	{
		return;
	}

	/** @type {Promise<{data?: Record<string, any>, error?: string}>} */
	const userDataPromise = new Promise( ( resolve ) =>
	{
		SendMessageToBackgroundScript( {
			contentScriptQuery: 'FetchSteamUserData',
		}, resolve );
	} );

	/** @type {Promise<{data?: Record<string, any>, error?: string}>} */
	const familyDataPromise = new Promise( ( resolve ) =>
	{
		if( !items[ 'steamdb-highlight-family' ] )
		{
			resolve( {} );
			return;
		}

		SendMessageToBackgroundScript( {
			contentScriptQuery: 'FetchSteamUserFamilyData',
		}, resolve );
	} );

	/** @type {Promise<{data?: undefined, error?: string}>} */
	const familyDataTimeoutPromise = new Promise( ( resolve ) =>
	{
		setTimeout( () =>
		{
			resolve( { error: 'Family data timed out' } );
		}, 10000 ); // 10 seconds
	} );

	const userData = await userDataPromise;

	// If family data does not load fast enough, assume it failed
	const familyData = await Promise.race( [
		familyDataPromise,
		familyDataTimeoutPromise,
	] );

	if( userData.error )
	{
		WriteLog( 'Failed to load userdata', userData.error );

		window.postMessage( {
			version: EXTENSION_INTEROP_VERSION,
			type: 'steamdb:extension-error',
			error: `Failed to load your games. ${userData.error}`,
		}, GetHomepage() );
	}

	if( familyData.error )
	{
		WriteLog( 'Failed to load family userdata', familyData.error );
	}

	/** @type {Record<string, any>} */
	let response = null;

	if( userData.data )
	{
		response = userData.data;

		if( familyData.data )
		{
			response.rgFamilySharedApps = familyData.data.rgFamilySharedApps;

			if( familyData.data.rgOwnedApps )
			{
				// Merge owned apps from the shared library because it returns extra apps
				// that are not returned by the dynamicstore such as tools
				response.rgOwnedApps = Array.from( new Set( [
					...response.rgOwnedApps,
					...familyData.data.rgOwnedApps
				] ) );
			}
		}
	}

	const OnPageLoaded = () =>
	{
		if( response )
		{
			window.postMessage( {
				version: EXTENSION_INTEROP_VERSION,
				type: 'steamdb:extension-loaded',
				data: response,
			}, GetHomepage() );

			WriteLog(
				'Userdata loaded',
				'Packages',
				response.rgOwnedPackages?.length || 0,
				'Family Apps',
				response.rgFamilySharedApps?.length || 0,
			);
		}
	};

	const IsSiteReady = () => document.readyState === 'complete' || !!document.getElementById( 'main' );

	if( IsSiteReady() )
	{
		OnPageLoaded();
		return;
	}

	// As we wait for promises to complete first, chances are very high that the main element should be ready by now,
	// but to avoid any possible issues we still have a fallback to the mutation observer.
	//
	// The website has code to process the extension messages loaded in a script before the #main element,
	// and this script is not deferred. But to apply the highlights to all the elements correctly,
	// the site will have to wait for the DOM to complete loading before applying the highlights.
	//
	// We avoid waiting for DOMContentLoaded event and instead wait for the receiving script to be ready,
	// because postMessage() itself may take time.

	WriteLog( 'Data loaded too fast, site is not yet ready.' );

	const observer = new MutationObserver( () =>
	{
		if( IsSiteReady() )
		{
			observer.disconnect();
			OnPageLoaded();
		}
	} );

	observer.observe( document.documentElement, {
		childList: true,
		subtree: true
	} );
} );


} },
    { matches: ["https://store.steampowered.com/*","https://steamcommunity.com/*"], exclude_matches: [], run_at: "document_start", all_frames: true, css: [],
      js: null },
    { matches: ["https://store.steampowered.com/*"], exclude_matches: ["https://store.steampowered.com/account/ackgift/*","https://store.steampowered.com/account/redeemwalletcode/*","https://store.steampowered.com/actions/*","https://store.steampowered.com/api/*","https://store.steampowered.com/broadcast/*","https://store.steampowered.com/buyitem/*","https://store.steampowered.com/dynamicstore/*","https://store.steampowered.com/join/*","https://store.steampowered.com/login/*","https://store.steampowered.com/public/*","https://store.steampowered.com/saleaction/*","https://store.steampowered.com/supportmessages/*","https://store.steampowered.com/videos/*","https://store.steampowered.com/vtt/*","https://store.steampowered.com/widget/*"], run_at: "document_end", all_frames: false, css: ["styles/global.css","styles/store.css"],
      js: function entry2() {
"use strict";
/* ===== scripts/global.js ===== */
'use strict';

// There's no easier way to check if we're on error page :(
if( document.title === 'Sorry!' ||
	document.title === 'Error' ||
	document.title === '502 Bad Gateway' ||
	document.title === 'We Broke It' )
{
	const link = document.createElement( 'a' );
	link.href = 'https://steamstat.us';
	link.appendChild( document.createTextNode( _t( 'steamstatus' ) ) );

	const container = document.createElement( 'div' );
	container.className = 'steamdb_downtime';
	container.appendChild( document.createTextNode( _t( 'steamstatus_downtime' ) ) );
	container.appendChild( link );

	document.body.insertBefore( container, document.body.firstChild );

	document.body.style.margin = '0';
}
else
{
	GetOption( {
		'enhancement-hide-install-button': true,
		'enhancement-open-desktop-app-button': false,
		'enhancement-no-linkfilter': false
	}, ( items ) =>
	{
		if( items[ 'enhancement-hide-install-button' ] )
		{
			/** @type {HTMLElement} */
			const button = document.querySelector( '.header_installsteam_btn' );

			if( button )
			{
				button.setAttribute( 'hidden', 'true' );
				button.style.display = 'none';
			}
		}

		if( items[ 'enhancement-open-desktop-app-button' ] )
		{
			const installSteamBtn = document.querySelector( '.header_installsteam_btn' );

			if( installSteamBtn )
			{
				const button = document.createElement( 'a' );
				button.className = 'steamdb_open_desktop_app';
				button.href = 'steam://openurl/' + window.location;
				button.textContent = _t( 'open_desktop_app' );
				installSteamBtn.insertAdjacentElement( 'afterend', button );
			}
		}

		if( items[ 'enhancement-no-linkfilter' ] )
		{
			/** @type {NodeListOf<HTMLAnchorElement>} */
			const links = document.querySelectorAll( 'a[href^="https://steamcommunity.com/linkfilter/"]' );

			for( const link of links )
			{
				if( !link.search )
				{
					continue;
				}

				const params = new URLSearchParams( link.search );

				if( params.has( 'u' ) )
				{
					link.href = params.get( 'u' );
				}
				else if( params.has( 'url' ) )
				{
					link.href = params.get( 'url' );
				}
			}
		}
	} );

	const popup = document.querySelector( '#account_dropdown .popup_body' );

	if( popup )
	{
		const optionsLink = document.createElement( 'a' );
		optionsLink.target = '_blank';
		optionsLink.className = 'popup_menu_item steamdb_options_link';
		optionsLink.textContent = ' ' + _t( 'steamdb_options' );
		optionsLink.href = GetLocalResource( 'options/options.html' );

		const image = document.createElement( 'img' );
		image.className = 'ico16';
		image.src = GetLocalResource( 'icons/white.svg' );
		optionsLink.prepend( image );

		popup.appendChild( optionsLink );
	}
}


/* ===== scripts/store/invalidate_cache.js ===== */
'use strict';

GetOption( { 'steamdb-highlight': true }, ( items ) =>
{
	if( !items[ 'steamdb-highlight' ] )
	{
		return;
	}

	const element = document.createElement( 'script' );
	element.id = 'steamdb_invalidate_cache';
	element.type = 'text/javascript';
	element.textContent = INJECTED[ 'scripts/store/invalidate_cache_injected.js' ];

	document.head.appendChild( element );

	window.addEventListener( 'message', ( request ) =>
	{
		if( request?.data && request.data.type === 'steamdb:extension-invalidate-cache' )
		{
			WriteLog( 'Invalidating userdata cache' );
			SendMessageToBackgroundScript( {
				contentScriptQuery: 'InvalidateCache',
			}, () =>
			{
				// noop
			} );
		}
	} );
} );


} },
    { matches: ["https://store.steampowered.com/app/*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: ["styles/store.css"],
      js: function entry3() {
"use strict";
/* ===== scripts/store/app_error.js ===== */
/* exported AddLinksInErrorBox */

'use strict';

/**
 * @param {Element} container
 */
function AddLinksInErrorBox( container )
{
	const pageTypeMatch = location.pathname.match( /^\/(?:[a-z]+\/)?(?<type>app|bundle|sub)\// );

	if( !pageTypeMatch )
	{
		return;
	}

	const pageType = pageTypeMatch.groups.type;

	const linkContainer = document.createElement( 'div' );
	linkContainer.className = 'steamdb_error_link';

	// SteamDB
	let link = document.createElement( 'a' );
	link.className = 'btnv6_blue_hoverfade btn_medium';
	link.href = `${GetHomepage()}${pageType}/${GetCurrentAppID()}/`;

	let text = document.createElement( 'span' );
	text.append( document.createTextNode( _t( 'view_on_steamdb' ) ) );
	link.append( text );

	linkContainer.append( link );

	// PCGW
	if( pageType === 'app' )
	{
		linkContainer.append( document.createTextNode( ' ' ) );

		link = document.createElement( 'a' );
		link.className = 'btnv6_blue_hoverfade btn_medium';
		link.href = 'https://pcgamingwiki.com/api/appid.php?appid=' + GetCurrentAppID() + '&utm_source=SteamDB';

		text = document.createElement( 'span' );
		text.append( document.createTextNode( _t( 'view_on_pcgamingwiki' ) ) );
		link.append( text );

		linkContainer.append( link );
	}

	container.append( linkContainer );
}


/* ===== scripts/store/app.js ===== */
/* global AddLinksInErrorBox */

'use strict';

const language = GetLanguage();
const numberFormatter = new Intl.NumberFormat( language );

if( document.getElementById( 'error_box' ) )
{
	AddLinksInErrorBox( document.getElementById( 'error_box' ) );
}
else
{
	GetOption( {
		'button-app': true,
		'button-pcgw': true,
		'link-subid': true,
		'online-stats': true,
		'steamdb-lowest-price': true,
		'steamdb-rating': true,
		'steamdb-last-update': true,
		'steamdb-dev-pub-links': true,
		'enhancement-hide-mobile-app-button': false,
		'collapse-already-in-library': false,
		'enhancement-hide-install-button': true,
	}, ( items ) =>
	{
		if( ( items[ 'steamdb-last-update' ] || items[ 'online-stats' ] ) && !document.querySelector( '.game_area_dlc_bubble' ) )
		{
			DrawOnlineStatsWidget( items );
		}

		if( items[ 'steamdb-lowest-price' ] )
		{
			DrawLowestPrice();
		}

		if( items[ 'enhancement-hide-install-button' ] )
		{
			// On app page, `Install Steam` and `Play Now` buttons share the same `.game_area_already_owned_btn` class.
			// To distinguish them, we are hiding the first one only if href attribute points to /about/ to avoid
			// hiding the `Play Now` button or any other in the event Valve decides to change the order.

			/** @type {HTMLAnchorElement} */
			const button = document.querySelector( '.game_area_already_owned_btn:first-of-type a' );

			if( button && button.pathname === '/about/' )
			{
				button.setAttribute( 'hidden', 'true' );
				button.style.display = 'none';
			}
		}

		if( items[ 'enhancement-hide-mobile-app-button' ] )
		{
			/** @type {HTMLMetaElement} */
			let button = document.querySelector( '.open_in_steam_container' );

			if( button )
			{
				button.setAttribute( 'hidden', 'true' );
				button.style.display = 'none';
			}

			button = document.querySelector( '.banner_open_in_steam' );

			if( button )
			{
				button.setAttribute( 'hidden', 'true' );
			}
		}

		if( items[ 'button-app' ] )
		{
			let container = document.querySelector( '.apphub_OtherSiteInfo' );

			if( !container )
			{
				// Steam China has no community hub
				const headerStandardTop = document.querySelector( '.apphub_HeaderStandardTop' );

				if( headerStandardTop )
				{
					container = document.createElement( 'div' );
					container.className = 'apphub_OtherSiteInfo';
					headerStandardTop.prepend( container );
				}
			}

			if( container )
			{
				const link = document.createElement( 'a' );
				link.className = 'btnv6_blue_hoverfade btn_medium btn_steamdb';
				link.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/';

				const element = document.createElement( 'span' );
				element.dataset.tooltipText = _t( 'view_on_steamdb' );
				link.appendChild( element );

				const image = document.createElement( 'img' );
				image.className = 'ico16';
				image.src = GetLocalResource( 'icons/white.svg' );

				element.appendChild( image );

				container.insertBefore( link, container.firstChild );
			}

			const lastLinkBar = document.querySelector( '#appDetailsUnderlinedLinks .linkbar:last-child' );

			if( lastLinkBar )
			{
				const link = document.createElement( 'a' );
				link.className = 'linkbar linkbar_steamdb';
				link.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/';

				const image = document.createElement( 'img' );
				image.src = GetLocalResource( 'icons/white.svg' );
				link.append( image );

				const span = document.createElement( 'span' );
				span.className = 'social_account';
				span.textContent = _t( 'view_on_steamdb' );
				link.append( span );

				lastLinkBar.insertAdjacentElement( 'afterend', link );
			}
		}

		if( items[ 'button-pcgw' ] )
		{
			let container = document.querySelector( '.apphub_OtherSiteInfo' );

			if( !container )
			{
				// Steam China has no community hub
				const headerStandardTop = document.querySelector( '.apphub_HeaderStandardTop' );

				if( headerStandardTop )
				{
					container = document.createElement( 'div' );
					container.className = 'apphub_OtherSiteInfo';
					headerStandardTop.prepend( container );
				}
			}

			if( container )
			{
				const link = document.createElement( 'a' );
				link.className = 'btnv6_blue_hoverfade btn_medium btn_steamdb';
				link.href = 'https://pcgamingwiki.com/api/appid.php?appid=' + GetCurrentAppID() + '&utm_source=SteamDB';

				const element = document.createElement( 'span' );
				element.dataset.tooltipText = _t( 'view_on_pcgamingwiki' );
				link.appendChild( element );

				const image = document.createElement( 'img' );
				image.className = 'ico16';
				image.src = GetLocalResource( 'icons/pcgamingwiki.svg' );

				element.appendChild( image );

				container.insertBefore( link, container.firstChild );
				container.insertBefore( document.createTextNode( ' ' ), link.nextSibling );
			}

			const lastLinkBar = document.querySelector( '#appDetailsUnderlinedLinks .linkbar:last-child' );

			if( lastLinkBar )
			{
				const link = document.createElement( 'a' );
				link.className = 'linkbar linkbar_steamdb';
				link.href = 'https://pcgamingwiki.com/api/appid.php?appid=' + GetCurrentAppID() + '&utm_source=SteamDB';

				const image = document.createElement( 'img' );
				image.src = GetLocalResource( 'icons/pcgamingwiki.svg' );
				link.append( image );

				const span = document.createElement( 'span' );
				span.className = 'social_account';
				span.textContent = _t( 'view_on_pcgamingwiki' );
				link.append( span );

				lastLinkBar.insertAdjacentElement( 'afterend', link );
			}
		}

		if( items[ 'link-subid' ] )
		{
			// Find each "add to cart" button
			/** @type {NodeListOf<HTMLInputElement>} */
			let container = document.querySelectorAll( 'input[name="subid"]' );

			let hasDropdowns = false;

			for( const inputElement of container )
			{
				const subid = inputElement.value;
				let element = inputElement.parentElement.parentElement;

				// Is this a subscription selector?
				if( subid.length > 0 )
				{
					if( element.className === 'game_purchase_action_bg' ) // series episode
					{
						element = element.parentElement;
					}
					else
					{
						element = element.querySelector( '.game_purchase_action' );
					}

					if( element )
					{
						InsertPurchaseBlockId( element, 'sub', Number.parseInt( subid, 10 ) );
					}
				}
				else if( element.querySelector( '.game_area_purchase_game_dropdown_selection' ) )
				{
					hasDropdowns = true;

					InsertPurchaseBlockId( element, 'sub', 0 );
				}
			}

			// Add license for free apps
			container = document.querySelectorAll( '.btn_addtocart > span[onclick]' );

			for( const element of container )
			{
				const subid = element.getAttribute( 'onclick' ).match( /AddFreeLicense\(\s*(?<id>[0-9]+)/ );

				if( !subid )
				{
					continue;
				}

				InsertPurchaseBlockId( element.closest( '.game_purchase_action' ), 'sub', Number.parseInt( subid.groups.id, 10 ) );
			}

			// Link appid in demo download banner
			let element = document.querySelector( '.demo_above_purchase' );

			if( element )
			{
				/** @type {HTMLAnchorElement} */
				const demoGameBtn = element.querySelector( '#demoGameBtn a' );

				if( demoGameBtn )
				{
					const appid = demoGameBtn.href.match( /\/install\/(?<id>[0-9]+)/ );

					if( appid )
					{
						InsertPurchaseBlockId( element.querySelector( '.game_purchase_action' ), 'app', Number.parseInt( appid.groups.id, 10 ) );
					}
				}
			}

			// Link appid in playtest banner
			element = document.querySelector( '.game_area_purchase_game.pt_active' );

			if( element )
			{
				/** @type {HTMLAnchorElement} */
				const playtestBtn = element.querySelector( '.game_purchase_action a' );

				if( playtestBtn )
				{
					const appid = playtestBtn.href.match( /\/run\/(?<id>[0-9]+)/ );

					if( appid )
					{
						InsertPurchaseBlockId( element.querySelector( '.game_purchase_action' ), 'app', Number.parseInt( appid.groups.id, 10 ) );
					}
				}
			}

			// Bundles
			container = document.querySelectorAll( 'input[name="bundleid"]' );

			for( const bundleElement of container )
			{
				const purchaseGame = bundleElement.closest( '.game_area_purchase_game' );

				if( !purchaseGame )
				{
					continue;
				}

				InsertPurchaseBlockId( purchaseGame.querySelector( '.game_purchase_action' ), 'bundle', Number.parseInt( bundleElement.value, 10 ) );
			}

			// We have to inject our JS directly into the page to hook Steam's functionality
			if( hasDropdowns )
			{
				const script = document.createElement( 'script' );
				script.id = 'steamdb_subscriptions_hook';
				script.type = 'text/javascript';
				script.textContent = INJECTED[ 'scripts/store/subscriptions.js' ];
				script.dataset.homepage = GetHomepage();

				document.head.appendChild( script );
			}
		}

		if( items[ 'steamdb-rating' ] )
		{
			const reviewsElement = /** @type {HTMLElement|null} */ ( document.querySelector( 'div[data-featuretarget="appreviews"]' ) );
			const filterOptions = reviewsElement?.dataset?.props ? JSON.parse( reviewsElement.dataset.props ).filter_options : null;

			if( filterOptions && filterOptions.nReviewsPositive + filterOptions.nReviewsNegative > 0 )
			{
				const positiveVotes = filterOptions.nReviewsPositive;
				const totalVotes = positiveVotes + filterOptions.nReviewsNegative;
				const average = positiveVotes / totalVotes;
				const score = average - ( average - 0.5 ) * ( 2 ** -Math.log10( totalVotes + 1 ) );

				let ratingClass = 'poor';

				if( totalVotes < 500 )
				{
					ratingClass = 'white';
				}
				else if( score > 0.74 )
				{
					ratingClass = 'good';
				}
				else if( score > 0.49 )
				{
					ratingClass = 'average';
				}

				const desktopReviews = document.querySelector( '#userReviews' );
				if( desktopReviews )
				{
					const container = document.createElement( 'a' );
					container.className = 'user_reviews_summary_row';
					container.href = `${GetHomepage()}app/${GetCurrentAppID()}/charts/#reviews`;
					container.dataset.tooltipText = _t( 'app_steamdb_rating_tooltip', [ FormatNumber( positiveVotes ), FormatNumber( totalVotes ) ] );

					const subtitle = document.createElement( 'div' );
					subtitle.className = 'subtitle column';
					subtitle.textContent = _t( 'app_steamdb_rating' );
					container.append( subtitle );

					const summary = document.createElement( 'div' );
					summary.className = 'summary column';
					container.append( summary );

					const link = document.createElement( 'span' );
					link.className = `steamdb_rating steamdb_rating_${ratingClass}`;
					link.textContent = ( score * 100 ).toFixed( 2 ) + '% ';
					summary.append( link );

					const count = document.createElement( 'span' );
					count.className = 'responsive_hidden';
					count.textContent = ` (${FormatNumber( totalVotes )})`;
					summary.append( count );

					// Need an extra div wrapper because Valve's tooltip bind code looks inside added nodes
					const wrapper = document.createElement( 'div' );
					wrapper.append( container );
					desktopReviews.append( wrapper );
				}

				const mobileReviews = document.querySelector( '#userReviews_responsive' );
				if( mobileReviews )
				{
					const container = document.createElement( 'a' );
					container.className = 'user_reviews_summary_row';
					container.href = `${GetHomepage()}app/${GetCurrentAppID()}/charts/#reviews`;

					// this element is not even visible
					const subtitle = document.createElement( 'div' );
					subtitle.className = 'subtitle column';
					subtitle.textContent = _t( 'app_steamdb_rating' );
					container.append( subtitle );

					const summary = document.createElement( 'div' );
					summary.className = 'summary column';
					container.append( summary );

					const responsiveText = document.createElement( 'span' );
					responsiveText.className = 'responsive_reviewdesc_short';
					summary.append( responsiveText );

					const spanText = document.createElement( 'span' );
					spanText.className = 'desc_short';
					spanText.textContent = _t( 'app_steamdb_rating' );
					responsiveText.append( spanText );

					responsiveText.append( document.createTextNode( ' ' ) );

					const span = document.createElement( 'span' );
					span.className = `steamdb_rating steamdb_rating_${ratingClass}`;
					span.textContent = ( score * 100 ).toFixed( 2 ) + '% ';
					responsiveText.append( span );

					responsiveText.append( document.createTextNode( ` (${FormatNumber( totalVotes )})` ) );

					mobileReviews.appendChild( container );
				}
			}
		}

		if( items[ 'steamdb-dev-pub-links' ] )
		{
			AddLinksToDevelopers();
		}

		// Add a collapse button to the "already in library" block which hides the review block
		AddCollapseButtonToAlreadyInLibraryBlock( items );
	} );

	// Make family share banner a link to the Steam client
	MakeGameInFamilyLinkToLibrary();

	// Valve does not invalidate cache for follow button, so we catch it here
	FollowInvalidateCache();

	// Hide steamdb curator for steamdb extension users
	HideCurator();
}

function DrawLowestPrice()
{
	/** @type {HTMLMetaElement} */
	const price = document.querySelector( 'meta[itemprop="price"]' );

	if( price && price.content !== '' )
	{
		const parsedPrice = Number.parseFloat( price.content.replace( ',', '.' ) );

		WriteLog( 'Parsed current price as', parsedPrice );

		// Do not request lowest prices if this app is free
		if( parsedPrice < 0.01 )
		{
			return;
		}
	}

	/** @type {HTMLMetaElement} */
	const currencyElement = document.querySelector( 'meta[itemprop="priceCurrency"]' );

	/** @type {string | null} */
	let currency = currencyElement ? currencyElement.content : null;

	if( window.location.hostname === 'store.steamchina.com' )
	{
		currency = 'CNY-XC';
	}

	if( !currency )
	{
		const ECurrencyCode = [
			null,
			'USD',
			'GBP',
			'EUR',
			'CHF',
			'RUB',
			'PLN',
			'BRL',
			'JPY',
			'NOK',
			'IDR',
			'MYR',
			'PHP',
			'SGD',
			'THB',
			'VND',
			'KRW',
			'TRY',
			'UAH',
			'MXN',
			'CAD',
			'AUD',
			'NZD',
			'CNY',
			'INR',
			'CLP',
			'PEN',
			'COP',
			'ZAR',
			'HKD',
			'TWD',
			'SAR',
			'AED',
			'SEK',
			'ARS',
			'ILS',
			'BYN',
			'KZT',
			'KWD',
			'QAR',
			'CRC',
			'UYU',
			'BGN',
			'HRK',
			'CZK',
			'DKK',
			'HUF',
			'RON',
		];

		const applicationConfigElement = document.getElementById( 'application_config' );

		// If the page has no priceCurrency defined, try to determine user currency from the account cart
		// This happens if the game cannot be bought (removed from store, coming soon, demos) or can only be bought via bundles
		if( applicationConfigElement?.dataset?.store_user_config )
		{
			const storeUserConfig = JSON.parse( applicationConfigElement.dataset.store_user_config );
			const currencyCode = storeUserConfig?.accountcart?.cart?.subtotal?.currency_code || // logged in
				storeUserConfig?.shoppingcart?.lineitems?.[ 0 ]?.package_item?.costwhenadded?.currencycode; // logged out, has item in cart
			currency = ECurrencyCode[ currencyCode ] || null;

			if( currency )
			{
				WriteLog( `Found currency code ${currencyCode} in store_user_config` );
			}
		}

		// If we still don't have a currency, do not request the price
		if( !currency )
		{
			WriteLog( 'Failed to determine currency, no priceCurrency and no store_user_config' );
			return;
		}
	}

	if( currency === 'USD' )
	{
		// We only need to know the country if currency is USD
		// as all other currencies are uniquely mapped already
		const applicationConfigElement = document.getElementById( 'application_config' );
		let country = null;

		if( applicationConfigElement )
		{
			const applicationConfig = JSON.parse( applicationConfigElement.dataset.config );
			country = applicationConfig.COUNTRY;

			WriteLog( `Matched country as "${country}"` );
		}
		else
		{
			WriteLog( 'Failed to find application_config element' );
		}

		// Map countries that use USD but different pricing region to their own unique currency name
		// This is done here to not send user's country to the server and to increase cache hits
		// See https://partner.steamgames.com/doc/store/pricing/currencies
		switch( country )
		{
			case 'AZ': // Azerbaijan
			case 'AM': // Armenia
			case 'BY': // Belarus
			case 'GE': // Georgia
			case 'KG': // Kyrgyzstan
			case 'MD': // Moldova
			case 'TJ': // Tajikistan
			case 'TM': // Turkmenistan
			case 'UZ': // Uzbekistan
				currency = 'USD-CIS';
				break;

			case 'BD': // Bangladesh
			case 'BT': // Bhutan
			case 'NP': // Nepal
			case 'PK': // Pakistan
			case 'LK': // Sri Lanka
				currency = 'USD-SASIA';
				break;

			case 'AR': // Argentina
			case 'BO': // Bolivia
			case 'BZ': // Belize
			case 'EC': // Ecuador
			case 'GT': // Guatemala
			case 'GY': // Guyana
			case 'HN': // Honduras
			case 'NI': // Nicaragua
			case 'PA': // Panama
			case 'PY': // Paraguay
			case 'SR': // Suriname
			case 'SV': // El Salvador
			case 'VE': // Venezuela
				currency = 'USD-LATAM';
				break;

			case 'BH': // Bahrain
			case 'DZ': // Algeria
			case 'EG': // Egypt
			case 'IQ': // Iraq
			case 'JO': // Jordan
			case 'LB': // Lebanon
			case 'LY': // Libya
			case 'MA': // Morocco
			case 'OM': // Oman
			case 'PS': // Palestine
			case 'SD': // Sudan
			case 'TN': // Tunisia
			case 'TR': // Turkey
			case 'YE': // Yemen
				currency = 'USD-MENA';
				break;
		}
	}

	WriteLog( `Currency is "${currency}"` );

	// Container
	const container = document.getElementById( 'game_area_purchase' );

	if( !container )
	{
		return;
	}

	const element = document.createElement( 'a' );
	element.className = 'steamdb_prices';
	element.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/';
	element.dir = _t( '@@bidi_dir' );

	const image = document.createElement( 'img' );
	image.src = GetLocalResource( 'icons/white.svg' );
	element.appendChild( image );

	const top = document.createElement( 'div' );
	top.className = 'steamdb_prices_top';
	top.innerHTML = _t( 'app_lowest_price', [ '…' ] );

	const bottom = document.createElement( 'div' );
	bottom.className = 'steamdb_prices_bottom';
	bottom.innerHTML = _t( 'app_lowest_date', [ '…', '…' ] );

	const textContainer = document.createElement( 'div' );
	textContainer.appendChild( top );
	textContainer.appendChild( bottom );
	element.appendChild( textContainer );

	container.insertAdjacentElement( 'afterbegin', element );

	SendMessageToBackgroundScript( {
		contentScriptQuery: 'GetAppPrice',
		appid: GetCurrentAppID(),
		currency,
	}, ( response ) =>
	{
		if( !response || !response.success )
		{
			if( response?.error )
			{
				WriteLog( `GetAppPrice failed to load: ${response.error}` );
			}
			else
			{
				WriteLog( 'GetAppPrice failed to load' );
			}

			element.remove();

			return;
		}

		WriteLog( 'GetAppPrice loaded' );

		// We trust the API, but this ensures safety
		/**
		 * @param {string} str
		 */
		const escapeHtml = ( str ) => str
			.replaceAll( '&', '&amp;' )
			.replaceAll( '<', '&lt;' )
			.replaceAll( '"', '&quot;' )
			.replaceAll( '\'', '&apos;' );

		const safePrice = escapeHtml( response.data.p );

		if( response.data.l )
		{
			top.innerHTML = _t( 'app_lowest_price_limited', [ safePrice, escapeHtml( response.data.l ) ] );
		}
		else if( Number.isInteger( response.data.d ) && response.data.d > 0 )
		{
			top.innerHTML = _t( 'app_lowest_price_discount', [ safePrice, response.data.d.toString() ] );
		}
		else
		{
			top.innerHTML = _t( 'app_lowest_price', [ safePrice ] );
		}

		// Dates
		const dateFormatter = new Intl.DateTimeFormat( language, { dateStyle: 'medium' } );
		const lastOn = dateFormatter.format( response.data.t * 1000 );
		const [ , relativeText ] = FormatRelativeDate( response.data.t );

		if( Number.isInteger( response.data.c ) && response.data.c > 1 )
		{
			bottom.textContent = _t( 'app_lowest_date_multiple', [
				lastOn,
				relativeText,
				response.data.c.toString(),
			] );
		}
		else
		{
			bottom.textContent = _t( 'app_lowest_date', [ lastOn, relativeText ] );
		}
	} );
}

async function FetchSteamApiCurrentPlayers()
{
	const applicationConfigElement = document.getElementById( 'application_config' );

	if( !applicationConfigElement )
	{
		WriteLog( 'Failed to get application_config' );
		return -1;
	}

	const applicationConfig = JSON.parse( applicationConfigElement.dataset.config );
	const webApiBaseUrl = applicationConfig.WEBAPI_BASE_URL;

	if( !webApiBaseUrl )
	{
		WriteLog( 'Failed to get WEBAPI_BASE_URL' );
		return -1;
	}

	const params = new URLSearchParams();
	params.set( 'origin', location.origin );
	params.set( 'appid', GetCurrentAppID().toString() );

	const response = await fetch(
		`${webApiBaseUrl}ISteamUserStats/GetNumberOfCurrentPlayers/v1/?${params.toString()}`,
		{
			headers: {
				Accept: 'application/json',
			}
		}
	);

	if( !response.ok )
	{
		return 0;
	}

	const data = await response.json();

	if( data && data.response && data.response.player_count > 0 )
	{
		return Number.parseInt( data.response.player_count, 10 );
	}

	return 0;
}

/**
 * @param {{ [key: string]: any }} items
 */
function DrawOnlineStatsWidget( items )
{
	let block = null;
	let onlineNow = null;
	let peakToday = null;
	let peakAll = null;
	let followers = null;
	let steamApiPlayersFetch = null;

	if( items[ 'online-stats' ] )
	{
		const container = document.querySelector( '.game_meta_data' );

		if( !container )
		{
			return;
		}

		steamApiPlayersFetch = FetchSteamApiCurrentPlayers();

		const blockInner = document.createElement( 'div' );
		blockInner.className = 'block_content_inner';

		block = document.createElement( 'div' );
		block.className = 'block responsive_apppage_details_left steamdb_stats';
		block.appendChild( blockInner );

		// Logo and link
		const link = document.createElement( 'a' );
		link.className = 'steamdb_stats_logo';
		link.dataset.tooltipText = _t( 'view_on_steamdb' );
		link.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/charts/';

		const image = document.createElement( 'img' );
		image.src = GetLocalResource( 'icons/white.svg' );
		link.appendChild( image );

		const grid = document.createElement( 'div' );
		grid.className = 'steamdb_stats_grid';
		grid.dir = _t( '@@bidi_dir' );

		blockInner.append( grid );
		blockInner.append( link );

		// Online now
		onlineNow = document.createElement( 'span' );
		onlineNow.className = 'steamdb_stats_number';
		onlineNow.textContent = '…';

		let lineText = document.createElement( 'span' );
		lineText.className = 'steamdb_stats_name';
		lineText.textContent = _t( 'app_stats_online_now' );
		grid.append( lineText );
		grid.append( onlineNow );

		// Peak today
		peakToday = document.createElement( 'span' );
		peakToday.className = 'steamdb_stats_number';
		peakToday.textContent = '…';

		lineText = document.createElement( 'span' );
		lineText.className = 'steamdb_stats_name';
		lineText.textContent = _t( 'app_stats_peak_today' );
		grid.append( lineText );
		grid.append( peakToday );

		// Peak all
		peakAll = document.createElement( 'span' );
		peakAll.className = 'steamdb_stats_number';
		peakAll.textContent = '…';

		lineText = document.createElement( 'span' );
		lineText.className = 'steamdb_stats_name';
		lineText.textContent = _t( 'app_stats_alL_time_peak' );
		grid.append( lineText );
		grid.append( peakAll );

		// Followers
		followers = document.createElement( 'span' );
		followers.className = 'steamdb_stats_number';
		followers.textContent = '…';

		lineText = document.createElement( 'span' );
		lineText.className = 'steamdb_stats_name';
		lineText.textContent = _t( 'app_stats_followers' );
		grid.append( lineText );
		grid.append( followers );

		// Add to container
		container.insertBefore( block, container.firstChild );

		// Add responsive text heading
		const responsiveHeader = document.createElement( 'div' );
		responsiveHeader.className = 'responsive_block_header responsive_apppage_details_left';
		responsiveHeader.textContent = _t( 'app_stats_online' );
		container.insertBefore( responsiveHeader, container.firstChild );
	}

	let historyLink = null;
	let historyLinkResponsive = null;

	/** @type {Element[]} */
	const updateElements = [];

	if( items[ 'steamdb-last-update' ] )
	{
		const depotsUpdate = document.createElement( 'div' );
		depotsUpdate.className = 'dev_row steamdb_last_update';

		const subtitle = document.createElement( 'div' );
		subtitle.className = 'subtitle column';
		subtitle.textContent = _t( 'app_depots_update' );

		historyLink = document.createElement( 'a' );
		historyLink.className = 'date';
		historyLink.textContent = '…';
		historyLink.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/patchnotes/';

		depotsUpdate.appendChild( subtitle );
		depotsUpdate.appendChild( historyLink );
		updateElements.push( depotsUpdate );

		const releaseDate = document.querySelector( '.release_date' );

		if( releaseDate )
		{
			releaseDate.parentNode.insertBefore( depotsUpdate, releaseDate.nextSibling );
		}
		else
		{
			const firstDevRow = document.querySelector( '.glance_ctn_responsive_left .dev_row' );

			if( firstDevRow )
			{
				firstDevRow.parentNode.insertBefore( depotsUpdate, firstDevRow );
			}
		}

		// Responsive
		const responsiveGrid = document.getElementById( 'appHeaderGridContainer' );

		if( responsiveGrid )
		{
			const label = document.createElement( 'div' );
			label.className = 'grid_label grid_date';
			label.textContent = _t( 'app_depots_updated_short' );

			const content = document.createElement( 'div' );
			content.className = 'grid_content grid_date';

			historyLinkResponsive = document.createElement( 'a' );
			historyLinkResponsive.textContent = '…';
			historyLinkResponsive.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/patchnotes/';

			content.append( historyLinkResponsive );
			responsiveGrid.append( label );
			responsiveGrid.append( content );

			updateElements.push( label, content );
		}
	}

	SendMessageToBackgroundScript( {
		contentScriptQuery: 'GetApp',
		appid: GetCurrentAppID(),
	}, ( response ) =>
	{
		if( !response || !response.success )
		{
			if( response?.error )
			{
				WriteLog( `GetApp failed to load: ${response.error}` );
			}
			else
			{
				WriteLog( 'GetApp failed to load' );
			}

			for( const el of updateElements )
			{
				el.remove();
			}

			steamApiPlayersFetch.then( ( livePlayers ) =>
			{
				if( livePlayers < 1 )
				{
					block?.remove();
					return;
				}

				onlineNow.textContent = FormatNumber( livePlayers );
			} );

			return;
		}

		WriteLog( 'GetApp loaded' );

		if( items[ 'online-stats' ] && block !== null )
		{
			onlineNow.textContent = FormatNumber( response.data.cp );
			peakToday.textContent = FormatNumber( response.data.mdp );
			peakAll.textContent = FormatNumber( response.data.mp );

			if( response.data.f > 0 )
			{
				followers.textContent = FormatNumber( response.data.f );
			}
			else
			{
				followers.previousElementSibling.remove();
				followers.remove();
			}

			steamApiPlayersFetch.then( ( livePlayers ) =>
			{
				if( livePlayers < 1 )
				{
					return;
				}

				WriteLog( 'FetchSteamApiCurrentPlayers loaded' );

				onlineNow.textContent = FormatNumber( livePlayers );

				if( livePlayers > response.data.mdp )
				{
					peakToday.textContent = FormatNumber( livePlayers );
				}

				if( livePlayers > response.data.mp )
				{
					peakAll.textContent = FormatNumber( livePlayers );
				}
			} );
		}

		if( items[ 'steamdb-last-update' ] && response.data.u )
		{
			const dateFormatter = new Intl.DateTimeFormat( language, { dateStyle: 'medium' } );
			const actualDateText = dateFormatter.format( new Date( response.data.u * 1000 ) );
			const [ daysSinceLastUpdate, relativeText ] = FormatRelativeDate( response.data.u );

			const historyRelativeDate = document.createElement( 'span' );
			historyRelativeDate.textContent = `(${relativeText})`;

			if( daysSinceLastUpdate > 365 )
			{
				historyRelativeDate.className = 'steamdb_last_update_old';
			}

			historyLink.textContent = actualDateText + ' ';
			historyLink.append( historyRelativeDate );

			if( historyLinkResponsive !== null )
			{
				historyLinkResponsive.textContent = `${actualDateText} (${relativeText})`;
			}
		}
		else
		{
			for( const el of updateElements )
			{
				el.remove();
			}
		}
	} );
}

function FollowInvalidateCache()
{
	BindFollowClick( document.querySelector( '.queue_control_button.queue_btn_follow .queue_btn_inactive' ) );
	BindFollowClick( document.querySelector( '.queue_control_button.queue_btn_follow .queue_btn_active' ) );

	/**
	 * @param {Element} el
	 */
	function BindFollowClick( el )
	{
		if( !el )
		{
			return;
		}

		el.addEventListener( 'click', () =>
		{
			WriteLog( 'Invalidating userdata cache (follow button clicked)' );

			SendMessageToBackgroundScript( {
				contentScriptQuery: 'InvalidateCache',
			}, () =>
			{
				// noop
			} );
		} );
	}
}

function HideCurator()
{
	/** @type {HTMLElement} */
	const container = document.querySelector( '.referring_curator_ctn' );

	if( container )
	{
		/** @type {HTMLAnchorElement} */
		const referring = container.querySelector( '.referringSteamCurator a' );

		if( referring )
		{
			const url = new URL( referring.href );

			if( url.pathname.startsWith( '/curator/4777282' ) )
			{
				container.hidden = true;
			}
		}
	}
}

/**
 * @param {number} num
 */
function FormatNumber( num )
{
	return numberFormatter.format( num );
}

/**
 * @param {number} date
 * @returns {[number, string]}
 */
function FormatRelativeDate( date )
{
	const relativeDateFormatter = new Intl.RelativeTimeFormat( language, { numeric: 'auto' } );
	const dayInSeconds = 24 * 60 * 60;
	const daysSinceLastUpdate = Math.floor( ( ( Date.now() / 1000 ) - date ) / dayInSeconds );

	if( daysSinceLastUpdate > 30 )
	{
		return [ daysSinceLastUpdate, relativeDateFormatter.format( -Math.round( daysSinceLastUpdate / 30 ), 'month' ) ];
	}

	return [ daysSinceLastUpdate, relativeDateFormatter.format( -daysSinceLastUpdate, 'day' ) ];
}

/**
 * @param {Element} element
 * @param {string} type
 * @param {number} id
 */
function InsertPurchaseBlockId( element, type, id )
{
	if( !element )
	{
		WriteLog( 'Tried to insert purchase block for non existing element', type, id );
		return;
	}

	const span = document.createElement( 'span' );
	span.dataset.tooltipText = _t( 'view_on_steamdb' );

	const hash = document.createElement( 'span' );
	hash.style.fontWeight = 'bold';
	hash.textContent = '# ';
	span.append( hash );

	const text = document.createElement( 'span' );
	text.className = 'steamdb_link_id';
	text.textContent = id.toString();
	span.append( text );

	const link = document.createElement( 'a' );
	link.className = 'btn_black btn_tiny steamdb_link';
	link.append( span );

	if( id < 1 )
	{
		link.href = '#';
		link.hidden = true;

		element.insertBefore( link, element.querySelector( '.game_area_purchase_game_dropdown_right_panel' ) );
	}
	else
	{
		link.href = `${GetHomepage()}${type}/${id}/`;
		element.prepend( link );
	}
}

/**
 * @param {{ [key: string]: any }} options
 */
function AddCollapseButtonToAlreadyInLibraryBlock( options )
{
	/** @type {HTMLElement} */
	const alreadyInLibrary = document.querySelector( '.game_area_already_owned .already_in_library' );

	/** @type {HTMLElement} */
	const playStats = document.querySelector( '.game_area_play_stats' );

	if( !alreadyInLibrary || !playStats )
	{
		return;
	}

	const isCollapsed = !!options[ 'collapse-already-in-library' ];

	if( isCollapsed )
	{
		playStats.hidden = true;
	}

	const link = document.createElement( 'a' );
	link.classList.add( 'steamdb_already_in_library_link' );
	const steamProtocol = window.location.hostname === 'store.steamchina.com' ? 'steamchina' : 'steam';
	link.href = `${steamProtocol}://nav/games/details/${GetCurrentAppID()}`;
	link.textContent = alreadyInLibrary.textContent;
	alreadyInLibrary.replaceChildren( link );

	const arrow = document.createElement( 'div' );
	arrow.className = 'graph_toggle_icon';
	arrow.classList.add( isCollapsed ? 'down' : 'up' );
	arrow.append( document.createTextNode( ' ' ) );

	const button = document.createElement( 'button' );
	button.type = 'button';
	button.className = 'steamdb_already_in_library_collapse';
	button.append( arrow );

	button.addEventListener( 'click', ( e ) =>
	{
		e.preventDefault();

		const hidden = !playStats.hidden;

		playStats.hidden = hidden;

		arrow.classList.toggle( 'down', hidden );
		arrow.classList.toggle( 'up', !hidden );

		SetOption( 'collapse-already-in-library', hidden );
	} );

	alreadyInLibrary.insertAdjacentElement( 'afterend', button );
	alreadyInLibrary.style.marginRight = `${button.getBoundingClientRect().width - 15}px`;
}

function MakeGameInFamilyLinkToLibrary()
{
	const inFamilyText = document.querySelector( '.game_purchase_area_owned_by_family .family_info p' );

	if( !inFamilyText )
	{
		return;
	}

	const link = document.createElement( 'a' );
	link.classList.add( 'steamdb_already_in_library_link' );
	const steamProtocol = window.location.hostname === 'store.steamchina.com' ? 'steamchina' : 'steam';
	link.href = `${steamProtocol}://nav/games/details/${GetCurrentAppID()}`;
	link.textContent = inFamilyText.textContent;
	inFamilyText.replaceChildren( link );
}

function AddLinksToDevelopers()
{
	/** @type {Element[]} */
	const rows = [];

	/** @type {Element} */
	let row = document.querySelector( '#developers_list' )?.parentElement;
	if( row )
	{
		rows.push( row );
	}

	// Next row is publisher, but it has no id we can use.
	row = row?.nextElementSibling;
	if( row )
	{
		rows.push( row );
	}

	for( const innerRow of rows )
	{
		const container = innerRow.querySelector( '.summary.column' );

		if( !container )
		{
			continue;
		}

		const isDeveloper = container.id === 'developers_list';
		const type = isDeveloper ? 'developer' : 'publisher';
		const links = container.querySelectorAll( 'a' );

		for( const originalLink of links )
		{
			if( originalLink.origin !== location.origin ) // Skip external links that could be added by other extensions
			{
				continue;
			}

			if( originalLink.parentElement?.classList.contains( 'as-homepage' ) ) // Skip "homepage" links added by Augmented Steam
			{
				continue;
			}

			const name = originalLink.textContent.trim();
			if( !name )
			{
				continue;
			}

			const link = document.createElement( 'a' );
			link.className = 'steamdb_dev_pub_link';
			link.href = `${GetHomepage()}${type}/${encodeURIComponent( name )}/`;

			const icon = document.createElement( 'img' );
			icon.src = GetLocalResource( 'icons/white.svg' );
			icon.dataset.tooltipText = _t( 'view_on_steamdb' );
			link.appendChild( icon );

			originalLink.insertAdjacentElement( 'afterend', link );
		}

		container.parentElement.classList.add( 'steamdb_dev_pub_link_container' );
	}

	// In case adding buttons causes the row to overflow, we have to ensure Steam's "plus" button gets shown
	const script = document.createElement( 'script' );
	script.id = 'steamdb_collapse_dev_pub_links';
	script.type = 'text/javascript';
	script.textContent = INJECTED[ 'scripts/store/app_collapse_long_strings.js' ];
	script.dataset.homepage = GetHomepage();

	document.head.appendChild( script );
}


} },
    { matches: ["https://store.steampowered.com/news/app/*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: ["styles/store.css"],
      js: function entry4() {
"use strict";
/* ===== scripts/store/app_error.js ===== */
/* exported AddLinksInErrorBox */

'use strict';

/**
 * @param {Element} container
 */
function AddLinksInErrorBox( container )
{
	const pageTypeMatch = location.pathname.match( /^\/(?:[a-z]+\/)?(?<type>app|bundle|sub)\// );

	if( !pageTypeMatch )
	{
		return;
	}

	const pageType = pageTypeMatch.groups.type;

	const linkContainer = document.createElement( 'div' );
	linkContainer.className = 'steamdb_error_link';

	// SteamDB
	let link = document.createElement( 'a' );
	link.className = 'btnv6_blue_hoverfade btn_medium';
	link.href = `${GetHomepage()}${pageType}/${GetCurrentAppID()}/`;

	let text = document.createElement( 'span' );
	text.append( document.createTextNode( _t( 'view_on_steamdb' ) ) );
	link.append( text );

	linkContainer.append( link );

	// PCGW
	if( pageType === 'app' )
	{
		linkContainer.append( document.createTextNode( ' ' ) );

		link = document.createElement( 'a' );
		link.className = 'btnv6_blue_hoverfade btn_medium';
		link.href = 'https://pcgamingwiki.com/api/appid.php?appid=' + GetCurrentAppID() + '&utm_source=SteamDB';

		text = document.createElement( 'span' );
		text.append( document.createTextNode( _t( 'view_on_pcgamingwiki' ) ) );
		link.append( text );

		linkContainer.append( link );
	}

	container.append( linkContainer );
}


/* ===== scripts/store/app_news.js ===== */
/* global AddLinksInErrorBox */

'use strict';

const container = document.getElementById( 'error_box' );

if( container && GetCurrentAppID() > 0 )
{
	AddLinksInErrorBox( container );
}


} },
    { matches: ["https://store.steampowered.com/app/*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: [],
      js: function entry5() {
"use strict";
/* ===== scripts/store/app_images.js ===== */
'use strict';

GetOption( {
	'prevent-store-images': false,
}, ( items ) =>
{
	if( !items[ 'prevent-store-images' ] )
	{
		return;
	}

	/** @type {HTMLImageElement[]} */
	const images = Array.from( document.querySelectorAll( '.game_area_description img, .early_access_announcements img' ) );

	if( !images.length )
	{
		return;
	}

	for( const image of images )
	{
		if( image.complete )
		{
			continue;
		}

		image.style.width = ( image.width || 100 ) + 'px';
		image.style.height = ( image.height || 100 ) + 'px';
		image.dataset.src = image.src;
		image.src = GetLocalResource( 'icons/image.svg' );
		image.addEventListener( 'click', ImageClick, { once: true } );
	}

	/**
	 * @param {MouseEvent} e
	 * @this {HTMLImageElement}
	 */
	function ImageClick( e )
	{
		this.addEventListener( 'load', ImageLoad, { once: true } );
		this.src = this.dataset.src;
		e.preventDefault();
	}

	/**
	 * @this {HTMLImageElement}
	 */
	function ImageLoad()
	{
		this.style.width = '';
		this.style.height = '';
	}
} );


} },
    { matches: ["https://store.steampowered.com/account/licenses*"], exclude_matches: [], run_at: "document_start", all_frames: false, css: ["styles/account_licenses.css"],
      js: function entry6() {
"use strict";
/* ===== scripts/store/account_licenses.js ===== */
'use strict';

setTimeout( () =>
{
	GetOption( { 'link-accountpage': true }, ( items ) =>
	{
		if( !items[ 'link-accountpage' ] )
		{
			return;
		}

		if( document.readyState === 'loading' )
		{
			document.addEventListener( 'DOMContentLoaded', OnContentLoaded );
		}
		else
		{
			OnContentLoaded();
		}

		function OnContentLoaded()
		{
			const table = document.querySelector( '.account_table' );

			if( !table )
			{
				return;
			}

			const licenses = table.querySelectorAll( 'tr' );

			if( licenses )
			{
				const params = new URLSearchParams();
				params.set( 'a', 'sub' );

				for( const tr of licenses )
				{
					const nameCell = tr.cells[ 1 ];

					if( nameCell.tagName === 'TH' )
					{
						const newTd = document.createElement( 'th' );
						newTd.className = 'steamdb_license_id_col';
						newTd.textContent = 'SteamDB';
						nameCell.after( newTd );

						continue;
					}

					/** @type {HTMLAnchorElement} */
					const link = document.createElement( 'a' );

					/** @type {HTMLAnchorElement} */
					const removeElement = nameCell.querySelector( '.free_license_remove_link a' );

					if( removeElement )
					{
						const subidMatch = removeElement.href.match( /RemoveFreeLicense\( ?(?<subid>[0-9]+)/ );

						if( !subidMatch )
						{
							continue;
						}

						const subid = subidMatch.groups.subid;

						link.href = `${GetHomepage()}sub/${subid}/`;
						link.textContent = subid;
					}
					else
					{
						params.set( 'q', nameCell.textContent.trim() );

						link.href = `${GetHomepage()}search/?${params.toString()}`;
						link.textContent = _t( 'Search' );
					}

					const newTd = document.createElement( 'td' );
					newTd.className = 'steamdb_license_id_col';
					newTd.append( link );
					nameCell.after( newTd );
				}
			}
		}
	} );
}, 0 );


} },
    { matches: ["https://store.steampowered.com/account/registerkey*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: ["styles/store.css"],
      js: function entry7() {
"use strict";
/* ===== scripts/store/registerkey.js ===== */
'use strict';

GetOption( { 'enhancement-market-ssa': true }, ( items ) =>
{
	if( items[ 'enhancement-market-ssa' ] )
	{
		/** @type {HTMLInputElement} */
		const element = document.querySelector( '#accept_ssa' );

		if( element )
		{
			element.checked = true;
		}
	}
} );

const element = document.createElement( 'script' );
element.id = 'steamdb_registerkey_hook';
element.type = 'text/javascript';
element.textContent = INJECTED[ 'scripts/store/registerkey_injected.js' ];
element.dataset.icon = GetLocalResource( 'icons/white.svg' );
element.dataset.homepage = GetHomepage();

document.head.appendChild( element );


} },
    { matches: ["https://store.steampowered.com/sub/*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: ["styles/store.css"],
      js: function entry8() {
"use strict";
/* ===== scripts/store/sub.js ===== */
'use strict';

GetOption( { 'button-sub': true }, ( items ) =>
{
	if( !items[ 'button-sub' ] )
	{
		return;
	}

	const container = document.querySelector( '.game_meta_data' );

	if( container )
	{
		let element = document.createElement( 'span' );
		element.appendChild( document.createTextNode( _t( 'view_on_steamdb' ) ) );

		const link = document.createElement( 'a' );
		link.className = 'action_btn';
		link.href = GetHomepage() + 'sub/' + GetCurrentAppID() + '/';
		link.appendChild( element );

		element = document.createElement( 'div' );
		element.className = 'block';
		element.appendChild( link );

		container.insertBefore( element, container.firstChild );
	}
} );


} },
    { matches: ["https://store.steampowered.com/bundle/*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: [],
      js: function entry9() {
"use strict";
/* ===== scripts/store/bundle.js ===== */
'use strict';

GetOption( { 'button-sub': true }, ( items ) =>
{
	if( !items[ 'button-sub' ] )
	{
		return;
	}

	const container = document.querySelector( '.game_meta_data' );

	if( container )
	{
		let element = document.createElement( 'span' );
		element.appendChild( document.createTextNode( _t( 'view_on_steamdb' ) ) );

		const link = document.createElement( 'a' );
		link.className = 'action_btn';
		link.href = GetHomepage() + 'bundle/' + GetCurrentAppID() + '/';
		link.appendChild( element );

		element = document.createElement( 'div' );
		element.className = 'block';
		element.appendChild( link );

		container.insertBefore( element, container.firstChild );
	}
} );


} },
    { matches: ["https://store.steampowered.com/widget/*"], exclude_matches: [], run_at: "document_idle", all_frames: true, css: ["styles/store.css"],
      js: function entry10() {
"use strict";
/* ===== scripts/store/widget.js ===== */
'use strict';

GetOption( { 'link-subid-widget': true }, ( items ) =>
{
	if( !items[ 'link-subid-widget' ] )
	{
		return;
	}

	const link = document.createElement( 'a' );
	link.className = 'btn_black btn_tiny steamdb_link';
	link.target = '_blank';

	const text = document.createElement( 'span' );
	text.className = 'steamdb_link_id';

	/** @type {HTMLInputElement} */
	const subid = document.querySelector( 'input[name="subid"]' );

	if( subid )
	{
		link.href = GetHomepage() + 'sub/' + subid.value + '/';
		text.textContent = subid.value.toString();
	}
	else
	{
		const appid = GetCurrentAppID();

		link.href = GetHomepage() + 'app/' + appid + '/';
		text.textContent = appid.toString();
	}

	const span = document.createElement( 'span' );
	span.dataset.tooltipText = _t( 'view_on_steamdb' );

	const hash = document.createElement( 'span' );
	hash.style.fontWeight = 'bold';
	hash.textContent = '# ';
	span.append( hash );

	span.append( text );
	link.append( span );

	let platforms = document.querySelector( '.game_area_purchase_platform' );

	if( !platforms )
	{
		platforms = document.createElement( 'div' );
		platforms.className = 'game_area_purchase_platform';

		const widget = document.getElementById( 'widget' );

		if( !widget )
		{
			return;
		}

		widget.append( platforms );
	}

	platforms.append( link );
} );


} },
    { matches: ["https://store.steampowered.com/app/*/agecheck","https://store.steampowered.com/agecheck/*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: [],
      js: function entry11() {
"use strict";
/* ===== scripts/store/app_error.js ===== */
/* exported AddLinksInErrorBox */

'use strict';

/**
 * @param {Element} container
 */
function AddLinksInErrorBox( container )
{
	const pageTypeMatch = location.pathname.match( /^\/(?:[a-z]+\/)?(?<type>app|bundle|sub)\// );

	if( !pageTypeMatch )
	{
		return;
	}

	const pageType = pageTypeMatch.groups.type;

	const linkContainer = document.createElement( 'div' );
	linkContainer.className = 'steamdb_error_link';

	// SteamDB
	let link = document.createElement( 'a' );
	link.className = 'btnv6_blue_hoverfade btn_medium';
	link.href = `${GetHomepage()}${pageType}/${GetCurrentAppID()}/`;

	let text = document.createElement( 'span' );
	text.append( document.createTextNode( _t( 'view_on_steamdb' ) ) );
	link.append( text );

	linkContainer.append( link );

	// PCGW
	if( pageType === 'app' )
	{
		linkContainer.append( document.createTextNode( ' ' ) );

		link = document.createElement( 'a' );
		link.className = 'btnv6_blue_hoverfade btn_medium';
		link.href = 'https://pcgamingwiki.com/api/appid.php?appid=' + GetCurrentAppID() + '&utm_source=SteamDB';

		text = document.createElement( 'span' );
		text.append( document.createTextNode( _t( 'view_on_pcgamingwiki' ) ) );
		link.append( text );

		linkContainer.append( link );
	}

	container.append( linkContainer );
}


/* ===== scripts/store/agecheck.js ===== */
/* global AddLinksInErrorBox */

'use strict';

if( GetCurrentAppID() > 0 )
{
	const selectorsToTry = [
		'#error_box',
		'#app_agegate',
		'#agegate_box',
		'.agegate_age_validation',
	];

	for( const selector of selectorsToTry )
	{
		const container = document.querySelector( selector );

		if( container )
		{
			AddLinksInErrorBox( container );
			break;
		}
	}
}

GetOption( { 'enhancement-skip-agecheck': false }, ( items ) =>
{
	if( items[ 'enhancement-skip-agecheck' ] )
	{
		const dateFuture = new Date();
		dateFuture.setFullYear( dateFuture.getFullYear() + 1 );
		const date = dateFuture.toUTCString();

		document.cookie = 'wants_mature_content=1; expires=' + date + '; path=/app/; Secure; SameSite=Lax;';
		document.cookie = 'wants_mature_content=1; expires=' + date + '; path=/bundle/; Secure; SameSite=Lax;';
		document.cookie = 'lastagecheckage=1-January-1970; expires=' + date + '; path=/; Secure; SameSite=Lax;';
		document.cookie = 'birthtime=1; expires=' + date + '; path=/; Secure; SameSite=Lax;';

		// Make sure we know how to bypass this agegate before redirecting
		// App 526520 causes inifite redirects due to an error message on agecheck url
		if( document.querySelector( '#agecheck_form, #app_agegate' ) )
		{
			document.location.href = document.location.href.replace( /\/agecheck/, '' );
		}
	}
	else
	{
		const container = document.getElementById( 'app_agegate' );

		if( !container )
		{
			return;
		}

		const optionsLink = document.createElement( 'a' );
		optionsLink.target = '_blank';
		optionsLink.textContent = _t( 'agecheck_option_hint' );
		optionsLink.href = GetLocalResource( 'options/options.html' ) + '#skip_agecheck';

		const linkContainer = document.createElement( 'div' );
		linkContainer.className = 'steamdb_error_link steamdb_agecheck_hint';
		linkContainer.append( optionsLink );

		container.append( linkContainer );
	}
} );


} },
    { matches: ["https://store.steampowered.com/explore*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: [],
      js: function entry12() {
"use strict";
/* ===== scripts/um.js ===== */
/* exported UmCall, PbEncode, PbDecode */

'use strict';

/**
 * Minimal protobuf support for Steam's `/um/` endpoints.
 * Field numbers come from SteamDatabase/Protobufs `webui/service_*.proto`.
 */

/**
 * @param {number[]} out
 * @param {bigint} value
 */
function PbWriteVarint( out, value )
{
	while( value > 0x7Fn )
	{
		out.push( Number( value & 0x7Fn ) | 0x80 );
		value >>= 7n;
	}

	out.push( Number( value ) );
}

/**
 * @param {[number, 'varint'|'fixed64'|'string', number|bigint|string|boolean][]} fields [field number, type, value]
 * @returns {Uint8Array}
 */
function PbEncode( fields )
{
	/** @type {number[]} */
	const out = [];

	for( const [ field, type, value ] of fields )
	{
		if( type === 'varint' )
		{
			PbWriteVarint( out, BigInt( field << 3 ) );
			PbWriteVarint( out, BigInt( value ) );
		}
		else if( type === 'fixed64' )
		{
			PbWriteVarint( out, BigInt( ( field << 3 ) | 1 ) );

			let v = BigInt( value );

			for( let i = 0; i < 8; i++ )
			{
				out.push( Number( v & 0xFFn ) );
				v >>= 8n;
			}
		}
		else
		{
			const bytes = new TextEncoder().encode( String( value ) );
			PbWriteVarint( out, BigInt( ( field << 3 ) | 2 ) );
			PbWriteVarint( out, BigInt( bytes.length ) );
			out.push( ...bytes );
		}
	}

	return new Uint8Array( out );
}

/**
 * Decodes one message level. Varints become numbers, fixed64 become decimal strings
 * (steamids exceed 2^53), length-delimited fields stay as bytes for the caller to decode.
 * @param {Uint8Array} bytes
 * @returns {Map<number, (number|string|Uint8Array)[]>}
 */
function PbDecode( bytes )
{
	/** @type {Map<number, (number|string|Uint8Array)[]>} */
	const fields = new Map();
	const view = new DataView( bytes.buffer, bytes.byteOffset, bytes.byteLength );
	let pos = 0;

	const readVarint = () =>
	{
		let result = 0n;
		let shift = 0n;

		while( true )
		{
			if( pos >= bytes.length )
			{
				throw new Error( 'Truncated protobuf' );
			}

			const b = bytes[ pos++ ];
			result |= BigInt( b & 0x7F ) << shift;

			if( ( b & 0x80 ) === 0 )
			{
				return result;
			}

			shift += 7n;
		}
	};

	while( pos < bytes.length )
	{
		const tag = Number( readVarint() );
		const field = tag >>> 3;
		const wire = tag & 7;
		/** @type {number|string|Uint8Array} */
		let value;

		if( wire === 0 )
		{
			value = Number( readVarint() );
		}
		else if( wire === 1 )
		{
			value = view.getBigUint64( pos, true ).toString();
			pos += 8;
		}
		else if( wire === 2 )
		{
			const length = Number( readVarint() );

			if( pos + length > bytes.length )
			{
				throw new Error( 'Truncated protobuf' );
			}

			value = bytes.subarray( pos, pos + length );
			pos += length;
		}
		else if( wire === 5 )
		{
			value = view.getUint32( pos, true );
			pos += 4;
		}
		else
		{
			throw new Error( `Unsupported protobuf wire type ${wire}` );
		}

		const list = fields.get( field );

		if( list )
		{
			list.push( value );
		}
		else
		{
			fields.set( field, [ value ] );
		}
	}

	return fields;
}

/**
 * Must run in a content script on the same Steam host, a foreign Origin gets a 401.
 * @param {string} service
 * @param {string} method
 * @param {Uint8Array} request
 * @param {boolean} isPost false for bConstMethod methods (GET), true for the rest
 * @returns {Promise<Uint8Array>}
 */
async function UmCall( service, method, request, isPost )
{
	let url = `${location.origin}/um/${service}/${method}`;
	/** @type {RequestInit} */
	const init = { credentials: 'include' };

	if( isPost )
	{
		init.method = 'POST';
		init.headers = { 'Content-Type': 'application/octet-stream' };
		init.body = /** @type {BodyInit} */ ( request );
	}
	else
	{
		url += `?input_protobuf_encoded=${encodeURIComponent( btoa( String.fromCharCode( ...request ) ) )}`;
	}

	const response = await fetch( url, init );

	if( !response.ok )
	{
		throw new Error( `HTTP ${response.status}` );
	}

	const eresult = response.headers.get( 'X-eresult' );

	if( eresult !== '1' )
	{
		throw new Error( `EResult ${eresult}` );
	}

	// Firefox hands content scripts a wrapped buffer: DataView and subarray on it throw "Permission denied
	// to access property constructor". Copy it into a local array so the decoder never touches the wrapper.
	const buffer = await response.arrayBuffer();
	const wrapped = new Uint8Array( buffer, 0, buffer.byteLength );
	const bytes = new Uint8Array( wrapped.length );

	for( let i = 0; i < wrapped.length; i++ )
	{
		bytes[ i ] = wrapped[ i ];
	}

	return bytes;
}


/* ===== scripts/store/explore.js ===== */
'use strict';

// Fix Valve's bug where empty queue banner has wrong height and it hides text
/** @type {HTMLElement} */
const emptyQueue = document.querySelector( '.discover_queue_empty' );

if( emptyQueue )
{
	emptyQueue.style.height = 'auto';
}

const applicationConfigElement = document.getElementById( 'application_config' );

if( !applicationConfigElement )
{
	throw new Error( 'Failed to find application_config' );
}

const applicationConfig = JSON.parse( applicationConfigElement.dataset.config );

if( !applicationConfig )
{
	throw new Error( 'Failed to get application_config' );
}

/** @type {HTMLElement} */
let exploreButton;
/** @type {HTMLElement} */
let exploreStatus;

CreateExploreContainer();

function CreateExploreContainer()
{
	const buttonContainer = document.createElement( 'div' );
	buttonContainer.className = 'steamdb_cheat_queue discovery_queue_customize_ctn';

	exploreButton = document.createElement( 'div' );
	exploreButton.className = 'btnv6_blue_hoverfade btn_medium';
	const span = document.createElement( 'span' );
	span.textContent = _t( 'explore_auto_discover' );
	exploreButton.append( span );
	buttonContainer.append( exploreButton );

	exploreStatus = document.createElement( 'div' );
	exploreStatus.className = 'steamdb_cheat_queue_text';
	exploreStatus.textContent = _t( 'explore_auto_discover_description' );
	buttonContainer.append( exploreStatus );

	const image = document.createElement( 'img' );
	image.src = GetLocalResource( 'icons/white.svg' );
	image.width = 32;
	image.height = 32;
	buttonContainer.append( image );

	const container = document.querySelector( '.discovery_queue_customize_ctn' );
	container.parentNode.insertBefore( buttonContainer, container );

	exploreButton.addEventListener( 'click', ( ) =>
	{
		if( exploreButton.classList.contains( 'btn_disabled' ) )
		{
			return;
		}

		StartViewTransition( () =>
		{
			exploreStatus.textContent = _t( 'explore_generating' );
			exploreButton.classList.add( 'btn_disabled' );
			GenerateQueue();
		} );
	}, false );
}

function GenerateQueue( generateFails = 0 )
{
	const valveQueueEl = document.getElementById( 'discovery_queue_ctn' );

	if( valveQueueEl )
	{
		valveQueueEl.style.display = 'none';
	}

	if( emptyQueue )
	{
		emptyQueue.style.display = 'block';
	}

	UmCall( 'Store', 'GetDiscoveryQueue', PbEncode( [
		[ 1, 'varint', 0 ], // queue_type: k_EStoreDiscoveryQueueTypeNew
		[ 2, 'string', applicationConfig.COUNTRY || 'US' ],
		[ 3, 'varint', 1 ], // rebuild_queue
		[ 8, 'varint', 1 ], // ignore_user_preferences
	] ), false )
		.then( ( data ) =>
		{
			const appids = /** @type {number[]} */ ( PbDecode( data ).get( 1 ) ?? [] );

			if( appids.length === 0 )
			{
				throw new Error( 'Unexpected response' );
			}

			let done = 0;
			let fails = 0;

			const requestDone = () =>
			{
				fails--;

				if( ++done === appids.length )
				{
					exploreButton.classList.remove( 'btn_disabled' );
					exploreStatus.textContent = _t( 'explore_finished' );
				}
				else
				{
					exploreStatus.textContent = _t( 'explore_exploring', [ String( done ), String( appids.length ) ] );

					requestNextInQueue( done );
				}
			};

			/**
			 * @param {any} error
			 */
			const requestFail = ( error ) =>
			{
				WriteLog( 'Failed to clear queue item', error );

				if( ++fails >= 10 )
				{
					exploreButton.classList.remove( 'btn_disabled' );
					exploreStatus.textContent = _t( 'explore_failed_to_clear_too_many' );
					return;
				}

				setTimeout( () =>
				{
					requestNextInQueue( done );
				}, RandomInt( 5000, 10000 ) );
			};

			/**
			 * @param {number} index
			 */
			const requestNextInQueue = ( index ) =>
			{
				UmCall( 'Store', 'SkipDiscoveryQueueItem', PbEncode( [
					[ 1, 'varint', 0 ], // queue_type
					[ 2, 'varint', appids[ index ] ],
				] ), true )
					.then( requestDone )
					.catch( requestFail );
			};

			requestNextInQueue( 0 );
		} )
		.catch( ( error ) =>
		{
			WriteLog( 'Failed to get discovery queue', error );

			if( ++generateFails >= 20 )
			{
				exploreButton.classList.remove( 'btn_disabled' );
				exploreStatus.textContent = _t( 'explore_failed_to_clear_too_many' );
				return;
			}

			exploreStatus.textContent = `${_t( 'explore_generating' )} (#${generateFails})`;

			setTimeout( () =>
			{
				GenerateQueue( generateFails );
			}, RandomInt( 5000, 10000 * generateFails ) );
		} );
}

/**
 * @param {number} min
 * @param {number} max
 */
function RandomInt( min, max )
{
	return Math.floor( Math.random() * ( max - min + 1 ) + min );
}

/**
 * @param {ViewTransitionUpdateCallback} callback
 */
function StartViewTransition( callback )
{
	if( document.startViewTransition )
	{
		document.startViewTransition( () =>
		{
			try
			{
				callback();
			}
			catch( e )
			{
				console.error( e );
			}
		} );
	}
	else
	{
		callback();
	}
}


} },
    { matches: ["https://store.steampowered.com/*"], exclude_matches: ["https://store.steampowered.com/actions/*","https://store.steampowered.com/api/*","https://store.steampowered.com/dynamicstore/*","https://store.steampowered.com/login/*","https://store.steampowered.com/public/*","https://store.steampowered.com/widget/*"], run_at: "document_end", all_frames: false, css: [],
      js: function entry13() {
"use strict";
/* ===== scripts/um.js ===== */
/* exported UmCall, PbEncode, PbDecode */

'use strict';

/**
 * Minimal protobuf support for Steam's `/um/` endpoints.
 * Field numbers come from SteamDatabase/Protobufs `webui/service_*.proto`.
 */

/**
 * @param {number[]} out
 * @param {bigint} value
 */
function PbWriteVarint( out, value )
{
	while( value > 0x7Fn )
	{
		out.push( Number( value & 0x7Fn ) | 0x80 );
		value >>= 7n;
	}

	out.push( Number( value ) );
}

/**
 * @param {[number, 'varint'|'fixed64'|'string', number|bigint|string|boolean][]} fields [field number, type, value]
 * @returns {Uint8Array}
 */
function PbEncode( fields )
{
	/** @type {number[]} */
	const out = [];

	for( const [ field, type, value ] of fields )
	{
		if( type === 'varint' )
		{
			PbWriteVarint( out, BigInt( field << 3 ) );
			PbWriteVarint( out, BigInt( value ) );
		}
		else if( type === 'fixed64' )
		{
			PbWriteVarint( out, BigInt( ( field << 3 ) | 1 ) );

			let v = BigInt( value );

			for( let i = 0; i < 8; i++ )
			{
				out.push( Number( v & 0xFFn ) );
				v >>= 8n;
			}
		}
		else
		{
			const bytes = new TextEncoder().encode( String( value ) );
			PbWriteVarint( out, BigInt( ( field << 3 ) | 2 ) );
			PbWriteVarint( out, BigInt( bytes.length ) );
			out.push( ...bytes );
		}
	}

	return new Uint8Array( out );
}

/**
 * Decodes one message level. Varints become numbers, fixed64 become decimal strings
 * (steamids exceed 2^53), length-delimited fields stay as bytes for the caller to decode.
 * @param {Uint8Array} bytes
 * @returns {Map<number, (number|string|Uint8Array)[]>}
 */
function PbDecode( bytes )
{
	/** @type {Map<number, (number|string|Uint8Array)[]>} */
	const fields = new Map();
	const view = new DataView( bytes.buffer, bytes.byteOffset, bytes.byteLength );
	let pos = 0;

	const readVarint = () =>
	{
		let result = 0n;
		let shift = 0n;

		while( true )
		{
			if( pos >= bytes.length )
			{
				throw new Error( 'Truncated protobuf' );
			}

			const b = bytes[ pos++ ];
			result |= BigInt( b & 0x7F ) << shift;

			if( ( b & 0x80 ) === 0 )
			{
				return result;
			}

			shift += 7n;
		}
	};

	while( pos < bytes.length )
	{
		const tag = Number( readVarint() );
		const field = tag >>> 3;
		const wire = tag & 7;
		/** @type {number|string|Uint8Array} */
		let value;

		if( wire === 0 )
		{
			value = Number( readVarint() );
		}
		else if( wire === 1 )
		{
			value = view.getBigUint64( pos, true ).toString();
			pos += 8;
		}
		else if( wire === 2 )
		{
			const length = Number( readVarint() );

			if( pos + length > bytes.length )
			{
				throw new Error( 'Truncated protobuf' );
			}

			value = bytes.subarray( pos, pos + length );
			pos += length;
		}
		else if( wire === 5 )
		{
			value = view.getUint32( pos, true );
			pos += 4;
		}
		else
		{
			throw new Error( `Unsupported protobuf wire type ${wire}` );
		}

		const list = fields.get( field );

		if( list )
		{
			list.push( value );
		}
		else
		{
			fields.set( field, [ value ] );
		}
	}

	return fields;
}

/**
 * Must run in a content script on the same Steam host, a foreign Origin gets a 401.
 * @param {string} service
 * @param {string} method
 * @param {Uint8Array} request
 * @param {boolean} isPost false for bConstMethod methods (GET), true for the rest
 * @returns {Promise<Uint8Array>}
 */
async function UmCall( service, method, request, isPost )
{
	let url = `${location.origin}/um/${service}/${method}`;
	/** @type {RequestInit} */
	const init = { credentials: 'include' };

	if( isPost )
	{
		init.method = 'POST';
		init.headers = { 'Content-Type': 'application/octet-stream' };
		init.body = /** @type {BodyInit} */ ( request );
	}
	else
	{
		url += `?input_protobuf_encoded=${encodeURIComponent( btoa( String.fromCharCode( ...request ) ) )}`;
	}

	const response = await fetch( url, init );

	if( !response.ok )
	{
		throw new Error( `HTTP ${response.status}` );
	}

	const eresult = response.headers.get( 'X-eresult' );

	if( eresult !== '1' )
	{
		throw new Error( `EResult ${eresult}` );
	}

	// Firefox hands content scripts a wrapped buffer: DataView and subarray on it throw "Permission denied
	// to access property constructor". Copy it into a local array so the decoder never touches the wrapper.
	const buffer = await response.arrayBuffer();
	const wrapped = new Uint8Array( buffer, 0, buffer.byteLength );
	const bytes = new Uint8Array( wrapped.length );

	for( let i = 0; i < wrapped.length; i++ )
	{
		bytes[ i ] = wrapped[ i ];
	}

	return bytes;
}


/* ===== scripts/store/family.js ===== */
'use strict';

// The background worker can't call /um/ (foreign Origin gets a 401), so the store page fetches
// the family library and hands it to the background worker, which serves it to steamdb.info.
GetOption( { 'steamdb-highlight': true, 'steamdb-highlight-family': true }, ( items ) =>
{
	if( !items[ 'steamdb-highlight' ] || !items[ 'steamdb-highlight-family' ] )
	{
		return;
	}

	SendMessageToBackgroundScript( { contentScriptQuery: 'FamilyDataIsStale' }, ( state ) =>
	{
		if( !state || !state.data )
		{
			return;
		}

		UmCall( 'FamilyGroups', 'GetSharedLibraryApps', PbEncode( [
			[ 1, 'fixed64', 0 ], // family_groupid is ignored
			[ 2, 'varint', 1 ], // include_own: returns owned apps and apps from the family
			[ 3, 'varint', 1 ], // include_excluded
			[ 7, 'varint', 1 ], // include_non_games
		] ), false )
			.then( ( bytes ) =>
			{
				const response = PbDecode( bytes );
				const ownerSteamId = /** @type {string} */ ( response.get( 2 )?.[ 0 ] );
				const apps = /** @type {Uint8Array[]} */ ( response.get( 1 ) ?? [] );

				if( !ownerSteamId )
				{
					throw new Error( 'Is Steam okay?' );
				}

				/** @type {number[]} */
				const shared = [];
				/** @type {number[]} */
				const owned = [];

				for( const appBytes of apps )
				{
					const app = PbDecode( appBytes );
					const appid = /** @type {number} */ ( app.get( 1 )?.[ 0 ] );
					const owners = app.get( 2 ) ?? [];

					if( owners.includes( ownerSteamId ) )
					{
						owned.push( appid );
					}
					else if( !app.get( 10 )?.[ 0 ] ) // exclude_reason === 0
					{
						shared.push( appid );
					}
				}

				SendMessageToBackgroundScript( {
					contentScriptQuery: 'SetSteamUserFamilyData',
					data: { rgFamilySharedApps: shared, rgOwnedApps: owned },
				}, () =>
				{
					// nothing to do
				} );
			} )
			.catch( ( error ) =>
			{
				WriteLog( 'Failed to load family library', error );
			} );
	} );
} );


} },
    { matches: ["https://store.steampowered.com/app/*","https://steamcommunity.com/app/*","https://steamcommunity.com/sharedfiles/filedetails*","https://steamcommunity.com/workshop/filedetails*","https://steamcommunity.com/workshop/browse*","https://steamcommunity.com/workshop/discussions*"], exclude_matches: [], run_at: "document_start", all_frames: false, css: [],
      js: function entry14() {
"use strict";
/* ===== scripts/appicon.js ===== */
'use strict';

setTimeout( () =>
{
	GetOption( {
		'enhancement-appicon': true,
	}, ( items ) =>
	{
		if( items[ 'enhancement-appicon' ] )
		{
			let styleAdded = false;
			const style = document.createElement( 'style' );
			style.id = 'steamdb_appicon';
			style.type = 'text/css';
			style.rel = 'stylesheet';
			style.textContent = CSS_FILES[ 'styles/appicon.css' ];

			if( document.head )
			{
				styleAdded = true;
				document.head.appendChild( style );
			}

			window.addEventListener( 'DOMContentLoaded', () =>
			{
				if( !styleAdded )
				{
					document.head.appendChild( style );
				}

				/** @type {HTMLImageElement} */
				const icon = document.querySelector( '.apphub_AppIcon > img' );

				if( !icon )
				{
					return;
				}

				const src = icon.getAttribute( 'src' );

				if( !src.includes( '%CDN_HOST_MEDIA_SSL%' ) )
				{
					return;
				}

				const applicationConfigElement = document.getElementById( 'application_config' );

				if( !applicationConfigElement )
				{
					return;
				}

				const applicationConfig = JSON.parse( applicationConfigElement.dataset.config );

				icon.src = src.replace( 'https://%CDN_HOST_MEDIA_SSL%/', applicationConfig.MEDIA_CDN_URL );
			} );
		}
	} );
}, 0 );


} },
    { matches: ["https://steamcommunity.com/*"], exclude_matches: ["https://steamcommunity.com/actions/*","https://steamcommunity.com/chat/*","https://steamcommunity.com/login/*","https://steamcommunity.com/miniprofile/*","https://steamcommunity.com/public/*","https://steamcommunity.com/openid/*"], run_at: "document_end", all_frames: false, css: ["styles/global.css"],
      js: function entry15() {
"use strict";
/* ===== scripts/global.js ===== */
'use strict';

// There's no easier way to check if we're on error page :(
if( document.title === 'Sorry!' ||
	document.title === 'Error' ||
	document.title === '502 Bad Gateway' ||
	document.title === 'We Broke It' )
{
	const link = document.createElement( 'a' );
	link.href = 'https://steamstat.us';
	link.appendChild( document.createTextNode( _t( 'steamstatus' ) ) );

	const container = document.createElement( 'div' );
	container.className = 'steamdb_downtime';
	container.appendChild( document.createTextNode( _t( 'steamstatus_downtime' ) ) );
	container.appendChild( link );

	document.body.insertBefore( container, document.body.firstChild );

	document.body.style.margin = '0';
}
else
{
	GetOption( {
		'enhancement-hide-install-button': true,
		'enhancement-open-desktop-app-button': false,
		'enhancement-no-linkfilter': false
	}, ( items ) =>
	{
		if( items[ 'enhancement-hide-install-button' ] )
		{
			/** @type {HTMLElement} */
			const button = document.querySelector( '.header_installsteam_btn' );

			if( button )
			{
				button.setAttribute( 'hidden', 'true' );
				button.style.display = 'none';
			}
		}

		if( items[ 'enhancement-open-desktop-app-button' ] )
		{
			const installSteamBtn = document.querySelector( '.header_installsteam_btn' );

			if( installSteamBtn )
			{
				const button = document.createElement( 'a' );
				button.className = 'steamdb_open_desktop_app';
				button.href = 'steam://openurl/' + window.location;
				button.textContent = _t( 'open_desktop_app' );
				installSteamBtn.insertAdjacentElement( 'afterend', button );
			}
		}

		if( items[ 'enhancement-no-linkfilter' ] )
		{
			/** @type {NodeListOf<HTMLAnchorElement>} */
			const links = document.querySelectorAll( 'a[href^="https://steamcommunity.com/linkfilter/"]' );

			for( const link of links )
			{
				if( !link.search )
				{
					continue;
				}

				const params = new URLSearchParams( link.search );

				if( params.has( 'u' ) )
				{
					link.href = params.get( 'u' );
				}
				else if( params.has( 'url' ) )
				{
					link.href = params.get( 'url' );
				}
			}
		}
	} );

	const popup = document.querySelector( '#account_dropdown .popup_body' );

	if( popup )
	{
		const optionsLink = document.createElement( 'a' );
		optionsLink.target = '_blank';
		optionsLink.className = 'popup_menu_item steamdb_options_link';
		optionsLink.textContent = ' ' + _t( 'steamdb_options' );
		optionsLink.href = GetLocalResource( 'options/options.html' );

		const image = document.createElement( 'img' );
		image.className = 'ico16';
		image.src = GetLocalResource( 'icons/white.svg' );
		optionsLink.prepend( image );

		popup.appendChild( optionsLink );
	}
}


} },
    { matches: ["https://steamcommunity.com/id/*","https://steamcommunity.com/profiles/*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: ["styles/community.css"],
      js: function entry16() {
"use strict";
/* ===== scripts/community/profile.js ===== */
'use strict';

GetOption( {
	'profile-calculator': true,
}, ( items ) =>
{
	if( !items[ 'profile-calculator' ] )
	{
		return;
	}

	// Can't access g_rgProfileData inside sandbox :(

	let steamID = '';
	let isCommunityID = false;

	// If we can, use abuseID
	/** @type {HTMLInputElement} */
	const abuseIDInput = document.querySelector( '#abuseForm > input[name=abuseID]' );

	if( abuseIDInput )
	{
		steamID = abuseIDInput.value;

		isCommunityID = true;
	}
	else
	{
		// Fallback to url if we can't
		const pathMatch = location.pathname.match( /^\/(?:id|profiles)\/([^\s/]+)\/?/ );

		if( !pathMatch )
		{
			return;
		}

		steamID = pathMatch[ 1 ];
		isCommunityID = /^\/profiles/.test( location.pathname );
	}

	let container = document.querySelector( '#profile_action_dropdown .popup_body' );
	let url = GetHomepage() + 'calculator/';

	if( isCommunityID )
	{
		url += `${steamID}/`;
	}
	else
	{
		url += `?player=${steamID}`;
	}

	if( container )
	{
		const image = document.createElement( 'img' );
		image.className = 'steamdb_popup_icon';
		image.src = GetLocalResource( 'icons/white.svg' );

		const element = document.createElement( 'a' );
		element.href = url;
		element.className = 'popup_menu_item';
		element.appendChild( image );
		element.appendChild( document.createTextNode( '\u00a0 ' + _t( 'steamdb_calculator' ) ) );

		container.insertBefore( element, null );
	}
	else
	{
		container = document.querySelector( '.profile_header_actions' );

		if( container )
		{
			const image = document.createElement( 'img' );
			image.src = GetLocalResource( 'icons/white.svg' );
			image.className = 'steamdb_self_profile';

			const text = document.createElement( 'span' );
			text.dataset.tooltipText = _t( 'steamdb_calculator' );
			text.appendChild( image );

			const element = document.createElement( 'a' );
			element.className = 'btn_profile_action btn_medium';
			element.href = url;
			element.appendChild( text );

			container.appendChild( element );
		}
	}
} );


} },
    { matches: ["https://steamcommunity.com/id/*/inventory*","https://steamcommunity.com/profiles/*/inventory*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: ["styles/inventory.css"],
      js: function entry17() {
"use strict";
/* ===== scripts/community/profile_inventory.js ===== */
'use strict';

if( document.getElementById( 'inventory_link_753' ) )
{
	GetOption( {
		'link-inventory': true,
		'enhancement-inventory-sidebar': true,
		'enhancement-inventory-quick-sell': true,
		'enhancement-inventory-quick-sell-auto': false,
		'enhancement-inventory-no-sell-reload': true,
		'enhancement-inventory-badge-info': true,
	}, ( items ) =>
	{
		if( items[ 'enhancement-inventory-sidebar' ] )
		{
			const style = document.createElement( 'style' );
			style.id = 'steamdb_inventory_sidebar';
			style.type = 'text/css';
			style.rel = 'stylesheet';
			style.textContent = CSS_FILES[ 'styles/inventory-sidebar.css' ];

			document.head.appendChild( style );
		}

		const element = document.createElement( 'script' );
		element.id = 'steamdb_inventory_hook';
		element.type = 'text/javascript';
		element.textContent = INJECTED[ 'scripts/community/inventory.js' ];
		element.dataset.homepage = GetHomepage();
		element.dataset.language = GetLanguage();
		element.dataset.logo = GetLocalResource( 'icons/white.svg' );
		element.dataset.optionsUrl = GetLocalResource( 'options/options.html' ) + '#inventory';
		element.dataset.options = JSON.stringify( items );
		element.dataset.i18n = JSON.stringify( {
			steamdb_options: _t( 'steamdb_options' ),
			view_on_steamdb: _t( 'view_on_steamdb' ),
			in_library: _t( 'in_library' ),
			inventory_quick_sell_tip: _t( 'inventory_quick_sell_tip' ),
			inventory_list_at: _t( 'inventory_list_at' ),
			inventory_sell_at: _t( 'inventory_sell_at' ),
			inventory_list_at_title: _t( 'inventory_list_at_title' ),
			inventory_sell_at_title: _t( 'inventory_sell_at_title' ),
			inventory_sell_multiple: _t( 'inventory_sell_multiple' ),
			inventory_orders_for_sale: _t( 'inventory_orders_for_sale' ),
			inventory_orders_to_buy: _t( 'inventory_orders_to_buy' ),
			inventory_orders_or_more: _t( 'inventory_orders_or_more' ),
			inventory_badge_level: _t( 'inventory_badge_level' ),
			inventory_badge_foil_level: _t( 'inventory_badge_foil_level' ),
			inventory_badge_none: _t( 'inventory_badge_none' ),
		} );

		document.head.appendChild( element );
	} );
}


} },
    { matches: ["https://steamcommunity.com/id/*/stats*","https://steamcommunity.com/profiles/*/stats*","https://steamcommunity.com/id/*/achievements/*","https://steamcommunity.com/profiles/*/achievements/*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: ["styles/achievements.css"],
      js: function entry18() {
"use strict";
/* ===== scripts/community/achievements.js ===== */
/* exported DoAchievements */
'use strict';

/**
 * @typedef {object} ApiGameAchievement
 * @property {string} internal_name - The internal identifier for the achievement
 * @property {string} localized_name - The display name of the achievement
 * @property {string} localized_desc - The description of the achievement
 * @property {string} icon - The filename for the achievement icon
 * @property {string} icon_gray - The filename for the grayed-out achievement icon
 * @property {boolean} hidden - Whether the achievement is hidden from players until unlocked
 * @property {string} player_percent_unlocked - The percentage of players who have unlocked this achievement
 * @property {number?} global_unlock - The parsed float value of player_percent_unlocked
 */

/**
 * @typedef {object} PlayerAchievement
 * @property {string|null} unlock
 * @property {string|null} unlockCompare
 * @property {string|null} progressText
 * @property {string|null} progressTextCompare
 * @property {string|null} progressWidth
 * @property {number} [unlockTimestamp]
 */

/**
 * @typedef {object} AchievementData
 * @property {number} id
 * @property {number} domId
 * @property {number} update
 * @property {ApiGameAchievement} achievement
 * @property {PlayerAchievement} player
 */

/**
 * @typedef {object} AchievementGroup
 * @property {string} [name]
 * @property {string} [dlcAppName]
 * @property {number} [dlcAppId]
 * @property {number} [logoAppId]
 * @property {string[]} achievementApiNames
 * @property {number} [earned]
 * @property {number} [earnedCompare]
 * @property {AchievementData[]} [achievementData]
 * @property {HTMLElement|null} [earnedDetailsElement]
 */

/**
 * @param {boolean} isPersonal
 */
function DoAchievements( isPersonal )
{
	GetOption( {
		'improve-achievements': true,
		'spoiler-achievements': true,
		'achievements-group-updates': true,
		'achievements-global-unlock': true,
	}, ( items ) =>
	{
		InitAchievements( items, isPersonal ).catch( ( e ) => console.error( '[SteamDB]', e ) );
	} );
}

/**
 * @param {{ [key: string]: any }} items
 * @param {boolean} isPersonal
 */
async function InitAchievements( items, isPersonal )
{
	if( !items[ 'improve-achievements' ] )
	{
		return;
	}

	const spoilerAchievements = !!items[ 'spoiler-achievements' ];
	const showGlobalUnlock = !!items[ 'achievements-global-unlock' ];
	const appidMatch = location.pathname.match( /\/achievements\/(?<id>[0-9]+)/ );

	if( !appidMatch )
	{
		WriteLog( 'Failed to find appid' );
		return;
	}

	const appid = Number.parseInt( appidMatch.groups.id, 10 );

	// Steam's page is a React app with a virtualized list, so wait for it to boot before we touch the DOM
	let nativeList = await WaitForNativeList();

	if( !nativeList )
	{
		WriteLog( 'Failed to find native achievements list' );
		return;
	}

	const pageData = await LoadPageData( appid );

	if( !pageData )
	{
		WriteLog( 'Failed to load page data' );
		return;
	}

	const statsLinks = CreateStatsLinks( appid, isPersonal );

	// Steam groups achievements into sets by itself, and its own filters keep working then, so only add our links
	if( pageData.hasNativeSets )
	{
		WriteLog( 'Steam already groups this game into sets' );

		const links = document.createElement( 'div' );
		links.className = 'steamdb_stats_extra_tabs steamdb_stats_extra_tabs_native';
		links.append( ...statsLinks );
		nativeList.insertAdjacentElement( 'beforebegin', links );

		// React may re-render and drop our links, put them back
		new MutationObserver( () =>
		{
			if( !links.isConnected )
			{
				FindNativeList()?.insertAdjacentElement( 'beforebegin', links );
			}
		} ).observe( document.body, { childList: true, subtree: true } );

		return;
	}

	const extraTabs = document.createElement( 'div' );
	extraTabs.className = 'steamdb_stats_extra_tabs';

	/** @type {HTMLButtonElement|null} */
	let sortButton = null;

	if( isPersonal )
	{
		sortButton = document.createElement( 'button' );

		sortButton.type = 'button';
		sortButton.className = 'btn_grey_black btn_small_thin steamdb_achievements_sort_button';

		const sortButtonText = document.createElement( 'span' );
		sortButtonText.textContent = _t( 'achievements_sort_by_time' );
		sortButton.append( sortButtonText );
		extraTabs.append( sortButton );
	}

	extraTabs.append( ...statsLinks );

	if( !isPersonal )
	{
		extraTabs.append( CreateHideEarnedButton() );
	}

	extraTabs.append( CreateFoldButton( true ) );

	// shortcut: compare view is not supported on the new page, the code paths that use these are dead
	const isCompareView = false;

	/** @type {string|null} */
	const leftAvatarUrl = null;

	/** @type {string|null} */
	const rightAvatarUrl = null;

	const applicationConfig = pageData.config;
	if( !applicationConfig.LANGUAGE )
	{
		WriteLog( 'Failed to find language' );
		return;
	}

	const params = new URLSearchParams();
	params.set( 'origin', location.origin );
	params.set( 'format', 'json' );

	params.set( 'appid', appid.toString() );

	if( applicationConfig.LANGUAGE === 'sc_schinese' )
	{
		params.set( 'language', 'schinese' );
	}
	else
	{
		params.set( 'language', applicationConfig.LANGUAGE );
	}

	// Request header field x-requested-with is not allowed
	// by Access-Control-Allow-Headers in preflight response.
	params.set( 'x_requested_with', 'SteamDB' );

	const gameAchievementsFetch = fetch( `${applicationConfig.WEBAPI_BASE_URL}IPlayerService/GetGameAchievements/v1/?${params.toString()}` )
		.then( ( response ) => response.json() );

	if( items[ 'achievements-group-updates' ] )
	{
		SendMessageToBackgroundScript( {
			contentScriptQuery: 'GetAchievementsGroups',
			appid,
		}, ( response ) =>
		{
			if( !response || !response.success || !Array.isArray( response.data ) )
			{
				gameAchievementsFetch.then( ( gameAchievements ) =>
				{
					ProcessGameAchievements( gameAchievements, [] );
				} );

				if( response?.error )
				{
					WriteLog( `GetAchievementsGroups failed to load: ${response.error}` );
				}
				else
				{
					WriteLog( 'GetAchievementsGroups failed to load' );
				}

				return;
			}

			WriteLog( 'GetAchievementsGroups loaded' );

			const dlcCapsulesPromise = FetchDlcCapsules( applicationConfig, appid, response.data );

			gameAchievementsFetch.then( ( gameAchievements ) =>
			{
				ProcessGameAchievements( gameAchievements, response.data, dlcCapsulesPromise );
			} ).catch( ( e ) => console.error( '[SteamDB]', e ) );
		} );
	}
	else
	{
		gameAchievementsFetch.then( ( gameAchievements ) =>
		{
			ProcessGameAchievements( gameAchievements, [] );
		} ).catch( ( e ) => console.error( '[SteamDB]', e ) );
	}

	/**
	 * @param {Record<string, any>} response
	 * @param {AchievementGroup[]} achievementUpdates
	 * @param {Promise<Map<number, string>>} [dlcCapsulesPromise]
	 */
	function ProcessGameAchievements( response, achievementUpdates, dlcCapsulesPromise )
	{
		if( !response || !response.response || !response.response.achievements )
		{
			return;
		}

		achievementUpdates.unshift( {
			name: document.title.match( /^Steam Community :: (?<name>.+?) :: / )?.groups.name || 'Base Game',
			achievementApiNames: [],
		} );

		/** @type {Map<string, number>} */
		const achievementInternalIdToUpdate = new Map();

		for( let updateId = 0; updateId < achievementUpdates.length; updateId++ )
		{
			const update = achievementUpdates[ updateId ];
			update.earned = 0;
			update.earnedCompare = 0;
			update.achievementData = [];
			update.earnedDetailsElement = null;

			for( const achievement of update.achievementApiNames )
			{
				achievementInternalIdToUpdate.set( achievement, updateId );
			}
		}

		/** @type {NodeListOf<HTMLElement>} */
		const oldAchievementRows = document.querySelectorAll( '.achieveRow' );

		/**
		 * @param {number} id
		 * @param {number} domId
		 * @param {ApiGameAchievement} achievement
		 * @param {PlayerAchievement} player
		 */
		const AddAchievementData = ( id, domId, achievement, player ) =>
		{
			achievement.global_unlock = Number.parseFloat( achievement.player_percent_unlocked ) / 100.0;

			/** @type {AchievementData} */
			const ach = {
				id,
				domId,
				update: achievementInternalIdToUpdate.get( achievement.internal_name ) || 0,
				achievement,
				player,
			};

			const update = achievementUpdates[ ach.update ];
			update.achievementData.push( ach );

			if( ach.player.unlock )
			{
				update.earned++;
			}

			if( ach.player.unlockCompare )
			{
				update.earnedCompare++;
			}
		};

		const dateFormatter = new Intl.DateTimeFormat( GetLanguage(), {
			dateStyle: 'medium',
			timeStyle: 'short',
		} );

		for( const [ id, achievement ] of response.response.achievements.entries() )
		{
			const user = pageData.userAchievements[ pageData.internalKeys.get( achievement.internal_name ) ];
			// Steam sends unlock_time 1 for unlocks from before it tracked dates, that is not a real date
			const unlockTimestamp = user?.unlocked && user.unlock_time > 1 ? user.unlock_time * 1000 : 0;
			let unlock = null;

			if( user?.unlocked )
			{
				// The text is not displayed for non-personal pages
				unlock = isPersonal && unlockTimestamp ? dateFormatter.format( unlockTimestamp ) : '—';
			}

			AddAchievementData( id, null, achievement, {
				unlock,
				unlockCompare: null,
				progressText: null,
				progressTextCompare: null,
				progressWidth: null,
				unlockTimestamp,
			} );
		}

		const percentFormatter = new Intl.NumberFormat( GetLanguage(), {
			style: 'percent',
			minimumFractionDigits: 1,
			maximumFractionDigits: 1,
		} );

		/**
		 * @param {string} unlock
		 * @param {number} unlockTimestamp
		 * @param {boolean} isLeftPlayer
		 */
		const CreateUnlockRow = ( unlock, unlockTimestamp, isLeftPlayer ) =>
		{
			const unlockRow = document.createElement( 'div' );
			unlockRow.className = 'steamdb_achievement_status_row';

			const text = document.createElement( 'div' );
			text.textContent = unlock;
			unlockRow.append( text );

			if( !isLeftPlayer )
			{
				text.className = 'steamdb_achievement_status_row_compare';
			}

			if( unlockTimestamp )
			{
				const relativeUnlock = document.createElement( 'div' );
				relativeUnlock.textContent = FormatRelativeTime(
					Date.now() - unlockTimestamp,
				);
				text.append( relativeUnlock );
			}

			if( isCompareView )
			{
				const avatar = document.createElement( 'img' );
				avatar.className = 'steamdb_achievement_status_avatar';
				avatar.src = isLeftPlayer ? leftAvatarUrl : rightAvatarUrl;
				unlockRow.append( avatar );
			}

			return unlockRow;
		};

		/**
		 * @param {string} progressText
		 * @param {string} progressWidth
		 * @param {boolean} isLeftPlayer
		 */
		const CreateProgressRow = ( progressText, progressWidth, isLeftPlayer = true ) =>
		{
			const progressRow = document.createElement( 'div' );
			progressRow.className = 'steamdb_achievement_status_row steamdb_achievement_status_locked';

			const progress = document.createElement( 'div' );
			progress.className = 'steamdb_achievement_progress';
			progressRow.append( progress );

			if( !isLeftPlayer )
			{
				progress.classList.add( 'steamdb_achievement_progress_compare' );
				// removing parentheses from start and end of second player progress text
				progressText = progressText.replace( /^\(/, '' ).replace( /\)$/, '' );

				// trying to get progress based on text, as right player doesn't have a bar
				const [ current, total ] = progressText.split( '/' ).map( ( val ) => val.replace( /,/g, '' ).trim() );
				progressWidth = Math.ceil( Number.parseInt( current, 10 ) / Number.parseInt( total, 10 ) * 100 ) + '%';
			}

			const info = document.createElement( 'div' );
			info.textContent = progressText;
			progress.append( info );

			const progressBar = document.createElement( 'div' );
			progressBar.className = 'steamdb_achievement_progressbar';
			info.append( progressBar );

			const progressBarInner = document.createElement( 'div' );
			progressBarInner.className = 'steamdb_achievement_progressbar_inner';
			progressBarInner.style.width = progressWidth;
			progressBar.append( progressBarInner );

			if( isCompareView )
			{
				const avatar = document.createElement( 'img' );
				avatar.className = 'steamdb_achievement_status_avatar';
				avatar.src = isLeftPlayer ? leftAvatarUrl : rightAvatarUrl;
				progressRow.append( avatar );
			}

			return progressRow;
		};

		/**
		 * @param {boolean} isLeftPlayer
		 */
		const CreateLockRow = ( isLeftPlayer ) =>
		{
			const lockRow = document.createElement( 'div' );
			lockRow.className = 'steamdb_achievement_status_row steamdb_achievement_status_locked';

			const avatar = document.createElement( 'img' );
			avatar.className = 'steamdb_achievement_status_avatar';
			avatar.src = isLeftPlayer ? leftAvatarUrl : rightAvatarUrl;
			lockRow.append( avatar );

			return lockRow;
		};

		/**
		 * @param {object} obj
		 * @param {number} obj.id
		 * @param {ApiGameAchievement} obj.achievement
		 * @param {PlayerAchievement} obj.player
		 */
		const CreateAchievementRow = ( { id, achievement, player } ) =>
		{
			const element = document.createElement( 'div' );
			element.className = 'steamdb_achievement';

			if( id < 100 )
			{
				element.style.viewTransitionName = `steamdb-achievement-${id}`;
			}

			const image = document.createElement( 'img' );
			image.src = `${applicationConfig.MEDIA_CDN_COMMUNITY_URL}images/apps/${appid}/${!isPersonal || player.unlock || !achievement.icon_gray ? achievement.icon : achievement.icon_gray}`;
			image.className = 'steamdb_achievement_image';
			element.append( image );

			const nameContainer = document.createElement( 'div' );
			element.append( nameContainer );

			const name = document.createElement( 'h3' );
			name.textContent = achievement.localized_name;
			nameContainer.append( name );

			if(
				achievement.hidden &&
				( ( !player.unlock && !isCompareView ) ||
					( !player.unlockCompare && isCompareView ) )
			)
			{
				const hiddenAch = document.createElement( 'i' );
				hiddenAch.textContent = _t( 'hidden_achievement' );

				const desc = document.createElement( 'span' );
				desc.textContent = achievement.localized_desc;

				const descSpoiler = document.createElement( 'h5' );
				descSpoiler.append( hiddenAch );
				descSpoiler.append( desc );
				nameContainer.append( descSpoiler );

				if( spoilerAchievements )
				{
					desc.classList.add( 'steamdb_achievement_spoiler' );

					if( isPersonal )
					{
						image.classList.add( 'steamdb_achievement_spoiler' );
						name.classList.add( 'steamdb_achievement_spoiler' );
					}
				}
			}
			else
			{
				const desc = document.createElement( 'h5' );
				desc.textContent = achievement.localized_desc;
				nameContainer.append( desc );
			}

			if( !isPersonal )
			{
				const unlock = document.createElement( 'div' );
				unlock.className = 'steamdb_achievement_unlock_global';
				unlock.textContent = percentFormatter.format( achievement.global_unlock );
				element.append( unlock );

				const checkmark = document.createElement( 'div' );
				checkmark.className = 'steamdb_achievement_checkmark';
				element.prepend( checkmark );

				if( player.unlock )
				{
					element.classList.add( 'steamdb_earned_achievement' );

					checkmark.innerHTML = `
						<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
							<path d="M31.09 4.38L13 22.46L5.41 14.88L1.88 18.41L13 29.54L34.62 7.91L31.09 4.38Z"/>
						</svg>
					`;

					if( achievement.global_unlock < 0.1 )
					{
						image.classList.add( 'steamdb_achievement_image_glow' );
					}
				}

				element.classList.add( 'steamdb_achievement_global_progress_overlay' );
				element.style.setProperty( '--steamdb-progress', `${Math.round( achievement.global_unlock * 100 )}%` );

				return element;
			}

			if( showGlobalUnlock )
			{
				const globalUnlock = document.createElement( 'h6' );
				globalUnlock.textContent = _t( 'achievement_global_unlock', [ percentFormatter.format( achievement.global_unlock ) ] );
				nameContainer.append( globalUnlock );
			}

			const status = document.createElement( 'div' );
			status.className = 'steamdb_achievement_status';

			if( player.unlock )
			{
				const unlockRow = CreateUnlockRow(
					player.unlock,
					player.unlockTimestamp,
					true,
				);
				status.append( unlockRow );
			}
			else if( player.progressText )
			{
				const progressRow = CreateProgressRow( player.progressText, player.progressWidth, true );
				status.append( progressRow );
			}
			else if( isCompareView )
			{
				const locked = CreateLockRow( true );
				status.append( locked );
			}

			if( player.unlockCompare )
			{
				const unlockRow = CreateUnlockRow(
					player.unlockCompare,
					null,
					false,
				);
				status.append( unlockRow );
			}
			else if( player.progressTextCompare )
			{
				const progressRow = CreateProgressRow( player.progressTextCompare, null, false );
				status.append( progressRow );
			}
			else if( isCompareView )
			{
				const locked = CreateLockRow( false );
				status.append( locked );
			}

			if( achievement.global_unlock < 0.1 )
			{
				image.classList.add( 'steamdb_achievement_image_glow' );
			}

			element.append( status );

			if( isCompareView )
			{
				const imageCompare = document.createElement( 'img' );
				imageCompare.src = `${applicationConfig.MEDIA_CDN_COMMUNITY_URL}images/apps/${appid}/${player.unlockCompare || !achievement.icon_gray ? achievement.icon : achievement.icon_gray}`;
				imageCompare.className = 'steamdb_achievement_image steamdb_achievement_image_compare';
				element.append( imageCompare );
			}

			return element;
		};

		let counter = 0;
		const newContainer = document.createElement( 'div' );
		newContainer.className = 'steamdb_achievements_container';

		const searchField = document.createElement( 'input' );
		searchField.name = 'achievements-search';
		searchField.maxLength = 255;
		searchField.type = 'search';
		searchField.placeholder = _t( 'search' );
		searchField.setAttribute( 'accesskey', '/' );

		const searchFieldContainer = document.createElement( 'div' );
		searchFieldContainer.className = 'steamdb_achievement_search';
		searchFieldContainer.append( searchField );
		newContainer.append( searchFieldContainer );

		searchField.addEventListener( 'input', function()
		{
			const searchVal = this.value.trim().toUpperCase();

			/** @type {NodeListOf<HTMLElement>} */
			const achievementGroups = document.querySelectorAll( '.steamdb_achievements_group' );

			StartViewTransition( () =>
			{
				if( searchVal.length === 0 )
				{
					for( const group of achievementGroups )
					{
						/** @type {NodeListOf<HTMLElement>} */
						const achievementElements = group.querySelectorAll( '.steamdb_achievement' );

						for( const achievement of achievementElements )
						{
							achievement.hidden = false;
						}

						group.hidden = false;
					}

					return;
				}

				for( const group of achievementGroups )
				{
					let count = 0;

					/** @type {NodeListOf<HTMLElement>} */
					const achievementElements = group.querySelectorAll( '.steamdb_achievement' );

					for( const achievement of achievementElements )
					{
						const title = achievement.querySelector( 'h3' ).textContent;
						const description = achievement.querySelector( 'h5' ).textContent;
						const found = title.toUpperCase().includes( searchVal ) || description.toUpperCase().includes( searchVal );
						achievement.hidden = !found;

						if( found )
						{
							count++;
						}
					}

					group.hidden = count === 0;
				}
			} );
		} );

		document.addEventListener( 'keydown', ( e ) =>
		{
			if( e.ctrlKey || e.metaKey )
			{
				return;
			}

			if( e.target instanceof Element && [ 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON' ].includes( e.target.tagName ) )
			{
				return;
			}

			if( e.code === 'Slash' || e.code === 'KeyS' || e.key === '/' || e.key === 's' )
			{
				e.preventDefault();
				searchField.focus();
			}
		} );

		/**
		 * @param {number} earned
		 * @param {number} total
		 * @param {boolean} isLeftPlayer
		 */
		const CreateProgressSummary = ( earned, total, isLeftPlayer = true ) =>
		{
			const percentage = earned / total;
			const progress = document.createElement( 'div' );
			progress.className = 'steamdb_achievement_progress';
			if( !isLeftPlayer )
			{
				progress.classList.add( 'steamdb_achievement_progress_compare' );
			}

			const info = document.createElement( 'div' );
			info.className = 'steamdb_achievement_progress_info';
			info.textContent = `${earned} / ${total} (${percentFormatter.format( percentage )})`;

			const progressBar = document.createElement( 'div' );
			progressBar.className = 'steamdb_achievement_progressbar';

			const progressBarInner = document.createElement( 'div' );
			progressBarInner.className = 'steamdb_achievement_progressbar_inner';
			progressBarInner.style.width = Math.round( percentage * 100 ) + '%';
			progressBar.append( progressBarInner );

			info.append( progressBar );
			progress.append( info );

			if( isCompareView )
			{
				const avatar = document.createElement( 'img' );
				avatar.className = 'steamdb_achievement_progress_avatar';
				avatar.src = isLeftPlayer ? leftAvatarUrl : rightAvatarUrl;
				progress.append( avatar );
			}

			return progress;
		};

		for( let updateId = 0; updateId < achievementUpdates.length; updateId++ )
		{
			const update = achievementUpdates[ updateId ];

			if( update.achievementData.length === 0 )
			{
				continue;
			}

			const gameGroup = document.createElement( 'div' );
			gameGroup.className = 'steamdb_achievements_group';
			newContainer.append( gameGroup );

			{
				const summary = document.createElement( 'div' );
				summary.className = 'steamdb_achievements_title';
				gameGroup.append( summary );

				const dlcAppId = update.dlcAppId || appid;
				const logoAppId = update.logoAppId || dlcAppId;

				const summaryGameLogo = document.createElement( 'a' );
				summaryGameLogo.className = 'steamdb_achievements_game_logo_contain';
				summaryGameLogo.href = `https://store.steampowered.com/app/${dlcAppId}`;
				summary.append( summaryGameLogo );

				const summaryGameLogoImg = document.createElement( 'img' );
				summaryGameLogoImg.className = 'steamdb_achievements_game_logo';
				summaryGameLogoImg.src = pageData.capsuleUrl;
				summaryGameLogo.append( summaryGameLogoImg );

				if( updateId === 0 )
				{
					summaryGameLogo.style.viewTransitionName = 'steamdb-gamelogo';
				}
				else if( logoAppId !== appid )
				{
					summaryGameLogoImg.dataset.appid = logoAppId.toString();
				}

				const summaryName = document.createElement( 'div' );
				summaryName.className = 'steamdb_achievements_game_name';
				summaryName.textContent = update.dlcAppName || update.name || 'Update';

				if( update.dlcAppName && update.name )
				{
					const summaryName2 = document.createElement( 'span' );
					summaryName2.className = 'steamdb_achievements_update_name';
					summaryName2.textContent = ` — ${update.name}`;
					summaryName.append( summaryName2 );
				}

				if( update.earned === update.achievementData.length )
				{
					const completedImage = document.createElement( 'img' );
					completedImage.className = 'steamdb_completed_achievements_icon';
					completedImage.src = GetLocalResource( 'icons/achievements_completed.svg' );

					summaryGameLogo.append( completedImage );
				}

				const summaryText = document.createElement( 'div' );
				summaryText.className = 'steamdb_achievements_name_container';
				summaryText.append( summaryName );
				summary.append( summaryText );

				{
					const progress = CreateProgressSummary( update.earned, update.achievementData.length, true );
					summaryText.append( progress );
				}

				if( isCompareView )
				{
					const progress = CreateProgressSummary( update.earnedCompare, update.achievementData.length, false );
					summaryText.append( progress );
				}

				summary.append( CreateFoldButton() );
			}

			if( isPersonal )
			{
				const lockedAchievementsDetails = document.createElement( 'details' );
				const unlockedAchievementsDetails = document.createElement( 'details' );

				unlockedAchievementsDetails.id = `steamdb_ach_details_${appid}_${counter++}`;
				lockedAchievementsDetails.id = `steamdb_ach_details_${appid}_${counter++}`;

				lockedAchievementsDetails.addEventListener( 'toggle', OnToggleDetails );
				unlockedAchievementsDetails.addEventListener( 'toggle', OnToggleDetails );

				update.earnedDetailsElement = unlockedAchievementsDetails;

				{
					const unlockedAchievementsSummary = document.createElement( 'summary' );
					unlockedAchievementsSummary.textContent = _t( 'achievements_unlocked_count', [ update.earned.toString() ] );
					unlockedAchievementsDetails.className = 'steamdb_achievements_list';
					unlockedAchievementsDetails.open = !IsSessionStorageSet( unlockedAchievementsDetails.id );
					unlockedAchievementsDetails.append( unlockedAchievementsSummary );

					const lockedAchievementsSummary = document.createElement( 'summary' );
					lockedAchievementsSummary.textContent = _t( 'achievements_locked_count', [ ( update.achievementData.length - update.earned ).toString() ] );
					lockedAchievementsDetails.className = 'steamdb_achievements_list';
					lockedAchievementsDetails.open = !IsSessionStorageSet( lockedAchievementsDetails.id );
					lockedAchievementsDetails.append( lockedAchievementsSummary );
				}

				// Sort by unlock state, global unlock percentage, id
				update.achievementData.sort( ( a, b ) =>
				{
					const aUnlocked = !!a.player.unlock;
					const bUnlocked = !!b.player.unlock;

					if( aUnlocked !== bUnlocked )
					{
						return bUnlocked ? 1 : -1;
					}

					if( b.achievement.player_percent_unlocked === a.achievement.player_percent_unlocked )
					{
						return a.id - b.id;
					}

					return b.achievement.global_unlock > a.achievement.global_unlock ? 1 : -1;
				} );

				for( const achievement of update.achievementData )
				{
					if( achievement.update !== updateId )
					{
						continue;
					}

					const element = CreateAchievementRow( achievement );

					if( achievement.player.unlock )
					{
						unlockedAchievementsDetails.append( element );
					}
					else
					{
						lockedAchievementsDetails.append( element );
					}
				}

				if( unlockedAchievementsDetails.childElementCount > 1 )
				{
					gameGroup.append( unlockedAchievementsDetails );
				}

				if( lockedAchievementsDetails.childElementCount > 1 )
				{
					gameGroup.append( lockedAchievementsDetails );
				}
			}
			else
			{
				const globalAchievementsContainer = document.createElement( 'details' );
				globalAchievementsContainer.open = true;

				const globalAchievementsSummary = document.createElement( 'summary' );
				globalAchievementsSummary.setAttribute( 'hidden', 'true' );
				globalAchievementsContainer.append( globalAchievementsSummary );

				// Sort by global unlock rate
				update.achievementData.sort( ( a, b ) =>
				{
					if( b.achievement.player_percent_unlocked === a.achievement.player_percent_unlocked )
					{
						return a.id - b.id;
					}

					return b.achievement.global_unlock > a.achievement.global_unlock ? 1 : -1;
				} );

				for( const achievement of update.achievementData )
				{
					if( achievement.update !== updateId )
					{
						continue;
					}

					const element = CreateAchievementRow( achievement );
					globalAchievementsContainer.append( element );
				}

				if( globalAchievementsContainer.childElementCount > 0 )
				{
					gameGroup.append( globalAchievementsContainer );
				}
			}
		}

		if( achievementUpdates.length > 1 )
		{
			const disclaimer = document.createElement( 'div' );
			disclaimer.className = 'steamdb_achievement_groups_disclaimer';

			let image = document.createElement( 'img' );
			image.src = GetLocalResource( 'icons/white.svg' );
			disclaimer.append( image );

			disclaimer.append( document.createTextNode( ' × ' ) );

			image = document.createElement( 'img' );
			image.src = GetLocalResource( 'icons/steamhunters.svg' );
			disclaimer.append( image );

			const text = document.createElement( 'a' );
			text.href = `https://steamhunters.com/apps/${appid}/achievements?utm_source=SteamDB`;
			text.textContent = _t( 'achievements_groups_by_steamhunters' );
			disclaimer.append( text );

			newContainer.append( disclaimer );
		}

		const ReplaceAchievements = () =>
		{
			// React can re-render the page after boot, which leaves the element we found earlier detached
			nativeList = FindNativeList() || nativeList;

			searchFieldContainer.append( extraTabs );
			nativeList.insertAdjacentElement( 'beforebegin', newContainer );
			nativeList.style.setProperty( 'display', 'none', 'important' );

			if( !isPersonal )
			{
				const container = document.getElementById( 'mainContents' ) || newContainer;
				container.classList.add( 'steamdb_global_achievements_page' );

				if( IsSessionStorageSet( 'steamdb_ach_hide_earned' ) )
				{
					container.classList.add( 'steamdb_hide_earned_achievements' );
				}
			}

			// Steam's own filter bar only controls its (now hidden) list: hide the topmost element that does not hold the list
			/** @type {Element|null} */
			let bar = document.querySelector( '[role="switch"]' );

			while( bar && bar.parentElement && !bar.parentElement.contains( nativeList ) )
			{
				bar = bar.parentElement;
			}

			/** @type {HTMLElement|null} */ ( bar )?.style.setProperty( 'display', 'none', 'important' );

			// React may re-render and drop our container, put it back
			new MutationObserver( () =>
			{
				if( newContainer.isConnected )
				{
					return;
				}

				const list = FindNativeList();

				if( list )
				{
					nativeList = list;
					list.insertAdjacentElement( 'beforebegin', newContainer );
					list.style.setProperty( 'display', 'none', 'important' );
				}
			} ).observe( document.body, { childList: true, subtree: true } );

			if( dlcCapsulesPromise )
			{
				dlcCapsulesPromise.then( ( images ) =>
				{
					for( const [ dlcAppId, url ] of images )
					{
						/** @type {NodeListOf<HTMLImageElement>} */
						const imageTags = document.querySelectorAll( `.steamdb_achievements_game_logo[data-appid="${dlcAppId}"]` );

						for( const image of imageTags )
						{
							image.src = url;
						}
					}
				} ).catch( ( e ) => console.error( '[SteamDB]', e ) );
			}

			// As we are completely redrawing the achievement list, sorting added by
			// Augmented Steam won't work it, hide their sorting to prevent user confusion
			document.querySelector( '.es-sortbox' )?.setAttribute( 'hidden', 'true' );
		};

		StartViewTransition( ReplaceAchievements );

		if( sortButton )
		{
			HookSortButton( sortButton, achievementUpdates, CreateAchievementRow );
		}
	}
}

/**
 * @param {ApplicationConfig} applicationConfig
 * @param {number} appid
 * @param {AchievementGroup[]} achievementUpdates
 */
async function FetchDlcCapsules( applicationConfig, appid, achievementUpdates )
{
	const dlcAppIds = [];

	/** @type {Set<number>} */
	const uniqueAppIds = new Set();

	/** @type {Map<number, string>} */
	const images = new Map();

	for( const update of achievementUpdates )
	{
		const dlcAppId = update.dlcAppId;
		const logoAppId = update.logoAppId || dlcAppId;

		if( logoAppId && logoAppId !== appid && !uniqueAppIds.has( logoAppId ) )
		{
			uniqueAppIds.add( logoAppId );

			const knownCapsule = SessionStorageGet( `steamdb_capsule_${logoAppId}` );

			if( knownCapsule )
			{
				images.set( logoAppId, knownCapsule );
				continue;
			}

			dlcAppIds.push( {
				appid: logoAppId
			} );
		}
	}

	if( dlcAppIds.length === 0 )
	{
		return Promise.resolve( images );
	}

	const request = {
		ids: dlcAppIds,
		context:
		{
			language: applicationConfig.LANGUAGE,
			country_code: applicationConfig.COUNTRY,
			steam_realm: applicationConfig.EREALM,
		},
		data_request:
		{
			include_assets: true
		}
	};

	const params = new URLSearchParams();
	params.set( 'origin', location.origin );
	params.set( 'format', 'json' );

	params.set( 'input_json', JSON.stringify( request ) );

	// Request header field x-requested-with is not allowed
	// by Access-Control-Allow-Headers in preflight response.
	params.set( 'x_requested_with', 'SteamDB' );

	const assetsToTry = [
		'small_capsule',
		'main_capsule',
		'header',
	];

	const itemsFetch = await fetch( `${applicationConfig.WEBAPI_BASE_URL}IStoreBrowseService/GetItems/v1/?${params.toString()}` );
	const response = await itemsFetch.json();

	if( !response || !response.response || !response.response.store_items )
	{
		return images;
	}

	for( const item of response.response.store_items )
	{
		if( !item.assets )
		{
			continue;
		}

		for( const assetKey of assetsToTry )
		{
			if( item.assets[ assetKey ] )
			{
				// eslint-disable-next-line no-template-curly-in-string
				const name = item.assets.asset_url_format.replace( '${FILENAME}', item.assets[ assetKey ] );
				const url = `${applicationConfig.STORE_ITEM_BASE_URL}${name}`;
				images.set( item.appid, url );

				SessionStorageSet( `steamdb_capsule_${item.appid}`, url );

				break;
			}
		}
	}

	WriteLog( 'Loaded', images.size, 'capsules' );

	return images;
}

/**
 * @typedef {{WEBAPI_BASE_URL: string, MEDIA_CDN_COMMUNITY_URL?: string, LANGUAGE?: string, STORE_ITEM_BASE_URL?: string, COUNTRY?: string, EREALM?: string}} ApplicationConfig
 */

/**
 * @param {number} appid
 * @param {boolean} isPersonal
 * @returns {HTMLAnchorElement[]}
 */
function CreateStatsLinks( appid, isPersonal )
{
	/** @type {HTMLAnchorElement[]} */
	const links = [];

	// Steam Hunters link
	const steamID = location.pathname.match( /^\/(?<url>(?:id|profiles)\/(?:[^\s/]+))\/?/ );

	if( steamID || !isPersonal )
	{
		const link = document.createElement( 'a' );
		link.dataset.tooltipText = _t( 'view_on_steam_hunters' );

		if( steamID )
		{
			link.href = `https://steamhunters.com/${steamID.groups.url}/apps/${appid}/achievements?utm_source=SteamDB`;
		}
		else
		{
			link.href = `https://steamhunters.com/apps/${appid}/achievements?utm_source=SteamDB`;
		}

		const image = document.createElement( 'img' );
		image.className = 'steamdb_stats_tab_icon';
		image.src = GetLocalResource( 'icons/steamhunters.svg' );
		link.append( image );

		links.push( link );
	}

	// SteamDB link
	{
		const link = document.createElement( 'a' );
		link.href = `${GetHomepage()}app/${appid}/stats/`;
		link.dataset.tooltipText = _t( 'view_on_steamdb' );

		const image = document.createElement( 'img' );
		image.className = 'steamdb_stats_tab_icon';
		image.src = GetLocalResource( 'icons/white.svg' );

		link.append( image );
		links.push( link );
	}

	return links;
}

/**
 * @returns {HTMLElement|null}
 */
function FindNativeList()
{
	/** @type {HTMLElement|null} */
	let list = document.querySelector( '[data-tableindex]' )?.parentElement;

	// The virtualized list wrapper: plain (non-hashed) "Panel" class + position: relative
	while( list && !( list.classList.contains( 'Panel' ) && list.style.position === 'relative' ) )
	{
		list = list.parentElement;
	}

	return list;
}

/**
 * Resolves when Steam's own script is done with the server rendered page, so that
 * our DOM changes are not wiped (or cause a hydration error) by React booting.
 * @returns {Promise<HTMLElement|null>}
 */
function WaitForNativeList()
{
	return new Promise( ( resolve ) =>
	{
		const start = Date.now();

		const check = () =>
		{
			const list = FindNativeList();

			// Steam removes the server rendered data element after it has booted
			if( list && ( !document.getElementById( 'valve-ssr-data' ) || Date.now() - start > 5000 ) )
			{
				// shortcut: fixed settle delay so React finished hydrating, there is no signal for it
				setTimeout( () => resolve( list ), 1500 );
			}
			else if( Date.now() - start > 15000 )
			{
				resolve( null );
			}
			else
			{
				setTimeout( check, 100 );
			}
		};

		check();
	} );
}

/**
 * @typedef {object} PageData
 * @property {ApplicationConfig} config
 * @property {boolean} hasNativeSets
 * @property {string} capsuleUrl
 * @property {Map<string, number>} internalKeys - achievement api name to Steam's internal key
 * @property {Record<number, {unlocked: boolean, unlock_time?: number}>} userAchievements
 */

/**
 * The page's own script removes the server rendered data after boot, so request the page again to read it.
 * @param {number} appid
 * @returns {Promise<PageData|null>}
 */
async function LoadPageData( appid )
{
	const response = await fetch( location.href, { headers: { Accept: 'text/html' } } );
	const doc = new DOMParser().parseFromString( await response.text(), 'text/html' );
	const dataElement = doc.getElementById( 'valve-ssr-data' );

	if( !dataElement )
	{
		return null;
	}

	const ssr = JSON.parse( dataElement.textContent );
	const queries = JSON.parse( ssr.renderContext.queryData ).queries;

	const find = ( /** @type {string} */ kind ) => queries.find( ( /** @type {any} */ q ) =>
		q.queryKey[ 0 ] === 'achievements' && q.queryKey[ 1 ] === appid && q.queryKey[ 2 ] === kind
	)?.state?.data;

	const schema = find( 'schema_v2' );

	if( !schema || !schema.groups )
	{
		return null;
	}

	/** @type {ApplicationConfig} */
	const config = { ...ssr.Config };

	/** @type {Map<string, number>} */
	const internalKeys = new Map();

	for( const group of schema.groups )
	{
		for( const achievement of group.achievements )
		{
			internalKeys.set( achievement.api_name, achievement.internal_key );
		}
	}

	// Newer apps have hashed asset paths, the store item data has the real one
	const assets = queries.find( ( /** @type {any} */ q ) => q.queryKey[ 0 ] === 'StoreItem' && q.queryKey[ 2 ] === 'include_assets_without_overrides' )?.state?.data;
	let capsuleUrl = `${config.STORE_ITEM_BASE_URL}steam/apps/${appid}/header.jpg`;

	if( assets?.header && assets.asset_url_format )
	{
		// eslint-disable-next-line no-template-curly-in-string
		capsuleUrl = config.STORE_ITEM_BASE_URL + assets.asset_url_format.replace( '${FILENAME}', assets.header );
	}

	return {
		config,
		capsuleUrl,
		hasNativeSets: schema.groups.some( ( /** @type {any} */ g ) => g.id !== 0 && g.achievements.length > 0 ),
		internalKeys,
		userAchievements: find( 'user_achievements' )?.achievements || {},
	};
}

const relativeDateFormatter = new Intl.RelativeTimeFormat( GetLanguage(), { numeric: 'auto' } );

/**
 * @param {number} ms
 */
function FormatRelativeTime( ms )
{
	const sec = ms / 1000;
	const min = Math.round( sec / 60 );
	const hr = Math.round( min / 60 );
	const day = Math.round( hr / 24 );
	const month = Math.round( day / 30 );
	const year = Math.round( month / 12 );

	if( min < 60 )
	{
		return relativeDateFormatter.format( -min, 'minute' );
	}
	else if( hr < 24 )
	{
		return relativeDateFormatter.format( -hr, 'hour' );
	}
	else if( day < 30 )
	{
		return relativeDateFormatter.format( -day, 'day' );
	}
	else if( month < 18 )
	{
		return relativeDateFormatter.format( -month, 'month' );
	}

	return relativeDateFormatter.format( -year, 'year' );
}

/**
 * @param {HTMLButtonElement} sortButton
 * @param {AchievementGroup[]} achievementUpdates
 * @param {(data: AchievementData) => HTMLDivElement} CreateAchievementRow
 */
function HookSortButton( sortButton, achievementUpdates, CreateAchievementRow )
{
	sortButton.addEventListener( 'click', ( /** @type {MouseEvent} */ e ) =>
	{
		e.preventDefault();

		// Redraw earned achievements blocks with new sorting
		StartViewTransition( () =>
		{
			sortButton.remove();

			for( const update of achievementUpdates )
			{
				if( !update.earnedDetailsElement )
				{
					continue;
				}

				while( update.earnedDetailsElement.lastElementChild.tagName !== 'SUMMARY' )
				{
					update.earnedDetailsElement.lastElementChild.remove();
				}

				const unlocked = update.achievementData
					.filter( ( a ) => a.player.unlock )
					.sort( ( a, b ) => a.player.unlockTimestamp === b.player.unlockTimestamp ?
						a.id - b.id :
						b.player.unlockTimestamp - a.player.unlockTimestamp );

				for( const achievement of unlocked )
				{
					update.earnedDetailsElement.append( CreateAchievementRow( achievement ) );
				}
			}
		} );
	}, { once: true } );
}

/**
 * @param {MouseEvent} e
 * @param {HTMLElement|undefined} parent
 */
function ToggleDetailsElements( e, parent )
{
	e.preventDefault();

	if( !parent )
	{
		return;
	}

	const elements = parent.querySelectorAll( 'details' );
	let state = true;

	// Figure out if any of the elements are currently open
	// If at least one is open, we will close all of them
	for( const el of elements )
	{
		if( el.open )
		{
			state = false;
			break;
		}
	}

	for( const el of elements )
	{
		el.open = state;
	}
}

/**
 * @param {MouseEvent} e
 */
function OnToggleAllGamesClick( e )
{
	e.preventDefault();

	ToggleDetailsElements( e, document.querySelector( '.steamdb_achievements_container' ) );
}

/**
 * @this {HTMLButtonElement}
 * @param {MouseEvent} e
 */
function OnToggleGameClick( e )
{
	e.preventDefault();

	ToggleDetailsElements( e, this.closest( '.steamdb_achievements_group' ) );
}

/**
 * @param {boolean} isRoot
 */
function CreateFoldButton( isRoot = false )
{
	const btn = document.createElement( 'button' );
	btn.type = 'button';
	btn.className = 'steamdb_fold_button';
	btn.addEventListener( 'click', isRoot ? OnToggleAllGamesClick : OnToggleGameClick );

	// https://lucide.dev/icons/fold-vertical
	btn.innerHTML = `
	<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<path d="M12 22v-6"/>
		<path d="M12 8V2"/>
		<path d="M4 12H2"/>
		<path d="M10 12H8"/>
		<path d="M16 12h-2"/>
		<path d="M22 12h-2"/>
		<path d="m15 19-3-3-3 3"/>
		<path d="m15 5-3 3-3-3"/>
	</svg>`;

	return btn;
}

/**
 * @param {MouseEvent} e
 */
function OnToggleEarnedClick( e )
{
	e.preventDefault();

	const container = document.getElementById( 'mainContents' );
	const state = container.classList.contains( 'steamdb_hide_earned_achievements' );

	const ToggleEarned = () =>
	{
		container.classList.toggle( 'steamdb_hide_earned_achievements', !state );
	};

	StartViewTransition( ToggleEarned );

	SessionStorageToggle( 'steamdb_ach_hide_earned', state );
}

function CreateHideEarnedButton()
{
	const btn = document.createElement( 'button' );
	btn.type = 'button';
	btn.className = 'steamdb_done_button';
	btn.addEventListener( 'click', OnToggleEarnedClick );

	// https://lucide.dev/icons/check-check
	btn.innerHTML = `
		<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<path d="M18 6 7 17l-5-5"/>
			<path d="m22 10-7.5 7.5L13 16"/>
		</svg>
	`;

	return btn;
}

/**
 * @param {string} key
 */
function SessionStorageGet( key )
{
	try
	{
		return sessionStorage.getItem( key );
	}
	catch
	{
		return null;
	}
}

/**
 * @param {string} key
 */
function IsSessionStorageSet( key )
{
	return !!SessionStorageGet( key );
}

/**
 * @param {string} key
 * @param {string} value
 */
function SessionStorageSet( key, value )
{
	try
	{
		sessionStorage.setItem( key, value );
	}
	catch
	{
		//
	}
}

/**
 * @param {string} key
 * @param {boolean} state
 */
function SessionStorageToggle( key, state )
{
	try
	{
		if( state )
		{
			sessionStorage.removeItem( key );
		}
		else
		{
			sessionStorage.setItem( key, '1' );
		}
	}
	catch
	{
		//
	}
}

/**
 * @this {HTMLDetailsElement}
 */
function OnToggleDetails()
{
	SessionStorageToggle( this.id, this.open );
}

/**
 * @param {ViewTransitionUpdateCallback} callback
 */
function StartViewTransition( callback )
{
	if( document.startViewTransition )
	{
		document.startViewTransition( () =>
		{
			try
			{
				callback();
			}
			catch( e )
			{
				console.error( '[SteamDB]', e );
			}
		} );
	}
	else
	{
		callback();
	}
}


/* ===== scripts/community/achievements_profile.js ===== */
/* global DoAchievements */

'use strict';

DoAchievements( true );


} },
    { matches: ["https://steamcommunity.com/id/*/achievements/730*","https://steamcommunity.com/profiles/*/achievements/730*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: ["styles/achievements_cs2.css"],
      js: function entry19() {
"use strict";
/* ===== scripts/community/achievements_cs2.js ===== */
/* global StartViewTransition */

'use strict';

const tierColors = [
	'#b0c3d9',
	'#8cc6ff',
	'#6a7dff',
	'#c166ff',
	'#f03cff',
	'#eb4b4b',
	'#ffd700',
];

/**
 * @typedef {object[]} CSRArray
 * @property {number} csr
 * @property {string} datetime
 * @property {string} season
 * @property {number} [delta]
 */

/**
 * @param {Element} container
 * @param {CSRArray} initialData
 */
const InitChart = ( container, initialData ) =>
{
	let maxLength = 200;

	const canvas = document.createElement( 'canvas' );
	canvas.className = 'steamdb_achievements_csrating_graph';
	container.append( canvas );

	const ctx = canvas.getContext( '2d' );
	ctx.font = '16px "Motiva Sans", sans-serif';

	const tooltip = document.createElement( 'div' );
	tooltip.className = 'community_tooltip steamdb_achievements_csrating_graph_tooltip';
	document.body.append( tooltip );

	canvas.addEventListener( 'mousemove', ( event ) =>
	{
		const gap = canvas.offsetWidth / ( Math.min( initialData.length, maxLength ) - 1 );
		const x = event.offsetX - ( gap / 2 );
		const index = Math.ceil( x / gap );
		DrawChart( initialData, index, canvas, tooltip, maxLength );
		tooltip.style.display = 'block';

		const tooltipWidth = tooltip.clientWidth;
		const shiftTooltip = event.pageX + tooltipWidth - document.body.clientWidth;
		tooltip.style.left = shiftTooltip > 0 ?
			event.pageX - shiftTooltip + 'px' :
			event.pageX + 'px';
		tooltip.style.top = event.pageY + 30 + 'px';
	} );

	const resetCanvas = () =>
	{
		DrawChart( initialData, -1, canvas, tooltip, maxLength );
		tooltip.style.display = 'none';
	};
	canvas.addEventListener( 'mouseleave', resetCanvas );
	window.addEventListener( 'resize', resetCanvas );

	maxLength = Math.min( maxLength, initialData.length );

	/** @type {HTMLInputElement} */
	const maxLengthInput = document.createElement( 'input' );
	maxLengthInput.className = 'steamdb_achievements_csrating_graph_slider';
	maxLengthInput.type = 'range';
	maxLengthInput.min = '2';
	maxLengthInput.max = initialData.length.toString();
	maxLengthInput.value = maxLength.toString();
	maxLengthInput.addEventListener( 'input', () =>
	{
		maxLength = Number.parseInt( maxLengthInput.value, 10 );
		DrawChart( initialData, -1, canvas, tooltip, maxLength );
	} );
	canvas.insertAdjacentElement( 'afterend', maxLengthInput );

	return { canvas, tooltip, maxLength };
};

/**
 * @param {CSRArray} initialData
 * @param {number} hoveredIndex
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLDivElement} tooltip
 * @param {number} maxLength
 */
const DrawChart = ( initialData, hoveredIndex, canvas, tooltip, maxLength ) =>
{
	const data = initialData.slice( 0, maxLength ).reverse();
	const maxCSR = data.reduce( ( a, b ) => a.csr > b.csr ? a : b ).csr;

	const rect = canvas.getBoundingClientRect();
	const width = rect.width * devicePixelRatio;
	const height = rect.height * devicePixelRatio;

	const ctx = canvas.getContext( '2d' );

	// Setting size clears the canvas
	canvas.width = width;
	canvas.height = height;

	// Draw gradient
	let i = 0;
	let lastTier = -1;
	let lastSeason = data[ 0 ].season;
	const paddedHeight = height * 0.95;
	const halfHeight = height / 2;
	const gap = width / ( data.length - 1 );

	/** @type {{season: string, x: number}[]} */
	const seasonChanges = [];

	ctx.beginPath();
	ctx.moveTo( 0, height );

	for( const point of data )
	{
		const val = 2 * ( point.csr / maxCSR - 0.5 );
		const x = i * gap;
		const y = ( -val * paddedHeight ) / 2 + halfHeight;

		const tier = Math.min( Math.floor( point.csr / 5000 ), tierColors.length - 1 );

		if( lastTier !== tier )
		{
			if( i > 0 )
			{
				ctx.lineTo( x, y );
				ctx.lineTo( x, height );
				ctx.fill();
				ctx.beginPath();
				ctx.moveTo( x, height );
			}

			const grd = ctx.createLinearGradient( 0, 0, 0, height );
			grd.addColorStop( 0, tierColors[ tier ] + '22' );
			grd.addColorStop( 1, 'transparent' );
			ctx.fillStyle = grd;

			ctx.lineTo( x, y );

			lastTier = tier;
		}
		else
		{
			ctx.lineTo( x, y );
		}

		if( lastSeason !== point.season )
		{
			lastSeason = point.season;

			seasonChanges.push( {
				x,
				season: lastSeason,
			} );
		}

		i += 1;
	}

	ctx.lineTo( width, height );
	ctx.fill();

	// Max tier dashed line
	ctx.strokeStyle = '#424857';
	ctx.lineWidth = 1 * devicePixelRatio;
	ctx.setLineDash( [ 7 * devicePixelRatio, 4 * devicePixelRatio ] );
	ctx.fillStyle = '#999';
	i = 0;

	for( let maxCSRClean = maxCSR - ( maxCSR % 5000 ); maxCSRClean >= 5000 && i < 2; maxCSRClean -= 5000, i++ )
	{
		const maxCSRTier = 2 * ( maxCSRClean / maxCSR - 0.5 );
		const maxCSRTierY = ( -maxCSRTier * paddedHeight ) / 2 + halfHeight;

		ctx.beginPath();
		ctx.moveTo( 0, maxCSRTierY );
		ctx.lineTo( width, maxCSRTierY );
		ctx.stroke();

		ctx.fillText( `${( maxCSRClean / 1000 ).toFixed( 0 )}k`, 0,	maxCSRTierY < 12 ? maxCSRTierY + 12 : maxCSRTierY - 4 );
	}

	ctx.setLineDash( [] );

	// Draw season changes
	for( const season of seasonChanges )
	{
		ctx.beginPath();
		ctx.moveTo( season.x, 0 );
		ctx.lineTo( season.x, height );
		ctx.stroke();

		ctx.fillText( `Season ${season.season}`, season.x + 5, height - 5 );
	}

	// Draw line
	ctx.beginPath();
	ctx.lineWidth = 2 * devicePixelRatio;

	let circleX = null;
	let circleY = null;
	let highlightedCSR = 0;
	let highlightedDate = '';
	i = 0;
	lastTier = -1;

	for( const point of data )
	{
		const val = 2 * ( point.csr / maxCSR - 0.5 );
		const x = i * gap;
		const y = ( -val * paddedHeight ) / 2 + halfHeight;
		const tier = Math.min( Math.floor( point.csr / 5000 ), tierColors.length - 1 );

		if( lastTier !== tier )
		{
			if( i > 0 )
			{
				ctx.lineTo( x, y );
				ctx.stroke();
				ctx.beginPath();
			}

			ctx.strokeStyle = tierColors[ tier ];
			ctx.moveTo( x, y );

			lastTier = tier;
		}
		else
		{
			ctx.lineTo( x, y );
		}

		if( hoveredIndex === i )
		{
			circleX = x;
			circleY = y;
			highlightedCSR = point.csr;
			highlightedDate = point.datetime;
		}

		i += 1;
	}

	ctx.stroke();

	if( circleX !== null && circleY !== null )
	{
		ctx.beginPath();
		ctx.fillStyle = '#fff';
		ctx.arc( circleX, circleY, 3 * devicePixelRatio, 0, Math.PI * 2 );
		ctx.fill();
		tooltip.textContent = `${highlightedCSR.toLocaleString()}\n${highlightedDate}`;
	}
};

/**
 * @param {Element} container
 * @param {CSRArray} rows
 */
const CreateCSRatingTable = ( container, rows ) =>
{
	const table = document.createElement( 'table' );
	table.className = 'steamdb_achievements_csrating';
	container.append( table );

	const CreateHeader = () =>
	{
		const header = document.createElement( 'tr' );

		const headerTdDatetime = document.createElement( 'th' );
		headerTdDatetime.textContent = _t( 'achievements_csrating_date' );
		const headerTdCSR = document.createElement( 'th' );
		headerTdCSR.textContent = _t( 'achievements_csrating_name' );
		const headerTdCSRdelta = document.createElement( 'th' );
		headerTdCSRdelta.textContent = 'Δ';
		header.append( headerTdDatetime, headerTdCSR, headerTdCSRdelta );

		return header;
	};

	let prevScore = 0;
	for( let i = rows.length - 1; i >= 0; i-- )
	{
		if( prevScore !== 0 )
		{
			rows[ i ].delta = rows[ i ].csr - prevScore;
		}

		prevScore = rows[ i ].csr;
	}

	const tbody = document.createElement( 'tbody' );
	table.append( tbody );

	let season;

	for( const row of rows )
	{
		if( season !== row.season )
		{
			season = row.season;
			const tr = document.createElement( 'tr' );
			tbody.append( tr );

			const th = document.createElement( 'th' );
			th.textContent = _t( 'achievements_csrating_season', [ season ] );
			th.colSpan = 3;
			th.className = 'steamdb_achievements_csrating_season';
			tr.append( th );

			tbody.append( CreateHeader() );
		}

		const tr = document.createElement( 'tr' );
		tbody.append( tr );

		const datetime = document.createElement( 'td' );
		datetime.textContent = row.datetime;
		tr.append( datetime );

		const csr = document.createElement( 'td' );
		csr.textContent = row.csr.toLocaleString();
		const tier = Math.min( Math.floor( row.csr / 5000 ), tierColors.length - 1 );
		csr.className = 'steamdb_achievements_csrating-value';
		csr.style.color = tierColors[ tier ];
		tr.append( csr );

		const delta = document.createElement( 'td' );

		if( row.delta )
		{
			delta.textContent = ( row.delta > 0 ? '+' : '' ) + row.delta;
		}

		delta.className = row.delta > 0 ?
			'steamdb_achievements_csrating_positive' :
			'steamdb_achievements_csrating_negative';

		if( row.delta < -199 || row.delta > 199 )
		{
			delta.classList.add( 'steamdb_achievements_csrating_significant' );
		}

		tr.append( delta );
	}
};

/**
 * @param {string} profileUrl
 */
const FetchCSRating = async( profileUrl ) =>
{
	const res = await fetch( `https://steamcommunity.com${profileUrl}/gcpd/730?tab=majors&ajax=1` );
	const json = await res.json();

	const parser = new DOMParser();
	const dom = parser.parseFromString( json.html, 'text/html' );

	const rows = [ ...dom.querySelectorAll( 'tr' ) ]
		.filter( ( tr ) => tr.querySelector( 'td' )?.textContent.startsWith( 'premier' ) );

	const dateFormatter = new Intl.DateTimeFormat( GetLanguage(), {
		dateStyle: 'medium',
		timeStyle: 'short',
	} );

	/** @type {CSRArray} */
	const premierRows = [];

	for( const row of rows )
	{
		premierRows.push( {
			season: row.querySelector( 'td' ).textContent.replace( 'premier_season', '' ),
			datetime: dateFormatter.format(
				new Date( row.querySelector( 'td:nth-child(2)' ).textContent ).getTime(),
			),
			csr: Number( row.querySelector( 'td:nth-child(3)' ).textContent ) >> 15,
		} );
	}

	if( premierRows.length < 1 )
	{
		return;
	}

	const summary = document.createElement( 'details' );
	summary.open = true;

	const summaryName = document.createElement( 'summary' );
	summaryName.className = 'steamdb_achievements_game_name steamdb_achievements_csrating_fold';
	summaryName.textContent = _t( 'achievements_csrating_name' );
	summary.append( summaryName );

	let chart = null;

	if( premierRows.length > 1 )
	{
		chart = InitChart( summary, premierRows );
	}

	CreateCSRatingTable( summary, premierRows );

	StartViewTransition( () =>
	{
		document.querySelector( '#CommunityTemplate .Panel:has([data-index])' ).after( summary );

		if( chart !== null )
		{
			DrawChart( premierRows, -1, chart.canvas, chart.tooltip, chart.maxLength );
		}
	} );
};

const profilePathRegex = /^\/(?:id|profiles)\/[^/]+/;

/** @type {HTMLAnchorElement} */
const viewingProfileLink = document.querySelector( '#CommunityTemplate a[href$="/achievements/730"]' );
const viewingProfile = viewingProfileLink?.pathname.match( profilePathRegex )?.[ 0 ];

// Link to my account is in header dropdown menu
/** @type {HTMLAnchorElement} */
const myProfileLink = document.querySelector( '#CommunityTemplate header [popover] a[href*="/id/"], #CommunityTemplate header [popover] a[href*="/profiles/"]' );
const myProfile = myProfileLink?.pathname.match( profilePathRegex )?.[ 0 ];

if( myProfile && viewingProfile === myProfile )
{
	FetchCSRating( myProfile );
}


} },
    { matches: ["https://steamcommunity.com/stats/*/achievements*","https://steamcommunity.com/achievements/*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: ["styles/community.css","styles/achievements.css"],
      js: function entry20() {
"use strict";
/* ===== scripts/community/achievements.js ===== */
/* exported DoAchievements */
'use strict';

/**
 * @typedef {object} ApiGameAchievement
 * @property {string} internal_name - The internal identifier for the achievement
 * @property {string} localized_name - The display name of the achievement
 * @property {string} localized_desc - The description of the achievement
 * @property {string} icon - The filename for the achievement icon
 * @property {string} icon_gray - The filename for the grayed-out achievement icon
 * @property {boolean} hidden - Whether the achievement is hidden from players until unlocked
 * @property {string} player_percent_unlocked - The percentage of players who have unlocked this achievement
 * @property {number?} global_unlock - The parsed float value of player_percent_unlocked
 */

/**
 * @typedef {object} PlayerAchievement
 * @property {string|null} unlock
 * @property {string|null} unlockCompare
 * @property {string|null} progressText
 * @property {string|null} progressTextCompare
 * @property {string|null} progressWidth
 * @property {number} [unlockTimestamp]
 */

/**
 * @typedef {object} AchievementData
 * @property {number} id
 * @property {number} domId
 * @property {number} update
 * @property {ApiGameAchievement} achievement
 * @property {PlayerAchievement} player
 */

/**
 * @typedef {object} AchievementGroup
 * @property {string} [name]
 * @property {string} [dlcAppName]
 * @property {number} [dlcAppId]
 * @property {number} [logoAppId]
 * @property {string[]} achievementApiNames
 * @property {number} [earned]
 * @property {number} [earnedCompare]
 * @property {AchievementData[]} [achievementData]
 * @property {HTMLElement|null} [earnedDetailsElement]
 */

/**
 * @param {boolean} isPersonal
 */
function DoAchievements( isPersonal )
{
	GetOption( {
		'improve-achievements': true,
		'spoiler-achievements': true,
		'achievements-group-updates': true,
		'achievements-global-unlock': true,
	}, ( items ) =>
	{
		InitAchievements( items, isPersonal ).catch( ( e ) => console.error( '[SteamDB]', e ) );
	} );
}

/**
 * @param {{ [key: string]: any }} items
 * @param {boolean} isPersonal
 */
async function InitAchievements( items, isPersonal )
{
	if( !items[ 'improve-achievements' ] )
	{
		return;
	}

	const spoilerAchievements = !!items[ 'spoiler-achievements' ];
	const showGlobalUnlock = !!items[ 'achievements-global-unlock' ];
	const appidMatch = location.pathname.match( /\/achievements\/(?<id>[0-9]+)/ );

	if( !appidMatch )
	{
		WriteLog( 'Failed to find appid' );
		return;
	}

	const appid = Number.parseInt( appidMatch.groups.id, 10 );

	// Steam's page is a React app with a virtualized list, so wait for it to boot before we touch the DOM
	let nativeList = await WaitForNativeList();

	if( !nativeList )
	{
		WriteLog( 'Failed to find native achievements list' );
		return;
	}

	const pageData = await LoadPageData( appid );

	if( !pageData )
	{
		WriteLog( 'Failed to load page data' );
		return;
	}

	const statsLinks = CreateStatsLinks( appid, isPersonal );

	// Steam groups achievements into sets by itself, and its own filters keep working then, so only add our links
	if( pageData.hasNativeSets )
	{
		WriteLog( 'Steam already groups this game into sets' );

		const links = document.createElement( 'div' );
		links.className = 'steamdb_stats_extra_tabs steamdb_stats_extra_tabs_native';
		links.append( ...statsLinks );
		nativeList.insertAdjacentElement( 'beforebegin', links );

		// React may re-render and drop our links, put them back
		new MutationObserver( () =>
		{
			if( !links.isConnected )
			{
				FindNativeList()?.insertAdjacentElement( 'beforebegin', links );
			}
		} ).observe( document.body, { childList: true, subtree: true } );

		return;
	}

	const extraTabs = document.createElement( 'div' );
	extraTabs.className = 'steamdb_stats_extra_tabs';

	/** @type {HTMLButtonElement|null} */
	let sortButton = null;

	if( isPersonal )
	{
		sortButton = document.createElement( 'button' );

		sortButton.type = 'button';
		sortButton.className = 'btn_grey_black btn_small_thin steamdb_achievements_sort_button';

		const sortButtonText = document.createElement( 'span' );
		sortButtonText.textContent = _t( 'achievements_sort_by_time' );
		sortButton.append( sortButtonText );
		extraTabs.append( sortButton );
	}

	extraTabs.append( ...statsLinks );

	if( !isPersonal )
	{
		extraTabs.append( CreateHideEarnedButton() );
	}

	extraTabs.append( CreateFoldButton( true ) );

	// shortcut: compare view is not supported on the new page, the code paths that use these are dead
	const isCompareView = false;

	/** @type {string|null} */
	const leftAvatarUrl = null;

	/** @type {string|null} */
	const rightAvatarUrl = null;

	const applicationConfig = pageData.config;
	if( !applicationConfig.LANGUAGE )
	{
		WriteLog( 'Failed to find language' );
		return;
	}

	const params = new URLSearchParams();
	params.set( 'origin', location.origin );
	params.set( 'format', 'json' );

	params.set( 'appid', appid.toString() );

	if( applicationConfig.LANGUAGE === 'sc_schinese' )
	{
		params.set( 'language', 'schinese' );
	}
	else
	{
		params.set( 'language', applicationConfig.LANGUAGE );
	}

	// Request header field x-requested-with is not allowed
	// by Access-Control-Allow-Headers in preflight response.
	params.set( 'x_requested_with', 'SteamDB' );

	const gameAchievementsFetch = fetch( `${applicationConfig.WEBAPI_BASE_URL}IPlayerService/GetGameAchievements/v1/?${params.toString()}` )
		.then( ( response ) => response.json() );

	if( items[ 'achievements-group-updates' ] )
	{
		SendMessageToBackgroundScript( {
			contentScriptQuery: 'GetAchievementsGroups',
			appid,
		}, ( response ) =>
		{
			if( !response || !response.success || !Array.isArray( response.data ) )
			{
				gameAchievementsFetch.then( ( gameAchievements ) =>
				{
					ProcessGameAchievements( gameAchievements, [] );
				} );

				if( response?.error )
				{
					WriteLog( `GetAchievementsGroups failed to load: ${response.error}` );
				}
				else
				{
					WriteLog( 'GetAchievementsGroups failed to load' );
				}

				return;
			}

			WriteLog( 'GetAchievementsGroups loaded' );

			const dlcCapsulesPromise = FetchDlcCapsules( applicationConfig, appid, response.data );

			gameAchievementsFetch.then( ( gameAchievements ) =>
			{
				ProcessGameAchievements( gameAchievements, response.data, dlcCapsulesPromise );
			} ).catch( ( e ) => console.error( '[SteamDB]', e ) );
		} );
	}
	else
	{
		gameAchievementsFetch.then( ( gameAchievements ) =>
		{
			ProcessGameAchievements( gameAchievements, [] );
		} ).catch( ( e ) => console.error( '[SteamDB]', e ) );
	}

	/**
	 * @param {Record<string, any>} response
	 * @param {AchievementGroup[]} achievementUpdates
	 * @param {Promise<Map<number, string>>} [dlcCapsulesPromise]
	 */
	function ProcessGameAchievements( response, achievementUpdates, dlcCapsulesPromise )
	{
		if( !response || !response.response || !response.response.achievements )
		{
			return;
		}

		achievementUpdates.unshift( {
			name: document.title.match( /^Steam Community :: (?<name>.+?) :: / )?.groups.name || 'Base Game',
			achievementApiNames: [],
		} );

		/** @type {Map<string, number>} */
		const achievementInternalIdToUpdate = new Map();

		for( let updateId = 0; updateId < achievementUpdates.length; updateId++ )
		{
			const update = achievementUpdates[ updateId ];
			update.earned = 0;
			update.earnedCompare = 0;
			update.achievementData = [];
			update.earnedDetailsElement = null;

			for( const achievement of update.achievementApiNames )
			{
				achievementInternalIdToUpdate.set( achievement, updateId );
			}
		}

		/** @type {NodeListOf<HTMLElement>} */
		const oldAchievementRows = document.querySelectorAll( '.achieveRow' );

		/**
		 * @param {number} id
		 * @param {number} domId
		 * @param {ApiGameAchievement} achievement
		 * @param {PlayerAchievement} player
		 */
		const AddAchievementData = ( id, domId, achievement, player ) =>
		{
			achievement.global_unlock = Number.parseFloat( achievement.player_percent_unlocked ) / 100.0;

			/** @type {AchievementData} */
			const ach = {
				id,
				domId,
				update: achievementInternalIdToUpdate.get( achievement.internal_name ) || 0,
				achievement,
				player,
			};

			const update = achievementUpdates[ ach.update ];
			update.achievementData.push( ach );

			if( ach.player.unlock )
			{
				update.earned++;
			}

			if( ach.player.unlockCompare )
			{
				update.earnedCompare++;
			}
		};

		const dateFormatter = new Intl.DateTimeFormat( GetLanguage(), {
			dateStyle: 'medium',
			timeStyle: 'short',
		} );

		for( const [ id, achievement ] of response.response.achievements.entries() )
		{
			const user = pageData.userAchievements[ pageData.internalKeys.get( achievement.internal_name ) ];
			// Steam sends unlock_time 1 for unlocks from before it tracked dates, that is not a real date
			const unlockTimestamp = user?.unlocked && user.unlock_time > 1 ? user.unlock_time * 1000 : 0;
			let unlock = null;

			if( user?.unlocked )
			{
				// The text is not displayed for non-personal pages
				unlock = isPersonal && unlockTimestamp ? dateFormatter.format( unlockTimestamp ) : '—';
			}

			AddAchievementData( id, null, achievement, {
				unlock,
				unlockCompare: null,
				progressText: null,
				progressTextCompare: null,
				progressWidth: null,
				unlockTimestamp,
			} );
		}

		const percentFormatter = new Intl.NumberFormat( GetLanguage(), {
			style: 'percent',
			minimumFractionDigits: 1,
			maximumFractionDigits: 1,
		} );

		/**
		 * @param {string} unlock
		 * @param {number} unlockTimestamp
		 * @param {boolean} isLeftPlayer
		 */
		const CreateUnlockRow = ( unlock, unlockTimestamp, isLeftPlayer ) =>
		{
			const unlockRow = document.createElement( 'div' );
			unlockRow.className = 'steamdb_achievement_status_row';

			const text = document.createElement( 'div' );
			text.textContent = unlock;
			unlockRow.append( text );

			if( !isLeftPlayer )
			{
				text.className = 'steamdb_achievement_status_row_compare';
			}

			if( unlockTimestamp )
			{
				const relativeUnlock = document.createElement( 'div' );
				relativeUnlock.textContent = FormatRelativeTime(
					Date.now() - unlockTimestamp,
				);
				text.append( relativeUnlock );
			}

			if( isCompareView )
			{
				const avatar = document.createElement( 'img' );
				avatar.className = 'steamdb_achievement_status_avatar';
				avatar.src = isLeftPlayer ? leftAvatarUrl : rightAvatarUrl;
				unlockRow.append( avatar );
			}

			return unlockRow;
		};

		/**
		 * @param {string} progressText
		 * @param {string} progressWidth
		 * @param {boolean} isLeftPlayer
		 */
		const CreateProgressRow = ( progressText, progressWidth, isLeftPlayer = true ) =>
		{
			const progressRow = document.createElement( 'div' );
			progressRow.className = 'steamdb_achievement_status_row steamdb_achievement_status_locked';

			const progress = document.createElement( 'div' );
			progress.className = 'steamdb_achievement_progress';
			progressRow.append( progress );

			if( !isLeftPlayer )
			{
				progress.classList.add( 'steamdb_achievement_progress_compare' );
				// removing parentheses from start and end of second player progress text
				progressText = progressText.replace( /^\(/, '' ).replace( /\)$/, '' );

				// trying to get progress based on text, as right player doesn't have a bar
				const [ current, total ] = progressText.split( '/' ).map( ( val ) => val.replace( /,/g, '' ).trim() );
				progressWidth = Math.ceil( Number.parseInt( current, 10 ) / Number.parseInt( total, 10 ) * 100 ) + '%';
			}

			const info = document.createElement( 'div' );
			info.textContent = progressText;
			progress.append( info );

			const progressBar = document.createElement( 'div' );
			progressBar.className = 'steamdb_achievement_progressbar';
			info.append( progressBar );

			const progressBarInner = document.createElement( 'div' );
			progressBarInner.className = 'steamdb_achievement_progressbar_inner';
			progressBarInner.style.width = progressWidth;
			progressBar.append( progressBarInner );

			if( isCompareView )
			{
				const avatar = document.createElement( 'img' );
				avatar.className = 'steamdb_achievement_status_avatar';
				avatar.src = isLeftPlayer ? leftAvatarUrl : rightAvatarUrl;
				progressRow.append( avatar );
			}

			return progressRow;
		};

		/**
		 * @param {boolean} isLeftPlayer
		 */
		const CreateLockRow = ( isLeftPlayer ) =>
		{
			const lockRow = document.createElement( 'div' );
			lockRow.className = 'steamdb_achievement_status_row steamdb_achievement_status_locked';

			const avatar = document.createElement( 'img' );
			avatar.className = 'steamdb_achievement_status_avatar';
			avatar.src = isLeftPlayer ? leftAvatarUrl : rightAvatarUrl;
			lockRow.append( avatar );

			return lockRow;
		};

		/**
		 * @param {object} obj
		 * @param {number} obj.id
		 * @param {ApiGameAchievement} obj.achievement
		 * @param {PlayerAchievement} obj.player
		 */
		const CreateAchievementRow = ( { id, achievement, player } ) =>
		{
			const element = document.createElement( 'div' );
			element.className = 'steamdb_achievement';

			if( id < 100 )
			{
				element.style.viewTransitionName = `steamdb-achievement-${id}`;
			}

			const image = document.createElement( 'img' );
			image.src = `${applicationConfig.MEDIA_CDN_COMMUNITY_URL}images/apps/${appid}/${!isPersonal || player.unlock || !achievement.icon_gray ? achievement.icon : achievement.icon_gray}`;
			image.className = 'steamdb_achievement_image';
			element.append( image );

			const nameContainer = document.createElement( 'div' );
			element.append( nameContainer );

			const name = document.createElement( 'h3' );
			name.textContent = achievement.localized_name;
			nameContainer.append( name );

			if(
				achievement.hidden &&
				( ( !player.unlock && !isCompareView ) ||
					( !player.unlockCompare && isCompareView ) )
			)
			{
				const hiddenAch = document.createElement( 'i' );
				hiddenAch.textContent = _t( 'hidden_achievement' );

				const desc = document.createElement( 'span' );
				desc.textContent = achievement.localized_desc;

				const descSpoiler = document.createElement( 'h5' );
				descSpoiler.append( hiddenAch );
				descSpoiler.append( desc );
				nameContainer.append( descSpoiler );

				if( spoilerAchievements )
				{
					desc.classList.add( 'steamdb_achievement_spoiler' );

					if( isPersonal )
					{
						image.classList.add( 'steamdb_achievement_spoiler' );
						name.classList.add( 'steamdb_achievement_spoiler' );
					}
				}
			}
			else
			{
				const desc = document.createElement( 'h5' );
				desc.textContent = achievement.localized_desc;
				nameContainer.append( desc );
			}

			if( !isPersonal )
			{
				const unlock = document.createElement( 'div' );
				unlock.className = 'steamdb_achievement_unlock_global';
				unlock.textContent = percentFormatter.format( achievement.global_unlock );
				element.append( unlock );

				const checkmark = document.createElement( 'div' );
				checkmark.className = 'steamdb_achievement_checkmark';
				element.prepend( checkmark );

				if( player.unlock )
				{
					element.classList.add( 'steamdb_earned_achievement' );

					checkmark.innerHTML = `
						<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36">
							<path d="M31.09 4.38L13 22.46L5.41 14.88L1.88 18.41L13 29.54L34.62 7.91L31.09 4.38Z"/>
						</svg>
					`;

					if( achievement.global_unlock < 0.1 )
					{
						image.classList.add( 'steamdb_achievement_image_glow' );
					}
				}

				element.classList.add( 'steamdb_achievement_global_progress_overlay' );
				element.style.setProperty( '--steamdb-progress', `${Math.round( achievement.global_unlock * 100 )}%` );

				return element;
			}

			if( showGlobalUnlock )
			{
				const globalUnlock = document.createElement( 'h6' );
				globalUnlock.textContent = _t( 'achievement_global_unlock', [ percentFormatter.format( achievement.global_unlock ) ] );
				nameContainer.append( globalUnlock );
			}

			const status = document.createElement( 'div' );
			status.className = 'steamdb_achievement_status';

			if( player.unlock )
			{
				const unlockRow = CreateUnlockRow(
					player.unlock,
					player.unlockTimestamp,
					true,
				);
				status.append( unlockRow );
			}
			else if( player.progressText )
			{
				const progressRow = CreateProgressRow( player.progressText, player.progressWidth, true );
				status.append( progressRow );
			}
			else if( isCompareView )
			{
				const locked = CreateLockRow( true );
				status.append( locked );
			}

			if( player.unlockCompare )
			{
				const unlockRow = CreateUnlockRow(
					player.unlockCompare,
					null,
					false,
				);
				status.append( unlockRow );
			}
			else if( player.progressTextCompare )
			{
				const progressRow = CreateProgressRow( player.progressTextCompare, null, false );
				status.append( progressRow );
			}
			else if( isCompareView )
			{
				const locked = CreateLockRow( false );
				status.append( locked );
			}

			if( achievement.global_unlock < 0.1 )
			{
				image.classList.add( 'steamdb_achievement_image_glow' );
			}

			element.append( status );

			if( isCompareView )
			{
				const imageCompare = document.createElement( 'img' );
				imageCompare.src = `${applicationConfig.MEDIA_CDN_COMMUNITY_URL}images/apps/${appid}/${player.unlockCompare || !achievement.icon_gray ? achievement.icon : achievement.icon_gray}`;
				imageCompare.className = 'steamdb_achievement_image steamdb_achievement_image_compare';
				element.append( imageCompare );
			}

			return element;
		};

		let counter = 0;
		const newContainer = document.createElement( 'div' );
		newContainer.className = 'steamdb_achievements_container';

		const searchField = document.createElement( 'input' );
		searchField.name = 'achievements-search';
		searchField.maxLength = 255;
		searchField.type = 'search';
		searchField.placeholder = _t( 'search' );
		searchField.setAttribute( 'accesskey', '/' );

		const searchFieldContainer = document.createElement( 'div' );
		searchFieldContainer.className = 'steamdb_achievement_search';
		searchFieldContainer.append( searchField );
		newContainer.append( searchFieldContainer );

		searchField.addEventListener( 'input', function()
		{
			const searchVal = this.value.trim().toUpperCase();

			/** @type {NodeListOf<HTMLElement>} */
			const achievementGroups = document.querySelectorAll( '.steamdb_achievements_group' );

			StartViewTransition( () =>
			{
				if( searchVal.length === 0 )
				{
					for( const group of achievementGroups )
					{
						/** @type {NodeListOf<HTMLElement>} */
						const achievementElements = group.querySelectorAll( '.steamdb_achievement' );

						for( const achievement of achievementElements )
						{
							achievement.hidden = false;
						}

						group.hidden = false;
					}

					return;
				}

				for( const group of achievementGroups )
				{
					let count = 0;

					/** @type {NodeListOf<HTMLElement>} */
					const achievementElements = group.querySelectorAll( '.steamdb_achievement' );

					for( const achievement of achievementElements )
					{
						const title = achievement.querySelector( 'h3' ).textContent;
						const description = achievement.querySelector( 'h5' ).textContent;
						const found = title.toUpperCase().includes( searchVal ) || description.toUpperCase().includes( searchVal );
						achievement.hidden = !found;

						if( found )
						{
							count++;
						}
					}

					group.hidden = count === 0;
				}
			} );
		} );

		document.addEventListener( 'keydown', ( e ) =>
		{
			if( e.ctrlKey || e.metaKey )
			{
				return;
			}

			if( e.target instanceof Element && [ 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON' ].includes( e.target.tagName ) )
			{
				return;
			}

			if( e.code === 'Slash' || e.code === 'KeyS' || e.key === '/' || e.key === 's' )
			{
				e.preventDefault();
				searchField.focus();
			}
		} );

		/**
		 * @param {number} earned
		 * @param {number} total
		 * @param {boolean} isLeftPlayer
		 */
		const CreateProgressSummary = ( earned, total, isLeftPlayer = true ) =>
		{
			const percentage = earned / total;
			const progress = document.createElement( 'div' );
			progress.className = 'steamdb_achievement_progress';
			if( !isLeftPlayer )
			{
				progress.classList.add( 'steamdb_achievement_progress_compare' );
			}

			const info = document.createElement( 'div' );
			info.className = 'steamdb_achievement_progress_info';
			info.textContent = `${earned} / ${total} (${percentFormatter.format( percentage )})`;

			const progressBar = document.createElement( 'div' );
			progressBar.className = 'steamdb_achievement_progressbar';

			const progressBarInner = document.createElement( 'div' );
			progressBarInner.className = 'steamdb_achievement_progressbar_inner';
			progressBarInner.style.width = Math.round( percentage * 100 ) + '%';
			progressBar.append( progressBarInner );

			info.append( progressBar );
			progress.append( info );

			if( isCompareView )
			{
				const avatar = document.createElement( 'img' );
				avatar.className = 'steamdb_achievement_progress_avatar';
				avatar.src = isLeftPlayer ? leftAvatarUrl : rightAvatarUrl;
				progress.append( avatar );
			}

			return progress;
		};

		for( let updateId = 0; updateId < achievementUpdates.length; updateId++ )
		{
			const update = achievementUpdates[ updateId ];

			if( update.achievementData.length === 0 )
			{
				continue;
			}

			const gameGroup = document.createElement( 'div' );
			gameGroup.className = 'steamdb_achievements_group';
			newContainer.append( gameGroup );

			{
				const summary = document.createElement( 'div' );
				summary.className = 'steamdb_achievements_title';
				gameGroup.append( summary );

				const dlcAppId = update.dlcAppId || appid;
				const logoAppId = update.logoAppId || dlcAppId;

				const summaryGameLogo = document.createElement( 'a' );
				summaryGameLogo.className = 'steamdb_achievements_game_logo_contain';
				summaryGameLogo.href = `https://store.steampowered.com/app/${dlcAppId}`;
				summary.append( summaryGameLogo );

				const summaryGameLogoImg = document.createElement( 'img' );
				summaryGameLogoImg.className = 'steamdb_achievements_game_logo';
				summaryGameLogoImg.src = pageData.capsuleUrl;
				summaryGameLogo.append( summaryGameLogoImg );

				if( updateId === 0 )
				{
					summaryGameLogo.style.viewTransitionName = 'steamdb-gamelogo';
				}
				else if( logoAppId !== appid )
				{
					summaryGameLogoImg.dataset.appid = logoAppId.toString();
				}

				const summaryName = document.createElement( 'div' );
				summaryName.className = 'steamdb_achievements_game_name';
				summaryName.textContent = update.dlcAppName || update.name || 'Update';

				if( update.dlcAppName && update.name )
				{
					const summaryName2 = document.createElement( 'span' );
					summaryName2.className = 'steamdb_achievements_update_name';
					summaryName2.textContent = ` — ${update.name}`;
					summaryName.append( summaryName2 );
				}

				if( update.earned === update.achievementData.length )
				{
					const completedImage = document.createElement( 'img' );
					completedImage.className = 'steamdb_completed_achievements_icon';
					completedImage.src = GetLocalResource( 'icons/achievements_completed.svg' );

					summaryGameLogo.append( completedImage );
				}

				const summaryText = document.createElement( 'div' );
				summaryText.className = 'steamdb_achievements_name_container';
				summaryText.append( summaryName );
				summary.append( summaryText );

				{
					const progress = CreateProgressSummary( update.earned, update.achievementData.length, true );
					summaryText.append( progress );
				}

				if( isCompareView )
				{
					const progress = CreateProgressSummary( update.earnedCompare, update.achievementData.length, false );
					summaryText.append( progress );
				}

				summary.append( CreateFoldButton() );
			}

			if( isPersonal )
			{
				const lockedAchievementsDetails = document.createElement( 'details' );
				const unlockedAchievementsDetails = document.createElement( 'details' );

				unlockedAchievementsDetails.id = `steamdb_ach_details_${appid}_${counter++}`;
				lockedAchievementsDetails.id = `steamdb_ach_details_${appid}_${counter++}`;

				lockedAchievementsDetails.addEventListener( 'toggle', OnToggleDetails );
				unlockedAchievementsDetails.addEventListener( 'toggle', OnToggleDetails );

				update.earnedDetailsElement = unlockedAchievementsDetails;

				{
					const unlockedAchievementsSummary = document.createElement( 'summary' );
					unlockedAchievementsSummary.textContent = _t( 'achievements_unlocked_count', [ update.earned.toString() ] );
					unlockedAchievementsDetails.className = 'steamdb_achievements_list';
					unlockedAchievementsDetails.open = !IsSessionStorageSet( unlockedAchievementsDetails.id );
					unlockedAchievementsDetails.append( unlockedAchievementsSummary );

					const lockedAchievementsSummary = document.createElement( 'summary' );
					lockedAchievementsSummary.textContent = _t( 'achievements_locked_count', [ ( update.achievementData.length - update.earned ).toString() ] );
					lockedAchievementsDetails.className = 'steamdb_achievements_list';
					lockedAchievementsDetails.open = !IsSessionStorageSet( lockedAchievementsDetails.id );
					lockedAchievementsDetails.append( lockedAchievementsSummary );
				}

				// Sort by unlock state, global unlock percentage, id
				update.achievementData.sort( ( a, b ) =>
				{
					const aUnlocked = !!a.player.unlock;
					const bUnlocked = !!b.player.unlock;

					if( aUnlocked !== bUnlocked )
					{
						return bUnlocked ? 1 : -1;
					}

					if( b.achievement.player_percent_unlocked === a.achievement.player_percent_unlocked )
					{
						return a.id - b.id;
					}

					return b.achievement.global_unlock > a.achievement.global_unlock ? 1 : -1;
				} );

				for( const achievement of update.achievementData )
				{
					if( achievement.update !== updateId )
					{
						continue;
					}

					const element = CreateAchievementRow( achievement );

					if( achievement.player.unlock )
					{
						unlockedAchievementsDetails.append( element );
					}
					else
					{
						lockedAchievementsDetails.append( element );
					}
				}

				if( unlockedAchievementsDetails.childElementCount > 1 )
				{
					gameGroup.append( unlockedAchievementsDetails );
				}

				if( lockedAchievementsDetails.childElementCount > 1 )
				{
					gameGroup.append( lockedAchievementsDetails );
				}
			}
			else
			{
				const globalAchievementsContainer = document.createElement( 'details' );
				globalAchievementsContainer.open = true;

				const globalAchievementsSummary = document.createElement( 'summary' );
				globalAchievementsSummary.setAttribute( 'hidden', 'true' );
				globalAchievementsContainer.append( globalAchievementsSummary );

				// Sort by global unlock rate
				update.achievementData.sort( ( a, b ) =>
				{
					if( b.achievement.player_percent_unlocked === a.achievement.player_percent_unlocked )
					{
						return a.id - b.id;
					}

					return b.achievement.global_unlock > a.achievement.global_unlock ? 1 : -1;
				} );

				for( const achievement of update.achievementData )
				{
					if( achievement.update !== updateId )
					{
						continue;
					}

					const element = CreateAchievementRow( achievement );
					globalAchievementsContainer.append( element );
				}

				if( globalAchievementsContainer.childElementCount > 0 )
				{
					gameGroup.append( globalAchievementsContainer );
				}
			}
		}

		if( achievementUpdates.length > 1 )
		{
			const disclaimer = document.createElement( 'div' );
			disclaimer.className = 'steamdb_achievement_groups_disclaimer';

			let image = document.createElement( 'img' );
			image.src = GetLocalResource( 'icons/white.svg' );
			disclaimer.append( image );

			disclaimer.append( document.createTextNode( ' × ' ) );

			image = document.createElement( 'img' );
			image.src = GetLocalResource( 'icons/steamhunters.svg' );
			disclaimer.append( image );

			const text = document.createElement( 'a' );
			text.href = `https://steamhunters.com/apps/${appid}/achievements?utm_source=SteamDB`;
			text.textContent = _t( 'achievements_groups_by_steamhunters' );
			disclaimer.append( text );

			newContainer.append( disclaimer );
		}

		const ReplaceAchievements = () =>
		{
			// React can re-render the page after boot, which leaves the element we found earlier detached
			nativeList = FindNativeList() || nativeList;

			searchFieldContainer.append( extraTabs );
			nativeList.insertAdjacentElement( 'beforebegin', newContainer );
			nativeList.style.setProperty( 'display', 'none', 'important' );

			if( !isPersonal )
			{
				const container = document.getElementById( 'mainContents' ) || newContainer;
				container.classList.add( 'steamdb_global_achievements_page' );

				if( IsSessionStorageSet( 'steamdb_ach_hide_earned' ) )
				{
					container.classList.add( 'steamdb_hide_earned_achievements' );
				}
			}

			// Steam's own filter bar only controls its (now hidden) list: hide the topmost element that does not hold the list
			/** @type {Element|null} */
			let bar = document.querySelector( '[role="switch"]' );

			while( bar && bar.parentElement && !bar.parentElement.contains( nativeList ) )
			{
				bar = bar.parentElement;
			}

			/** @type {HTMLElement|null} */ ( bar )?.style.setProperty( 'display', 'none', 'important' );

			// React may re-render and drop our container, put it back
			new MutationObserver( () =>
			{
				if( newContainer.isConnected )
				{
					return;
				}

				const list = FindNativeList();

				if( list )
				{
					nativeList = list;
					list.insertAdjacentElement( 'beforebegin', newContainer );
					list.style.setProperty( 'display', 'none', 'important' );
				}
			} ).observe( document.body, { childList: true, subtree: true } );

			if( dlcCapsulesPromise )
			{
				dlcCapsulesPromise.then( ( images ) =>
				{
					for( const [ dlcAppId, url ] of images )
					{
						/** @type {NodeListOf<HTMLImageElement>} */
						const imageTags = document.querySelectorAll( `.steamdb_achievements_game_logo[data-appid="${dlcAppId}"]` );

						for( const image of imageTags )
						{
							image.src = url;
						}
					}
				} ).catch( ( e ) => console.error( '[SteamDB]', e ) );
			}

			// As we are completely redrawing the achievement list, sorting added by
			// Augmented Steam won't work it, hide their sorting to prevent user confusion
			document.querySelector( '.es-sortbox' )?.setAttribute( 'hidden', 'true' );
		};

		StartViewTransition( ReplaceAchievements );

		if( sortButton )
		{
			HookSortButton( sortButton, achievementUpdates, CreateAchievementRow );
		}
	}
}

/**
 * @param {ApplicationConfig} applicationConfig
 * @param {number} appid
 * @param {AchievementGroup[]} achievementUpdates
 */
async function FetchDlcCapsules( applicationConfig, appid, achievementUpdates )
{
	const dlcAppIds = [];

	/** @type {Set<number>} */
	const uniqueAppIds = new Set();

	/** @type {Map<number, string>} */
	const images = new Map();

	for( const update of achievementUpdates )
	{
		const dlcAppId = update.dlcAppId;
		const logoAppId = update.logoAppId || dlcAppId;

		if( logoAppId && logoAppId !== appid && !uniqueAppIds.has( logoAppId ) )
		{
			uniqueAppIds.add( logoAppId );

			const knownCapsule = SessionStorageGet( `steamdb_capsule_${logoAppId}` );

			if( knownCapsule )
			{
				images.set( logoAppId, knownCapsule );
				continue;
			}

			dlcAppIds.push( {
				appid: logoAppId
			} );
		}
	}

	if( dlcAppIds.length === 0 )
	{
		return Promise.resolve( images );
	}

	const request = {
		ids: dlcAppIds,
		context:
		{
			language: applicationConfig.LANGUAGE,
			country_code: applicationConfig.COUNTRY,
			steam_realm: applicationConfig.EREALM,
		},
		data_request:
		{
			include_assets: true
		}
	};

	const params = new URLSearchParams();
	params.set( 'origin', location.origin );
	params.set( 'format', 'json' );

	params.set( 'input_json', JSON.stringify( request ) );

	// Request header field x-requested-with is not allowed
	// by Access-Control-Allow-Headers in preflight response.
	params.set( 'x_requested_with', 'SteamDB' );

	const assetsToTry = [
		'small_capsule',
		'main_capsule',
		'header',
	];

	const itemsFetch = await fetch( `${applicationConfig.WEBAPI_BASE_URL}IStoreBrowseService/GetItems/v1/?${params.toString()}` );
	const response = await itemsFetch.json();

	if( !response || !response.response || !response.response.store_items )
	{
		return images;
	}

	for( const item of response.response.store_items )
	{
		if( !item.assets )
		{
			continue;
		}

		for( const assetKey of assetsToTry )
		{
			if( item.assets[ assetKey ] )
			{
				// eslint-disable-next-line no-template-curly-in-string
				const name = item.assets.asset_url_format.replace( '${FILENAME}', item.assets[ assetKey ] );
				const url = `${applicationConfig.STORE_ITEM_BASE_URL}${name}`;
				images.set( item.appid, url );

				SessionStorageSet( `steamdb_capsule_${item.appid}`, url );

				break;
			}
		}
	}

	WriteLog( 'Loaded', images.size, 'capsules' );

	return images;
}

/**
 * @typedef {{WEBAPI_BASE_URL: string, MEDIA_CDN_COMMUNITY_URL?: string, LANGUAGE?: string, STORE_ITEM_BASE_URL?: string, COUNTRY?: string, EREALM?: string}} ApplicationConfig
 */

/**
 * @param {number} appid
 * @param {boolean} isPersonal
 * @returns {HTMLAnchorElement[]}
 */
function CreateStatsLinks( appid, isPersonal )
{
	/** @type {HTMLAnchorElement[]} */
	const links = [];

	// Steam Hunters link
	const steamID = location.pathname.match( /^\/(?<url>(?:id|profiles)\/(?:[^\s/]+))\/?/ );

	if( steamID || !isPersonal )
	{
		const link = document.createElement( 'a' );
		link.dataset.tooltipText = _t( 'view_on_steam_hunters' );

		if( steamID )
		{
			link.href = `https://steamhunters.com/${steamID.groups.url}/apps/${appid}/achievements?utm_source=SteamDB`;
		}
		else
		{
			link.href = `https://steamhunters.com/apps/${appid}/achievements?utm_source=SteamDB`;
		}

		const image = document.createElement( 'img' );
		image.className = 'steamdb_stats_tab_icon';
		image.src = GetLocalResource( 'icons/steamhunters.svg' );
		link.append( image );

		links.push( link );
	}

	// SteamDB link
	{
		const link = document.createElement( 'a' );
		link.href = `${GetHomepage()}app/${appid}/stats/`;
		link.dataset.tooltipText = _t( 'view_on_steamdb' );

		const image = document.createElement( 'img' );
		image.className = 'steamdb_stats_tab_icon';
		image.src = GetLocalResource( 'icons/white.svg' );

		link.append( image );
		links.push( link );
	}

	return links;
}

/**
 * @returns {HTMLElement|null}
 */
function FindNativeList()
{
	/** @type {HTMLElement|null} */
	let list = document.querySelector( '[data-tableindex]' )?.parentElement;

	// The virtualized list wrapper: plain (non-hashed) "Panel" class + position: relative
	while( list && !( list.classList.contains( 'Panel' ) && list.style.position === 'relative' ) )
	{
		list = list.parentElement;
	}

	return list;
}

/**
 * Resolves when Steam's own script is done with the server rendered page, so that
 * our DOM changes are not wiped (or cause a hydration error) by React booting.
 * @returns {Promise<HTMLElement|null>}
 */
function WaitForNativeList()
{
	return new Promise( ( resolve ) =>
	{
		const start = Date.now();

		const check = () =>
		{
			const list = FindNativeList();

			// Steam removes the server rendered data element after it has booted
			if( list && ( !document.getElementById( 'valve-ssr-data' ) || Date.now() - start > 5000 ) )
			{
				// shortcut: fixed settle delay so React finished hydrating, there is no signal for it
				setTimeout( () => resolve( list ), 1500 );
			}
			else if( Date.now() - start > 15000 )
			{
				resolve( null );
			}
			else
			{
				setTimeout( check, 100 );
			}
		};

		check();
	} );
}

/**
 * @typedef {object} PageData
 * @property {ApplicationConfig} config
 * @property {boolean} hasNativeSets
 * @property {string} capsuleUrl
 * @property {Map<string, number>} internalKeys - achievement api name to Steam's internal key
 * @property {Record<number, {unlocked: boolean, unlock_time?: number}>} userAchievements
 */

/**
 * The page's own script removes the server rendered data after boot, so request the page again to read it.
 * @param {number} appid
 * @returns {Promise<PageData|null>}
 */
async function LoadPageData( appid )
{
	const response = await fetch( location.href, { headers: { Accept: 'text/html' } } );
	const doc = new DOMParser().parseFromString( await response.text(), 'text/html' );
	const dataElement = doc.getElementById( 'valve-ssr-data' );

	if( !dataElement )
	{
		return null;
	}

	const ssr = JSON.parse( dataElement.textContent );
	const queries = JSON.parse( ssr.renderContext.queryData ).queries;

	const find = ( /** @type {string} */ kind ) => queries.find( ( /** @type {any} */ q ) =>
		q.queryKey[ 0 ] === 'achievements' && q.queryKey[ 1 ] === appid && q.queryKey[ 2 ] === kind
	)?.state?.data;

	const schema = find( 'schema_v2' );

	if( !schema || !schema.groups )
	{
		return null;
	}

	/** @type {ApplicationConfig} */
	const config = { ...ssr.Config };

	/** @type {Map<string, number>} */
	const internalKeys = new Map();

	for( const group of schema.groups )
	{
		for( const achievement of group.achievements )
		{
			internalKeys.set( achievement.api_name, achievement.internal_key );
		}
	}

	// Newer apps have hashed asset paths, the store item data has the real one
	const assets = queries.find( ( /** @type {any} */ q ) => q.queryKey[ 0 ] === 'StoreItem' && q.queryKey[ 2 ] === 'include_assets_without_overrides' )?.state?.data;
	let capsuleUrl = `${config.STORE_ITEM_BASE_URL}steam/apps/${appid}/header.jpg`;

	if( assets?.header && assets.asset_url_format )
	{
		// eslint-disable-next-line no-template-curly-in-string
		capsuleUrl = config.STORE_ITEM_BASE_URL + assets.asset_url_format.replace( '${FILENAME}', assets.header );
	}

	return {
		config,
		capsuleUrl,
		hasNativeSets: schema.groups.some( ( /** @type {any} */ g ) => g.id !== 0 && g.achievements.length > 0 ),
		internalKeys,
		userAchievements: find( 'user_achievements' )?.achievements || {},
	};
}

const relativeDateFormatter = new Intl.RelativeTimeFormat( GetLanguage(), { numeric: 'auto' } );

/**
 * @param {number} ms
 */
function FormatRelativeTime( ms )
{
	const sec = ms / 1000;
	const min = Math.round( sec / 60 );
	const hr = Math.round( min / 60 );
	const day = Math.round( hr / 24 );
	const month = Math.round( day / 30 );
	const year = Math.round( month / 12 );

	if( min < 60 )
	{
		return relativeDateFormatter.format( -min, 'minute' );
	}
	else if( hr < 24 )
	{
		return relativeDateFormatter.format( -hr, 'hour' );
	}
	else if( day < 30 )
	{
		return relativeDateFormatter.format( -day, 'day' );
	}
	else if( month < 18 )
	{
		return relativeDateFormatter.format( -month, 'month' );
	}

	return relativeDateFormatter.format( -year, 'year' );
}

/**
 * @param {HTMLButtonElement} sortButton
 * @param {AchievementGroup[]} achievementUpdates
 * @param {(data: AchievementData) => HTMLDivElement} CreateAchievementRow
 */
function HookSortButton( sortButton, achievementUpdates, CreateAchievementRow )
{
	sortButton.addEventListener( 'click', ( /** @type {MouseEvent} */ e ) =>
	{
		e.preventDefault();

		// Redraw earned achievements blocks with new sorting
		StartViewTransition( () =>
		{
			sortButton.remove();

			for( const update of achievementUpdates )
			{
				if( !update.earnedDetailsElement )
				{
					continue;
				}

				while( update.earnedDetailsElement.lastElementChild.tagName !== 'SUMMARY' )
				{
					update.earnedDetailsElement.lastElementChild.remove();
				}

				const unlocked = update.achievementData
					.filter( ( a ) => a.player.unlock )
					.sort( ( a, b ) => a.player.unlockTimestamp === b.player.unlockTimestamp ?
						a.id - b.id :
						b.player.unlockTimestamp - a.player.unlockTimestamp );

				for( const achievement of unlocked )
				{
					update.earnedDetailsElement.append( CreateAchievementRow( achievement ) );
				}
			}
		} );
	}, { once: true } );
}

/**
 * @param {MouseEvent} e
 * @param {HTMLElement|undefined} parent
 */
function ToggleDetailsElements( e, parent )
{
	e.preventDefault();

	if( !parent )
	{
		return;
	}

	const elements = parent.querySelectorAll( 'details' );
	let state = true;

	// Figure out if any of the elements are currently open
	// If at least one is open, we will close all of them
	for( const el of elements )
	{
		if( el.open )
		{
			state = false;
			break;
		}
	}

	for( const el of elements )
	{
		el.open = state;
	}
}

/**
 * @param {MouseEvent} e
 */
function OnToggleAllGamesClick( e )
{
	e.preventDefault();

	ToggleDetailsElements( e, document.querySelector( '.steamdb_achievements_container' ) );
}

/**
 * @this {HTMLButtonElement}
 * @param {MouseEvent} e
 */
function OnToggleGameClick( e )
{
	e.preventDefault();

	ToggleDetailsElements( e, this.closest( '.steamdb_achievements_group' ) );
}

/**
 * @param {boolean} isRoot
 */
function CreateFoldButton( isRoot = false )
{
	const btn = document.createElement( 'button' );
	btn.type = 'button';
	btn.className = 'steamdb_fold_button';
	btn.addEventListener( 'click', isRoot ? OnToggleAllGamesClick : OnToggleGameClick );

	// https://lucide.dev/icons/fold-vertical
	btn.innerHTML = `
	<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<path d="M12 22v-6"/>
		<path d="M12 8V2"/>
		<path d="M4 12H2"/>
		<path d="M10 12H8"/>
		<path d="M16 12h-2"/>
		<path d="M22 12h-2"/>
		<path d="m15 19-3-3-3 3"/>
		<path d="m15 5-3 3-3-3"/>
	</svg>`;

	return btn;
}

/**
 * @param {MouseEvent} e
 */
function OnToggleEarnedClick( e )
{
	e.preventDefault();

	const container = document.getElementById( 'mainContents' );
	const state = container.classList.contains( 'steamdb_hide_earned_achievements' );

	const ToggleEarned = () =>
	{
		container.classList.toggle( 'steamdb_hide_earned_achievements', !state );
	};

	StartViewTransition( ToggleEarned );

	SessionStorageToggle( 'steamdb_ach_hide_earned', state );
}

function CreateHideEarnedButton()
{
	const btn = document.createElement( 'button' );
	btn.type = 'button';
	btn.className = 'steamdb_done_button';
	btn.addEventListener( 'click', OnToggleEarnedClick );

	// https://lucide.dev/icons/check-check
	btn.innerHTML = `
		<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<path d="M18 6 7 17l-5-5"/>
			<path d="m22 10-7.5 7.5L13 16"/>
		</svg>
	`;

	return btn;
}

/**
 * @param {string} key
 */
function SessionStorageGet( key )
{
	try
	{
		return sessionStorage.getItem( key );
	}
	catch
	{
		return null;
	}
}

/**
 * @param {string} key
 */
function IsSessionStorageSet( key )
{
	return !!SessionStorageGet( key );
}

/**
 * @param {string} key
 * @param {string} value
 */
function SessionStorageSet( key, value )
{
	try
	{
		sessionStorage.setItem( key, value );
	}
	catch
	{
		//
	}
}

/**
 * @param {string} key
 * @param {boolean} state
 */
function SessionStorageToggle( key, state )
{
	try
	{
		if( state )
		{
			sessionStorage.removeItem( key );
		}
		else
		{
			sessionStorage.setItem( key, '1' );
		}
	}
	catch
	{
		//
	}
}

/**
 * @this {HTMLDetailsElement}
 */
function OnToggleDetails()
{
	SessionStorageToggle( this.id, this.open );
}

/**
 * @param {ViewTransitionUpdateCallback} callback
 */
function StartViewTransition( callback )
{
	if( document.startViewTransition )
	{
		document.startViewTransition( () =>
		{
			try
			{
				callback();
			}
			catch( e )
			{
				console.error( '[SteamDB]', e );
			}
		} );
	}
	else
	{
		callback();
	}
}


/* ===== scripts/community/achievements_global.js ===== */
/* global DoAchievements */

'use strict';

DoAchievements( false );


} },
    { matches: ["https://steamcommunity.com/tradeoffer/*"], exclude_matches: ["https://steamcommunity.com/tradeoffer/*/confirm*"], run_at: "document_idle", all_frames: false, css: [],
      js: function entry21() {
"use strict";
/* ===== scripts/community/tradeoffer.js ===== */
'use strict';

GetOption( {
	'enhancement-tradeoffer-url-items': true,
	'enhancement-tradeoffer-no-gift-confirm': null,
}, ( items ) =>
{
	const element = document.createElement( 'script' );

	if( items[ 'enhancement-tradeoffer-no-gift-confirm' ] )
	{
		element.dataset.noGiftConfirm = 'true';
	}

	if( items[ 'enhancement-tradeoffer-url-items' ] )
	{
		element.dataset.urlItemSupport = 'true';
	}

	element.id = 'steamdb_tradeoffer';
	element.type = 'text/javascript';
	element.textContent = INJECTED[ 'scripts/community/tradeoffer_injected.js' ];

	document.head.appendChild( element );
} );


} },
    { matches: ["https://steamcommunity.com/id/*/recommended/*","https://steamcommunity.com/profiles/*/recommended/*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: ["styles/community.css"],
      js: function entry22() {
"use strict";
/* ===== scripts/community/profile_recommended.js ===== */
'use strict';

GetOption( { 'button-gamehub': true }, ( items ) =>
{
	if( !items[ 'button-gamehub' ] )
	{
		return;
	}

	const container = document.querySelector( '.review_app_actions' );

	if( !container )
	{
		return;
	}

	// image
	const image = document.createElement( 'img' );
	image.className = 'toolsIcon steamdb_ogg_icon';
	image.src = GetLocalResource( 'icons/white.svg' );

	// link
	const link = document.createElement( 'a' );
	link.className = 'general_btn panel_btn';
	link.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/';
	link.appendChild( image );
	link.appendChild( document.createTextNode( _t( 'view_on_steamdb' ) ) );

	container.insertBefore( link, null );
} );


} },
    { matches: ["https://steamcommunity.com/id/*/badges*","https://steamcommunity.com/profiles/*/badges*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: ["styles/community.css"],
      js: function entry23() {
"use strict";
/* ===== scripts/community/profile_badges.js ===== */
'use strict';

const progressInfo = document.querySelectorAll( '.badge_title_stats_drops .progress_info_bold' );

if( progressInfo.length > 0 )
{
	let apps = 0;
	let drops = 0;
	let match;

	for( let i = 0; i < progressInfo.length; i++ )
	{
		match = progressInfo[ i ].textContent.match( /(?<number>[0-9]+)/ );

		if( match )
		{
			match = Number.parseInt( match.groups.number, 10 ) || 0;

			if( match > 0 )
			{
				apps++;
				drops += match;
			}
		}
	}

	if( apps > 0 )
	{
		const container = document.querySelector( '.badge_details_set_favorite' );

		if( container )
		{
			const hasPages = document.querySelector( '.pageLinks' );

			let text = document.createElement( 'span' );
			text.className = 'steamdb_drops_remaining';
			text.appendChild( document.createTextNode( _t( hasPages ? 'badges_idle_apps_on_this_page' : 'badges_idle_apps', [ apps.toString() ] ) ) );
			container.prepend( text );
			container.prepend( document.createTextNode( ' ' ) );

			text = document.createElement( 'span' );
			text.className = 'steamdb_drops_remaining';
			text.appendChild( document.createTextNode( _t( hasPages ? 'badges_idle_drops_on_this_page' : 'badges_idle_drops', [ drops.toString() ] ) ) );
			container.prepend( text );
		}
	}
}
else
{
	GetOption( { 'button-gamecards': true }, ( items ) =>
	{
		if( !items[ 'button-gamecards' ] )
		{
			return;
		}

		const profileTexture = document.querySelector( '.profile_small_header_texture' );

		if( !profileTexture )
		{
			return;
		}

		const badgeUrl = location.pathname.match( /\/badges\/([0-9]+)/ );

		if( !badgeUrl )
		{
			return;
		}

		const badgeid = Number.parseInt( badgeUrl[ 1 ], 10 );

		const container = document.createElement( 'div' );
		container.className = 'profile_small_header_additional steamdb';

		const image = document.createElement( 'img' );
		image.className = 'ico16';
		image.src = GetLocalResource( 'icons/white.svg' );

		const span = document.createElement( 'span' );
		span.dataset.tooltipText = _t( 'view_on_steamdb' );
		span.appendChild( image );

		const link = document.createElement( 'a' );
		link.className = 'btnv6_blue_hoverfade btn_medium btn_steamdb';
		link.href = GetHomepage() + 'badge/' + badgeid + '/';
		link.appendChild( span );

		container.insertBefore( link, container.firstChild );

		profileTexture.appendChild( container );
	} );
}


} },
    { matches: ["https://steamcommunity.com/id/*/gamecards/*","https://steamcommunity.com/profiles/*/gamecards/*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: ["styles/community.css"],
      js: function entry24() {
"use strict";
/* ===== scripts/community/profile_gamecards.js ===== */
'use strict';

MoveMultiBuyButton();

GetOption( { 'button-gamecards': true }, ( items ) =>
{
	if( !items[ 'button-gamecards' ] )
	{
		return;
	}

	const profileTexture = document.querySelector( '.profile_small_header_texture' );

	if( !profileTexture )
	{
		return;
	}

	// Container
	const container = document.createElement( 'div' );
	container.className = 'profile_small_header_additional steamdb';

	// Store button
	let span = document.createElement( 'span' );
	span.appendChild( document.createTextNode( _t( 'store_page' ) ) );

	let link = document.createElement( 'a' );
	link.className = 'btnv6_blue_hoverfade btn_medium';
	link.href = 'https://store.steampowered.com/app/' + GetCurrentAppID() + '/';
	link.appendChild( span );

	container.insertBefore( link, container.firstChild );

	// SteamDB button
	const image = document.createElement( 'img' );
	image.className = 'ico16';
	image.src = GetLocalResource( 'icons/white.svg' );

	span = document.createElement( 'span' );
	span.dataset.tooltipText = _t( 'view_on_steamdb' );
	span.appendChild( image );

	link = document.createElement( 'a' );
	link.className = 'btnv6_blue_hoverfade btn_medium btn_steamdb';
	link.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/communityitems/';
	link.appendChild( span );

	container.insertBefore( link, container.firstChild );
	container.insertBefore( document.createTextNode( ' ' ), link.nextSibling );

	// Add to the page
	profileTexture.appendChild( container );
} );

function MoveMultiBuyButton()
{
	/** @type {NodeListOf<HTMLAnchorElement>} */
	const links = document.querySelectorAll( '.gamecards_inventorylink a' );

	for( const element of links )
	{
		const link = new URL( element.href );

		// Fix Valve incorrectly using CDN in the link
		if( link.host.endsWith( '.steamstatic.com' ) )
		{
			link.host = window.location.host;
			element.href = link.toString();
		}

		if( link.pathname === '/market/multibuy' )
		{
			// Add return to link to automatically return to the badge page after multi buying the cards
			const params = new URLSearchParams( link.search );
			params.set( 'steamdb_return_to', window.location.href );

			link.search = params.toString();
			element.href = link.toString();

			// Move the buy button up top
			const topLinks = document.querySelector( '.badge_detail_tasks .gamecards_inventorylink' );

			if( topLinks )
			{
				topLinks.append( element );
				topLinks.append( document.createTextNode( ' ' ) );

				// Some languages will overflow the buttons so we have to correct the spacing
				topLinks.classList.add( 'steamdb_gamecards_inventorylink' );
			}
		}
	}
}


} },
    { matches: ["https://steamcommunity.com/app/*","https://steamcommunity.com/sharedfiles/filedetails*","https://steamcommunity.com/workshop/filedetails*","https://steamcommunity.com/workshop/browse*","https://steamcommunity.com/workshop/discussions*"], exclude_matches: [], run_at: "document_idle", all_frames: false, css: ["styles/community.css"],
      js: function entry25() {
"use strict";
/* ===== scripts/community/gamehub.js ===== */
/* global CurrentAppID: true */
'use strict';

GetOption( {
	'button-gamehub': true,
	'button-pcgw': true,
}, ( items ) =>
{
	const container = document.querySelector( '.apphub_OtherSiteInfo' );

	if( container )
	{
		// Are we in a hacky game group with a custom url?
		if( GetCurrentAppID() === -1 )
		{
			/** @type {HTMLAnchorElement} */
			const sectionTab = document.querySelector( '.apphub_sectionTab' );
			const match = sectionTab?.href.match( /\/([0-9]+)\/?/ );
			CurrentAppID = match ? Number.parseInt( match[ 1 ], 10 ) : -1;
		}

		if( GetCurrentAppID() < 1 )
		{
			return;
		}

		// Make in-game number clickable
		const numInApp = document.querySelector( '.apphub_NumInApp' );

		if( numInApp )
		{
			const link = document.createElement( 'a' );
			link.className = 'apphub_NumInApp';
			link.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/charts/';
			link.title = _t( 'view_on_steamdb' );
			link.textContent = numInApp.textContent;

			numInApp.parentNode.replaceChild( link, numInApp );
		}

		if( items[ 'button-gamehub' ] )
		{
			const link = document.createElement( 'a' );
			link.className = 'btnv6_blue_hoverfade btn_medium btn_steamdb';
			link.href = GetHomepage() + 'app/' + GetCurrentAppID() + '/';

			const element = document.createElement( 'span' );
			element.dataset.tooltipText = _t( 'view_on_steamdb' );
			link.appendChild( element );

			const image = document.createElement( 'img' );
			image.className = 'ico16';
			image.src = GetLocalResource( 'icons/white.svg' );

			element.appendChild( image );

			container.insertBefore( link, container.firstChild );

			const responsiveMenu = document.querySelector( '.apphub_ResponsiveMenuCtn' );

			if( responsiveMenu )
			{
				responsiveMenu.append( link.cloneNode( true ) );
			}
		}

		if( items[ 'button-pcgw' ] )
		{
			const link = document.createElement( 'a' );
			link.className = 'btnv6_blue_hoverfade btn_medium btn_steamdb';
			link.href = 'https://pcgamingwiki.com/api/appid.php?appid=' + GetCurrentAppID() + '&utm_source=SteamDB';

			const element = document.createElement( 'span' );
			element.dataset.tooltipText = _t( 'view_on_pcgamingwiki' );
			link.appendChild( element );

			const image = document.createElement( 'img' );
			image.className = 'ico16';
			image.src = GetLocalResource( 'icons/pcgamingwiki.svg' );

			element.appendChild( image );

			container.insertBefore( link, container.firstChild );

			container.insertBefore( document.createTextNode( ' ' ), link.nextSibling );

			const responsiveMenu = document.querySelector( '.apphub_ResponsiveMenuCtn' );

			if( responsiveMenu )
			{
				responsiveMenu.append( document.createTextNode( ' ' ) );
				responsiveMenu.append( link.cloneNode( true ) );
			}
		}
	}
} );


} },
    { matches: ["https://steamcommunity.com/sharedfiles/filedetails*","https://steamcommunity.com/workshop/filedetails*"], exclude_matches: [], run_at: "document_idle", all_frames: true, css: [],
      js: function entry26() {
"use strict";
/* ===== scripts/community/filedetails_guide.js ===== */
'use strict';

if( document.querySelector( '.guideTopContent' ) )
{
	const guide = document.querySelector( '.guide' );

	if( guide.querySelector( '.bb_spoiler' ) )
	{
		/**
		 * @param {ViewTransitionUpdateCallback} callback
		 */
		const StartViewTransition = ( callback ) =>
		{
			if( document.startViewTransition )
			{
				document.startViewTransition( () =>
				{
					try
					{
						callback();
					}
					catch( e )
					{
						console.error( e );
					}
				} );
			}
			else
			{
				callback();
			}
		};

		const controls = document.querySelector( '#ItemControls' );

		const divider = document.createElement( 'div' );
		divider.className = 'vertical_divider';
		controls.append( divider );

		const checkboxWrapper = document.createElement( 'label' );
		checkboxWrapper.textContent = _t( 'spoilers_reveal' );
		checkboxWrapper.className = 'workshopItemControlCtn general_btn steamdb_reveal_spoilers_button';

		const checkbox = document.createElement( 'input' );
		checkbox.type = 'checkbox';
		checkboxWrapper.prepend( checkbox );
		controls.append( checkboxWrapper );

		checkbox.addEventListener( 'change', () =>
		{
			const spoilers = guide.querySelectorAll( '.bb_spoiler' );
			const reveal = checkbox.checked;

			StartViewTransition( () =>
			{
				for( const spoiler of spoilers )
				{
					spoiler.classList.toggle( 'steamdb_spoiler_revealed', reveal );
				}
			} );
		} );
	}
}


} },
    { matches: ["https://steamcommunity.com/market/multibuy*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: [],
      js: function entry27() {
"use strict";
/* ===== scripts/community/multibuy_injected.js ===== */
'use strict';

( ( () =>
{
	const originalOrderPollingComplete = window.OrderPollingComplete;

	window.OrderPollingComplete = function SteamDB_OrderPollingComplete()
	{
		originalOrderPollingComplete.apply( this, arguments );

		// Verify that all purchases succeeded
		for( let iOrder = 0; iOrder < window.g_rgItemNameIds.length; iOrder++ )
		{
			const order = window.g_rgOrders[ iOrder ];

			if( order.m_nQuantity < 1 )
			{
				continue;
			}

			if( !order.m_bOrderSuccess )
			{
				return;
			}

			const success = document.getElementById( `buy_${order.m_llNameId}_success` );

			// If the success checkmark is not visible, something went wrong
			if( !success || !success.checkVisibility() )
			{
				return;
			}
		}

		const params = new URLSearchParams( window.location.search );
		const returnTo = params.get( 'steamdb_return_to' );

		if( returnTo === null )
		{
			return;
		}

		const returnToUrl = new URL( returnTo );

		// Verify that we're returning to the same origin
		if( returnToUrl.origin !== window.location.origin )
		{
			return;
		}

		window.location.href = returnToUrl.toString();
	};
} )() );


} },
    { matches: ["https://steamcommunity.com/app/*","https://steamcommunity.com/games/*","https://steamcommunity.com/sharedfiles/*","https://steamcommunity.com/workshop/*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: [],
      js: function entry28() {
"use strict";
/* ===== scripts/community/agecheck.js ===== */
'use strict';

GetOption( { 'enhancement-skip-agecheck': false }, ( items ) =>
{
	if( items[ 'enhancement-skip-agecheck' ] )
	{
		const element = document.createElement( 'script' );
		element.id = 'steamdb_skip_agecheck';
		element.type = 'text/javascript';
		element.textContent = INJECTED[ 'scripts/community/agecheck_injected.js' ];

		if( document.head )
		{
			document.head.insertBefore( element, document.head.firstChild );
		}
		else
		{
			document.documentElement.appendChild( element );
		}
	}
} );


} },
    { matches: ["https://steamcommunity.com/linkfilter/*"], exclude_matches: [], run_at: "document_start", all_frames: false, css: [],
      js: function entry29() {
"use strict";
/* ===== scripts/community/linkfilter.js ===== */
'use strict';

setTimeout( () =>
{
	GetOption( { 'enhancement-no-linkfilter': false }, ( items ) =>
	{
		if( items[ 'enhancement-no-linkfilter' ] )
		{
			if( window.location && window.location.search )
			{
				const params = new URLSearchParams( window.location.search );

				if( params.has( 'u' ) )
				{
					window.location.replace( params.get( 'u' ) );
				}
				else if( params.has( 'url' ) )
				{
					window.location.replace( params.get( 'url' ) );
				}
			}
		}
	} );
}, 0 );


} },
    { matches: ["https://steamcommunity.com/market/*","https://steamcommunity.com/id/*/inventory*","https://steamcommunity.com/profiles/*/inventory*"], exclude_matches: [], run_at: "document_idle", all_frames: true, css: [],
      js: function entry30() {
"use strict";
/* ===== scripts/community/market_ssa.js ===== */
'use strict';

GetOption( { 'enhancement-market-ssa': false }, ( items ) =>
{
	if( items[ 'enhancement-market-ssa' ] )
	{
		/** @type {HTMLInputElement} */
		let element = document.querySelector( '#market_buynow_dialog_accept_ssa' );

		if( element )
		{
			element.checked = true;
		}

		element = document.querySelector( '#market_buyorder_dialog_accept_ssa' );

		if( element )
		{
			element.checked = true;
		}

		element = document.querySelector( '#market_sell_dialog_accept_ssa' );

		if( element )
		{
			element.checked = true;
		}
	}
} );


} },
    { matches: ["https://steamcommunity.com/tradingcards/boostercreator*"], exclude_matches: [], run_at: "document_end", all_frames: false, css: ["styles/boostercreator.css"],
      js: function entry31() {
"use strict";
/* ===== scripts/community/boostercreator.js ===== */
'use strict';

( ( () =>
{
	/** @type {HTMLSelectElement} */
	const gameSelector = document.querySelector( '#booster_game_selector' );

	if( !gameSelector )
	{
		return;
	}

	// Add a `div` container to display the booster pack available date
	const availableDateContainer = document.createElement( 'div' );
	availableDateContainer.id = 'booster_available_date';
	gameSelector.after( availableDateContainer );

	// Add an event listener to catch the details about the chosen booster pack
	// This data is sent by `boostercreator_injected.js` when the game selector changes
	gameSelector.addEventListener( 'steamdb-booster-game-change', function( event )
	{
		/** @type {CustomEvent<{ available_at_time?: string }>} */
		const customEvent = /** @type {CustomEvent} */ ( event );
		displayBoosterAvailableDate( customEvent.detail?.available_at_time );
	} );

	/**
	 * @param {string | undefined} availableDate
	 */
	function displayBoosterAvailableDate( availableDate )
	{
		if( availableDate )
		{
			availableDateContainer.textContent = _t( 'boostercreator_available_at_date', [ availableDate ] );
		}
		else
		{
			availableDateContainer.textContent = '';
		}
	}

	// Inject a script into the page, so we can access page Steam variables
	setTimeout( () =>
	{
		const script = document.createElement( 'script' );
		script.id = 'steamdb_boostercreator';
		script.type = 'text/javascript';
		script.textContent = INJECTED[ 'scripts/community/boostercreator_injected.js' ];
		document.head.appendChild( script );
	}, 0 );
} )() );


} }
];
const INJECTED = {"scripts/store/invalidate_cache_injected.js":"'use strict';\n\n( ( () =>\n{\n\tif( !window.GDynamicStore || !window.GDynamicStore.InvalidateCache )\n\t{\n\t\treturn;\n\t}\n\n\tconst originalGDynamicStoreInvalidateCache = window.GDynamicStore.InvalidateCache;\n\n\twindow.GDynamicStore.InvalidateCache = function SteamDB_GDynamicStore_InvalidateCache()\n\t{\n\t\toriginalGDynamicStoreInvalidateCache.apply( this, arguments );\n\n\t\twindow.postMessage( {\n\t\t\ttype: 'steamdb:extension-invalidate-cache',\n\t\t}, window.location.origin );\n\t};\n} )() );\n","scripts/store/subscriptions.js":"'use strict';\n\n( ( () =>\n{\n\tconst scriptHook = document.getElementById( 'steamdb_subscriptions_hook' );\n\tconst homepage = scriptHook.dataset.homepage;\n\tconst originalDropdownSelectOption = window.GamePurchaseDropdownSelectOption;\n\n\t/**\n\t * @param {string} dropdownName\n\t * @param {number} subId\n\t */\n\twindow.GamePurchaseDropdownSelectOption = function SteamDB_GamePurchaseDropdownSelectOption( dropdownName, subId )\n\t{\n\t\toriginalDropdownSelectOption.apply( this, arguments );\n\n\t\tconst cartForm = document.getElementById( `add_to_cart_${dropdownName}` );\n\n\t\tif( !cartForm )\n\t\t{\n\t\t\treturn;\n\t\t}\n\n\t\t/** @type {HTMLAnchorElement} */\n\t\tconst link = cartForm.parentNode.querySelector( '.steamdb_link' );\n\n\t\tif( !link )\n\t\t{\n\t\t\treturn;\n\t\t}\n\n\t\tlink.hidden = false;\n\t\tlink.href = `${homepage}sub/${subId}/`;\n\n\t\tconst linkId = link.querySelector( '.steamdb_link_id' );\n\n\t\tif( linkId )\n\t\t{\n\t\t\tlinkId.textContent = subId.toString();\n\t\t}\n\t};\n} )() );\n","scripts/store/app_collapse_long_strings.js":"'use strict';\n\n( ( () =>\n{\n\tdocument.querySelectorAll( '.steamdb_dev_pub_link_container .more_btn' ).forEach( ( button ) =>\n\t{\n\t\tbutton.remove();\n\t} );\n\n\twindow.CollapseLongStrings( '.steamdb_dev_pub_link_container .summary.column' );\n} )() );\n","scripts/store/registerkey_injected.js":"'use strict';\n\n( ( () =>\n{\n\tconst script = document.getElementById( 'steamdb_registerkey_hook' );\n\tconst originalOnRegisterProductKeyFailure = window.OnRegisterProductKeyFailure;\n\n\t/**\n\t * @param {any} ePurchaseResult\n\t * @param {any} receipt\n\t */\n\twindow.OnRegisterProductKeyFailure = function SteamDB_OnRegisterProductKeyFailure( ePurchaseResult, receipt )\n\t{\n\t\toriginalOnRegisterProductKeyFailure.apply( this, arguments );\n\n\t\tif( receipt?.line_items && receipt.line_items.length > 0 )\n\t\t{\n\t\t\tdocument.getElementById( 'error_display' ).appendChild( FormatLineItems( receipt.line_items ) );\n\t\t}\n\t};\n\n\t/**\n\t * @param {any} result\n\t */\n\twindow.UpdateReceiptForm = function SteamDB_UpdateReceiptForm( result )\n\t{\n\t\tconst list = document.getElementById( 'registerkey_productlist' );\n\n\t\twhile( list.firstChild )\n\t\t{\n\t\t\tlist.firstChild.remove();\n\t\t}\n\n\t\tlist.appendChild( FormatLineItems( result.purchase_receipt_info.line_items ) );\n\t};\n\n\t/**\n\t * @param {Record<string, any>[]} line_items\n\t */\n\tfunction FormatLineItems( line_items )\n\t{\n\t\tconst fragment = document.createElement( 'div' );\n\t\tfragment.className = 'steamdb_registerkey_lineitem';\n\n\t\tfor( const item of line_items )\n\t\t{\n\t\t\tconst lineitem = document.createElement( 'div' );\n\t\t\tlineitem.className = 'registerkey_lineitem';\n\n\t\t\tconst image = document.createElement( 'img' );\n\t\t\timage.src = script.dataset.icon;\n\t\t\tlineitem.append( image );\n\n\t\t\tlet link = document.createElement( 'a' );\n\t\t\tlink.href = script.dataset.homepage + 'sub/' + item.packageid + '/';\n\t\t\tlink.rel = 'noreferrer';\n\t\t\tlink.target = '_blank';\n\t\t\tlink.appendChild( document.createTextNode( 'SteamDB' ) );\n\n\t\t\tlineitem.append( link );\n\t\t\tlineitem.appendChild( document.createTextNode( ' - ' ) );\n\n\t\t\tlink = document.createElement( 'a' );\n\t\t\tconst steamProtocol = window.location.hostname === 'store.steamchina.com' ? 'steamchina' : 'steam';\n\t\t\tlink.href = `${steamProtocol}://subscriptioninstall/${item.packageid}`;\n\t\t\tlink.appendChild( document.createTextNode( 'Install' ) );\n\n\t\t\tlineitem.append( link );\n\t\t\tlineitem.appendChild( document.createTextNode( ' - ' + item.line_item_description ) );\n\n\t\t\tfragment.appendChild( lineitem );\n\t\t}\n\n\t\treturn fragment;\n\t}\n} )() );\n","scripts/community/inventory.js":"'use strict';\n\n( ( () =>\n{\n\t/** @type {Record<string, {packageid: number, owned: boolean}>} */\n\tconst giftCache = {}; // TODO: Store this in indexeddb\n\n\tconst scriptHook = document.getElementById( 'steamdb_inventory_hook' );\n\tconst homepage = scriptHook.dataset.homepage;\n\tconst logoSrc = scriptHook.dataset.logo;\n\tconst optionsUrl = scriptHook.dataset.optionsUrl;\n\tconst language = scriptHook.dataset.language;\n\tconst i18n = JSON.parse( scriptHook.dataset.i18n );\n\tconst options = JSON.parse( scriptHook.dataset.options );\n\n\tconst hasLinksEnabled = options[ 'link-inventory' ];\n\t// Valve replaced the sell dialog with a React one, the no reload hook depends on the old one\n\tconst hasSellDialog = !!window.SellItemDialog;\n\tlet hasQuickSellEnabled = options[ 'enhancement-inventory-quick-sell' ] && window.g_bViewingOwnProfile && window.g_bMarketAllowed;\n\tlet quickSellHeight = Number.parseInt( getComputedStyle( document.body ).getPropertyValue( '--steamdb-quick-sell-height' ), 10 ) || 0;\n\n\t/** @type {AbortController | null} */\n\tlet currentAbortController = null;\n\n\tconst dummySellEvent = {\n\t\tstop: () =>\n\t\t{\n\t\t\t// empty\n\t\t},\n\t};\n\n\t/**\n\t * @template T\n\t * @param {() => T} find\n\t * @param {number} [timeout]\n\t * @returns {Promise<T|null>}\n\t */\n\tconst WaitFor = ( find, timeout = 5000 ) => new Promise( ( resolve ) =>\n\t{\n\t\tconst start = Date.now();\n\n\t\tconst check = () =>\n\t\t{\n\t\t\tconst result = find();\n\n\t\t\tif( result )\n\t\t\t{\n\t\t\t\tresolve( result );\n\t\t\t}\n\t\t\telse if( Date.now() - start > timeout )\n\t\t\t{\n\t\t\t\tresolve( null );\n\t\t\t}\n\t\t\telse\n\t\t\t{\n\t\t\t\tsetTimeout( check, 50 );\n\t\t\t}\n\t\t};\n\n\t\tcheck();\n\t} );\n\n\t/**\n\t * Drives Valve's React sell dialog by clicking through it, as it has no global to call.\n\t * Its class names are hashed, so find everything by structure.\n\t * @param {number} priceInCents\n\t */\n\tconst QuickSellWithNewDialog = async( priceInCents ) =>\n\t{\n\t\tconst info = [ ...document.querySelectorAll( '[id^=\"iteminfo\"]' ) ].find( ( e ) => /** @type {HTMLElement} */ ( e ).offsetParent );\n\t\t// The sell button is the only button in the block that follows the market link\n\t\tconst sellButton = info?.querySelector( 'a[href*=\"/market/listings/\"]' )?.nextElementSibling?.querySelector( 'button' );\n\n\t\tif( !sellButton )\n\t\t{\n\t\t\tconsole.warn( '[SteamDB] Could not find the sell button' );\n\t\t\treturn;\n\t\t}\n\n\t\tsellButton.click();\n\n\t\tconst form = await WaitFor( () => document.querySelector( 'dialog[open] form' ) );\n\t\t/** @type {HTMLInputElement|null|undefined} */\n\t\tconst inputBuyer = form?.querySelector( 'input[type=\"text\"]' );\n\n\t\tif( !form || !inputBuyer )\n\t\t{\n\t\t\tconsole.warn( '[SteamDB] Could not find the sell dialog' );\n\t\t\treturn;\n\t\t}\n\n\t\t// The dialog fills in the current market price by itself and would overwrite ours, so let it finish first\n\t\tawait WaitFor( () => inputBuyer.value, 1500 );\n\n\t\t// React ignores a plain value assignment, it only reads the value through the native setter\n\t\tObject.getOwnPropertyDescriptor( HTMLInputElement.prototype, 'value' ).set.call( inputBuyer, ( priceInCents / 100.0 ).toString() );\n\t\tinputBuyer.dispatchEvent( new Event( 'input', { bubbles: true } ) );\n\n\t\tif( !options[ 'enhancement-inventory-quick-sell-auto' ] )\n\t\t{\n\t\t\treturn;\n\t\t}\n\n\t\tconst ssa = form.querySelector( '[role=\"checkbox\"]' );\n\n\t\tif( ssa && ssa.getAttribute( 'aria-checked' ) !== 'true' )\n\t\t{\n\t\t\t/** @type {HTMLElement} */ ( ssa ).click();\n\n\t\t\t// Continue checks the form state, so it must see the tick (it shows an error otherwise)\n\t\t\tawait WaitFor( () => ssa.getAttribute( 'aria-checked' ) === 'true', 1500 );\n\t\t\tawait new Promise( ( resolve ) =>\n\t\t\t{\n\t\t\t\tsetTimeout( resolve, 150 );\n\t\t\t} );\n\t\t}\n\n\t\t// First step is \"Continue\", the second one has a \"Back\" button next to the final one\n\t\t/** @type {HTMLButtonElement|null} */\n\t\tconst continueButton = form.querySelector( 'button[type=\"submit\"]' );\n\t\tcontinueButton?.click();\n\n\t\t/** @type {HTMLButtonElement|null} */\n\t\tconst confirmButton = await WaitFor( () =>\n\t\t{\n\t\t\tconst dialogForm = document.querySelector( 'dialog[open] form' );\n\n\t\t\treturn dialogForm?.querySelector( 'button[type=\"button\"]' ) ? dialogForm.querySelector( 'button[type=\"submit\"]' ) : null;\n\t\t} );\n\n\t\tif( !confirmButton )\n\t\t{\n\t\t\tconsole.warn( '[SteamDB] Could not find the sell confirmation' );\n\t\t\treturn;\n\t\t}\n\n\t\tconfirmButton.click();\n\t};\n\n\t/**\n\t * @this {HTMLAnchorElement}\n\t */\n\tconst OnQuickSellButtonClick = function( )\n\t{\n\t\tif( !window.SellItemDialog )\n\t\t{\n\t\t\tQuickSellWithNewDialog( Number.parseFloat( this.dataset.price ) );\n\t\t\treturn;\n\t\t}\n\n\t\twindow.SellCurrentSelection();\n\n\t\t/** @type {HTMLInputElement} */\n\t\tconst inputBuyer = document.querySelector( '#market_sell_buyercurrency_input' );\n\t\tinputBuyer.value = ( Number.parseFloat( this.dataset.price ) / 100.0 ).toString();\n\t\tinputBuyer.dispatchEvent( new Event( 'keyup', { bubbles: true } ) );\n\n\t\t/** @type {HTMLInputElement} */\n\t\tconst inputSeller = document.querySelector( '#market_sell_currency_input' );\n\t\tinputSeller.dispatchEvent( new Event( 'keyup', { bubbles: true } ) );\n\n\t\tif( options[ 'enhancement-inventory-quick-sell-auto' ] )\n\t\t{\n\t\t\t// SSA must be accepted before OnAccept call, as it has a check for it\n\t\t\t/** @type {HTMLInputElement} */\n\t\t\tconst ssa = document.querySelector( '#market_sell_dialog_accept_ssa' );\n\t\t\tssa.checked = true;\n\n\t\t\twindow.SellItemDialog.OnAccept( dummySellEvent );\n\t\t\twindow.SellItemDialog.OnConfirmationAccept( dummySellEvent );\n\t\t}\n\t};\n\n\tconst currencyCode = window.GetCurrencyCode( window.g_rgWalletInfo.wallet_currency );\n\tconst numberFormatter = new Intl.NumberFormat( language );\n\n\t/**\n\t * @param {number} valueInCents\n\t */\n\tconst FormatCurrency = ( valueInCents ) =>\n\t\twindow.v_currencyformat( valueInCents, currencyCode, window.g_rgWalletInfo.wallet_country );\n\n\t/**\n\t * @param {HTMLElement} target\n\t * @param {string} template\n\t * @param {string} count\n\t * @param {string} price\n\t */\n\tconst RenderPromotedSummary = ( target, template, count, price ) =>\n\t{\n\t\ttarget.innerHTML = template\n\t\t\t.replace( '%count%', `<span class=\"steamdb_orders_header_promote\">${count}</span>` )\n\t\t\t.replace( '%price%', `<span class=\"steamdb_orders_header_promote\">${price}</span>` );\n\t};\n\n\tif( hasSellDialog && options[ 'enhancement-inventory-no-sell-reload' ] )\n\t{\n\t\tlet nextRefreshCausedBySell = false;\n\t\tconst originalOnSuccess = window.SellItemDialog.OnSuccess;\n\t\tconst originalReloadInventory = window.CUserYou.prototype.ReloadInventory;\n\n\t\t/**\n\t\t * @param {any} transport\n\t\t */\n\t\twindow.SellItemDialog.OnSuccess = function( transport )\n\t\t{\n\t\t\tnextRefreshCausedBySell = true;\n\n\t\t\tlet className = 'listed';\n\n\t\t\tif( transport.responseJSON.requires_confirmation )\n\t\t\t{\n\t\t\t\tclassName = transport.responseJSON.needs_mobile_confirmation ? 'mobile' : 'email';\n\n\t\t\t\ttransport.responseJSON.requires_confirmation = false;\n\t\t\t}\n\n\t\t\twindow.g_ActiveInventory.selectedItem.element.classList.add( 'steamdb_confirm_' + className );\n\n\t\t\treturn originalOnSuccess.apply( this, arguments );\n\t\t};\n\n\t\twindow.CUserYou.prototype.ReloadInventory = function( )\n\t\t{\n\t\t\tif( nextRefreshCausedBySell )\n\t\t\t{\n\t\t\t\tnextRefreshCausedBySell = false;\n\n\t\t\t\twindow.g_ActiveInventory.selectedItem.element.classList.add( 'steamdb_sold' );\n\n\t\t\t\treturn undefined;\n\t\t\t}\n\n\t\t\treturn originalReloadInventory.apply( this, arguments );\n\t\t};\n\t}\n\n\tconst originalRenderItemInfo = window.RenderItemInfo;\n\n\t/**\n\t * @param {string} name\n\t * @param {any} description\n\t * @param {any} asset\n\t */\n\twindow.RenderItemInfo = function SteamDB_RenderItemInfo( name, description, asset )\n\t{\n\t\t/*\n\t\tif( !window.g_bViewingOwnProfile )\n\t\t{\n\t\t\twindow.g_bIsTrading = true; // Hides sell button\n\t\t\twindow.g_bMarketAllowed = true; // Has to be set so Valve's code doesn't try to bind a tooltip on non existing sell button\n\t\t}\n\t\t*/\n\n\t\tconst container = document.getElementById( name );\n\t\tcontainer.querySelector( 'steamdb-iteminfo-footer' )?.remove();\n\n\t\tconst originalReturn = originalRenderItemInfo.apply( this, arguments );\n\n\t\tif( !description )\n\t\t{\n\t\t\treturn originalReturn;\n\t\t}\n\n\t\ttry\n\t\t{\n\t\t\tRenderItemInfo( container, description, asset );\n\t\t}\n\t\tcatch( e )\n\t\t{\n\t\t\tconsole.error( '[SteamDB] RenderItemInfo error', e );\n\t\t}\n\n\t\treturn originalReturn;\n\t};\n\n\t/**\n\t * @param {HTMLElement} container\n\t * @param {any} description\n\t * @param {any} asset\n\t */\n\tfunction RenderItemInfo( container, description, asset )\n\t{\n\t\tif( currentAbortController )\n\t\t{\n\t\t\tcurrentAbortController.abort();\n\t\t}\n\n\t\tcurrentAbortController = new AbortController();\n\t\tconst abortController = currentAbortController;\n\n\t\tconst footer = document.createElement( 'steamdb-iteminfo-footer' );\n\t\tfooter.hidden = true;\n\n\t\tif( hasLinksEnabled && description.appid === 753 && description.owner_actions )\n\t\t{\n\t\t\tlet isGift = false;\n\n\t\t\tfor( const action of description.owner_actions )\n\t\t\t{\n\t\t\t\tconst url = new URL( action.link );\n\n\t\t\t\tif( url.pathname.startsWith( '/checkout/sendgift/' ) || url.pathname.startsWith( 'UnpackGift(' ) || url.pathname.startsWith( 'UnpackGiftItemReward(' ) )\n\t\t\t\t{\n\t\t\t\t\tisGift = true;\n\t\t\t\t\tbreak;\n\t\t\t\t}\n\t\t\t}\n\n\t\t\tif( isGift )\n\t\t\t{\n\t\t\t\tconst element = document.createElement( 'div' );\n\t\t\t\telement.className = 'steamdb_gift_info';\n\n\t\t\t\tfooter.append( element );\n\t\t\t\tfooter.hidden = false;\n\n\t\t\t\tLoadGiftInformation( element, description.classid, asset.assetid, abortController.signal );\n\t\t\t}\n\t\t}\n\n\t\tif( hasQuickSellEnabled && description.marketable && !description.is_currency )\n\t\t{\n\t\t\tconst element = document.createElement( 'div' );\n\t\t\telement.className = 'steamdb_quicksell';\n\n\t\t\tfooter.append( element );\n\t\t\tfooter.hidden = false;\n\n\t\t\tLoadQuickSellInformation( element, description, asset, abortController.signal );\n\t\t}\n\n\t\tif( container.lastChild )\n\t\t{\n\t\t\tcontainer.append( footer );\n\t\t}\n\t\telse\n\t\t{\n\t\t\tconst observer = new MutationObserver( ( mutations ) =>\n\t\t\t{\n\t\t\t\tfor( const mutation of mutations )\n\t\t\t\t{\n\t\t\t\t\tif( mutation.type === 'childList' && container.lastChild )\n\t\t\t\t\t{\n\t\t\t\t\t\tcontainer.append( footer );\n\t\t\t\t\t\tobserver.disconnect();\n\t\t\t\t\t\tbreak;\n\t\t\t\t\t}\n\t\t\t\t}\n\t\t\t} );\n\n\t\t\tobserver.observe( container, {\n\t\t\t\tchildList: true\n\t\t\t} );\n\t\t}\n\t};\n\n\t/**\n\t * @param {HTMLElement} element\n\t * @param {any} description\n\t * @param {any} asset\n\t * @param {AbortSignal} signal\n\t */\n\tfunction LoadQuickSellInformation( element, description, asset, signal )\n\t{\n\t\tconst bucketId = /* description.market_bucket_group_id || */ description.market_hash_name || description.market_name || description.name;\n\n\t\tconst params = new URLSearchParams();\n\t\tparams.set( 'q', 'Load' );\n\t\tparams.set( 'qp', JSON.stringify( [ description.appid, bucketId ] ) );\n\n\t\tfetch( '/market/orderbook?' + params.toString(), {\n\t\t\tsignal,\n\t\t\theaders: {\n\t\t\t\t'X-Requested-With': 'SteamDB',\n\t\t\t\t'X-Valve-Request-Type': 'queryAction',\n\t\t\t},\n\t\t} )\n\t\t\t.then( ( response ) =>\n\t\t\t{\n\t\t\t\tif( response.status === 429 )\n\t\t\t\t{\n\t\t\t\t\t// If user is currently rate limited by Steam market, just disable the buttons\n\t\t\t\t\thasQuickSellEnabled = false;\n\t\t\t\t}\n\n\t\t\t\tif( !response.ok )\n\t\t\t\t{\n\t\t\t\t\treturn null;\n\t\t\t\t}\n\n\t\t\t\treturn response.json();\n\t\t\t} )\n\t\t\t.then( ( response ) =>\n\t\t\t{\n\t\t\t\t// Response is wrapped in an extra data object, but fallback to unwrapped response\n\t\t\t\tresponse = response?.data?.success ? response.data : response;\n\n\t\t\t\tif( !response || !response.success || !response.data )\n\t\t\t\t{\n\t\t\t\t\treturn;\n\t\t\t\t}\n\n\t\t\t\tconst data = response.data;\n\n\t\t\t\tconst hoverText = document.createElement( 'div' );\n\t\t\t\thoverText.className = 'steamdb_orders_hover_text';\n\t\t\t\thoverText.textContent = i18n.inventory_quick_sell_tip;\n\n\t\t\t\tconst orderHeaderSummaries = document.createElement( 'div' );\n\n\t\t\t\t/**\n\t\t\t\t * @param {HTMLElement} button\n\t\t\t\t */\n\t\t\t\tconst BindSellButton = ( button ) =>\n\t\t\t\t{\n\t\t\t\t\tbutton.addEventListener( 'click', OnQuickSellButtonClick );\n\n\t\t\t\t\tbutton.addEventListener( 'pointerenter', function()\n\t\t\t\t\t{\n\t\t\t\t\t\tconst isSellNow = button.classList.contains( 'steamdb_buy_summary' );\n\t\t\t\t\t\tconst str = isSellNow ? i18n.inventory_sell_at : i18n.inventory_list_at;\n\n\t\t\t\t\t\tconst price = Number.parseInt( button.dataset.price, 10 );\n\t\t\t\t\t\tconst priceAfterFees = window.GetItemPriceFromTotal( price, window.g_rgWalletInfo );\n\n\t\t\t\t\t\thoverText.textContent = str.replace( '%price%', FormatCurrency( price ) );\n\n\t\t\t\t\t\tconst priceAfterFeesElement = document.createElement( 'span' );\n\t\t\t\t\t\tpriceAfterFeesElement.textContent = ' → ' + FormatCurrency( priceAfterFees );\n\t\t\t\t\t\thoverText.append( priceAfterFeesElement );\n\n\t\t\t\t\t\thoverText.classList.add( 'steamdb_hover_visible' );\n\t\t\t\t\t} );\n\n\t\t\t\t\tbutton.addEventListener( 'pointerleave', function()\n\t\t\t\t\t{\n\t\t\t\t\t\thoverText.classList.remove( 'steamdb_hover_visible' );\n\t\t\t\t\t} );\n\t\t\t\t};\n\n\t\t\t\tif( data.cSellOrders > 0 && data.amtMinSellOrder )\n\t\t\t\t{\n\t\t\t\t\tconst sellHeader = document.createElement( 'div' );\n\t\t\t\t\tsellHeader.className = 'steamdb_orders_header steamdb_sell_summary';\n\t\t\t\t\tRenderPromotedSummary(\n\t\t\t\t\t\tsellHeader,\n\t\t\t\t\t\ti18n.inventory_orders_for_sale,\n\t\t\t\t\t\tnumberFormatter.format( data.cSellOrders ),\n\t\t\t\t\t\tFormatCurrency( data.amtMinSellOrder )\n\t\t\t\t\t);\n\n\t\t\t\t\tsellHeader.dataset.price = data.amtMinSellOrder.toString();\n\t\t\t\t\tBindSellButton( sellHeader );\n\n\t\t\t\t\torderHeaderSummaries.append( sellHeader );\n\t\t\t\t}\n\n\t\t\t\tif( data.cBuyOrders > 0 && data.amtMaxBuyOrder )\n\t\t\t\t{\n\t\t\t\t\tconst buyHeader = document.createElement( 'div' );\n\t\t\t\t\tbuyHeader.className = 'steamdb_orders_header steamdb_buy_summary';\n\t\t\t\t\tRenderPromotedSummary(\n\t\t\t\t\t\tbuyHeader,\n\t\t\t\t\t\ti18n.inventory_orders_to_buy,\n\t\t\t\t\t\tnumberFormatter.format( data.cBuyOrders ),\n\t\t\t\t\t\tFormatCurrency( data.amtMaxBuyOrder )\n\t\t\t\t\t);\n\n\t\t\t\t\tbuyHeader.dataset.price = data.amtMaxBuyOrder.toString();\n\t\t\t\t\tBindSellButton( buyHeader );\n\n\t\t\t\t\torderHeaderSummaries.append( buyHeader );\n\t\t\t\t}\n\n\t\t\t\tconst orderHeader = document.createElement( 'div' );\n\t\t\t\torderHeader.className = 'steamdb_order_header';\n\t\t\t\torderHeader.append( orderHeaderSummaries );\n\n\t\t\t\tconst logoImage = document.createElement( 'img' );\n\t\t\t\tlogoImage.className = 'steamdb_icon';\n\t\t\t\tlogoImage.src = logoSrc;\n\n\t\t\t\tconst logoUrl = document.createElement( 'a' );\n\t\t\t\tlogoUrl.title = i18n.steamdb_options;\n\t\t\t\tlogoUrl.href = optionsUrl;\n\t\t\t\tlogoUrl.target = '_blank';\n\t\t\t\tlogoUrl.append( logoImage );\n\t\t\t\torderHeader.append( logoUrl );\n\n\t\t\t\telement.append( orderHeader );\n\n\t\t\t\tconst hoverTextContainer = document.createElement( 'div' );\n\t\t\t\thoverTextContainer.append( hoverText );\n\t\t\t\telement.append( hoverTextContainer );\n\n\t\t\t\tconst sellOrders = data.rgCompactSellOrders || [];\n\t\t\t\t/** @type {HTMLTableRowElement | null} */\n\t\t\t\tlet firstSellRow = null;\n\n\t\t\t\tif( sellOrders.length >= 2 )\n\t\t\t\t{\n\t\t\t\t\tconst table = document.createElement( 'table' );\n\t\t\t\t\ttable.className = 'steamdb_orders_table';\n\n\t\t\t\t\tconst totalRows = sellOrders.length / 2;\n\t\t\t\t\tconst hasOverflow = totalRows > 6;\n\t\t\t\t\tconst visibleRows = hasOverflow ? 5 : totalRows;\n\t\t\t\t\tlet sumOfVisible = 0;\n\n\t\t\t\t\tfor( let i = 0; i < visibleRows; ++i )\n\t\t\t\t\t{\n\t\t\t\t\t\tconst price = sellOrders[ i * 2 ];\n\t\t\t\t\t\tconst quantity = sellOrders[ i * 2 + 1 ];\n\t\t\t\t\t\tsumOfVisible += quantity;\n\n\t\t\t\t\t\tconst row = document.createElement( 'tr' );\n\t\t\t\t\t\trow.classList.add( 'steamdb_order_row_clickable' );\n\t\t\t\t\t\trow.dataset.price = price.toString();\n\n\t\t\t\t\t\tconst priceCell = document.createElement( 'td' );\n\t\t\t\t\t\tpriceCell.textContent = FormatCurrency( price );\n\t\t\t\t\t\trow.append( priceCell );\n\n\t\t\t\t\t\tconst quantityCell = document.createElement( 'td' );\n\t\t\t\t\t\tquantityCell.textContent = numberFormatter.format( quantity );\n\t\t\t\t\t\trow.append( quantityCell );\n\n\t\t\t\t\t\tBindSellButton( row );\n\t\t\t\t\t\ttable.append( row );\n\n\t\t\t\t\t\tif( i === 0 )\n\t\t\t\t\t\t{\n\t\t\t\t\t\t\tfirstSellRow = row;\n\t\t\t\t\t\t}\n\t\t\t\t\t}\n\n\t\t\t\t\tif( hasOverflow )\n\t\t\t\t\t{\n\t\t\t\t\t\tconst cutoffPrice = sellOrders[ visibleRows * 2 ];\n\t\t\t\t\t\tconst aggregateQty = ( data.cSellOrders || 0 ) - sumOfVisible;\n\n\t\t\t\t\t\tconst row = document.createElement( 'tr' );\n\t\t\t\t\t\trow.classList.add( 'steamdb_order_row_clickable' );\n\t\t\t\t\t\trow.dataset.price = cutoffPrice.toString();\n\n\t\t\t\t\t\tconst priceCell = document.createElement( 'td' );\n\t\t\t\t\t\tpriceCell.textContent = i18n.inventory_orders_or_more.replace( '%price%', FormatCurrency( cutoffPrice ) );\n\t\t\t\t\t\trow.append( priceCell );\n\n\t\t\t\t\t\tconst quantityCell = document.createElement( 'td' );\n\t\t\t\t\t\tquantityCell.textContent = numberFormatter.format( aggregateQty );\n\t\t\t\t\t\trow.append( quantityCell );\n\n\t\t\t\t\t\tBindSellButton( row );\n\t\t\t\t\t\ttable.append( row );\n\t\t\t\t\t}\n\n\t\t\t\t\telement.append( table );\n\t\t\t\t}\n\n\t\t\t\tif( firstSellRow && data.amtMinSellOrder )\n\t\t\t\t{\n\t\t\t\t\tconst nFloor = Number.parseInt( window.g_rgWalletInfo.wallet_market_minimum ?? 1, 10 );\n\t\t\t\t\tconst nIncrement = Number.parseInt( window.g_rgWalletInfo.wallet_currency_increment ?? 1, 10 );\n\t\t\t\t\tconst undercutPrice = data.amtMinSellOrder - nIncrement;\n\n\t\t\t\t\tif( undercutPrice >= ( 3 * nFloor ) && undercutPrice > ( data.amtMaxBuyOrder || 0 ) )\n\t\t\t\t\t{\n\t\t\t\t\t\tconst row = document.createElement( 'tr' );\n\t\t\t\t\t\trow.classList.add( 'steamdb_order_row_clickable' );\n\t\t\t\t\t\trow.style.fontStyle = 'italic';\n\t\t\t\t\t\trow.dataset.price = undercutPrice.toString();\n\n\t\t\t\t\t\tconst priceCell = document.createElement( 'td' );\n\t\t\t\t\t\tpriceCell.textContent = FormatCurrency( undercutPrice );\n\t\t\t\t\t\trow.append( priceCell );\n\n\t\t\t\t\t\tconst quantityCell = document.createElement( 'td' );\n\t\t\t\t\t\trow.append( quantityCell );\n\n\t\t\t\t\t\tBindSellButton( row );\n\t\t\t\t\t\tfirstSellRow.before( row );\n\t\t\t\t\t}\n\t\t\t\t}\n\n\t\t\t\tif( description.commodity )\n\t\t\t\t{\n\t\t\t\t\tconst multiSellParams = new URLSearchParams();\n\t\t\t\t\tmultiSellParams.set( 'appid', asset.appid );\n\t\t\t\t\tmultiSellParams.set( 'contextid', asset.contextid );\n\t\t\t\t\tmultiSellParams.set( 'items[]', window.GetMarketHashName( description ) );\n\n\t\t\t\t\tconst multiSellBtn = document.createElement( 'a' );\n\t\t\t\t\tmultiSellBtn.className = 'steamdb_multi_sell';\n\t\t\t\t\tmultiSellBtn.href = `https://steamcommunity.com/market/multisell?${multiSellParams.toString()}`;\n\t\t\t\t\tmultiSellBtn.textContent = i18n.inventory_sell_multiple;\n\t\t\t\t\telement.append( multiSellBtn );\n\t\t\t\t}\n\n\t\t\t\telement.classList.add( 'steamdb_quicksell_visible' );\n\n\t\t\t\tconst actualHeight = element.offsetHeight;\n\n\t\t\t\tif( actualHeight > quickSellHeight )\n\t\t\t\t{\n\t\t\t\t\tquickSellHeight = actualHeight;\n\t\t\t\t\tdocument.body.style.setProperty( '--steamdb-quick-sell-height', `${actualHeight}px` );\n\t\t\t\t}\n\t\t\t} )\n\t\t\t.catch( ( e ) =>\n\t\t\t{\n\t\t\t\tif( e.name !== 'AbortError' )\n\t\t\t\t{\n\t\t\t\t\tconsole.error( '[SteamDB] Quick sell error', e );\n\t\t\t\t}\n\t\t\t} );\n\t}\n\n\t/**\n\t * @param {HTMLElement} element\n\t * @param {string} classid\n\t * @param {string} assetid\n\t * @param {AbortSignal} signal\n\t */\n\tfunction LoadGiftInformation( element, classid, assetid, signal )\n\t{\n\t\tconst linkSpan = document.createElement( 'span' );\n\t\tlinkSpan.textContent = i18n.view_on_steamdb;\n\n\t\tconst link = document.createElement( 'a' );\n\t\tlink.className = 'btnv6_blue_hoverfade btn_small_thin';\n\t\tlink.href = '#';\n\t\tlink.target = '_blank';\n\t\tlink.append( linkSpan );\n\n\t\telement.append( link );\n\n\t\tconst CreateOwnedIcon = () =>\n\t\t{\n\t\t\tconst ownedSpan = document.createElement( 'span' );\n\t\t\townedSpan.textContent = ' ' + i18n.in_library;\n\n\t\t\tconst ownedIcon = document.createElement( 'i' );\n\t\t\townedIcon.className = 'ico16 thumb_upv6';\n\t\t\townedSpan.prepend( ownedIcon );\n\n\t\t\tconst ownedLink = document.createElement( 'a' );\n\t\t\townedLink.className = 'btnv6_blue_hoverfade btn_small_thin';\n\t\t\townedLink.append( ownedSpan );\n\n\t\t\telement.append( ownedLink );\n\t\t};\n\n\t\tif( giftCache[ classid ] )\n\t\t{\n\t\t\tlink.href = `${homepage}sub/${giftCache[ classid ].packageid}/`;\n\n\t\t\tif( giftCache[ classid ].owned )\n\t\t\t{\n\t\t\t\tCreateOwnedIcon();\n\t\t\t}\n\n\t\t\treturn;\n\t\t}\n\n\t\tlink.classList.add( 'btn_disabled' );\n\n\t\t// Fetch gift information\n\t\tfetch( `/gifts/${assetid}/validateunpack`, {\n\t\t\tsignal,\n\t\t\theaders: {\n\t\t\t\t'X-Requested-With': 'SteamDB',\n\t\t\t},\n\t\t} )\n\t\t\t.then( ( response ) => response.json() )\n\t\t\t.then( ( data ) =>\n\t\t\t{\n\t\t\t\tif( data?.packageid )\n\t\t\t\t{\n\t\t\t\t\tgiftCache[ classid ] = { packageid: data.packageid, owned: data.owned || false };\n\n\t\t\t\t\tlink.classList.remove( 'btn_disabled' );\n\t\t\t\t\tlink.href = `${homepage}sub/${data.packageid}/`;\n\n\t\t\t\t\tif( data.owned )\n\t\t\t\t\t{\n\t\t\t\t\t\tCreateOwnedIcon();\n\t\t\t\t\t}\n\t\t\t\t}\n\t\t\t} )\n\t\t\t.catch( ( err ) =>\n\t\t\t{\n\t\t\t\tif( err.name !== 'AbortError' )\n\t\t\t\t{\n\t\t\t\t\tconsole.error( '[SteamDB] Gift info error', err );\n\t\t\t\t}\n\t\t\t} );\n\t}\n} )() );\n","scripts/community/tradeoffer_injected.js":"'use strict';\n\n( ( () =>\n{\n\tif( !window.CTradeOfferStateManager )\n\t{\n\t\treturn;\n\t}\n\n\tconst script = document.getElementById( 'steamdb_tradeoffer' );\n\n\t// for_item support\n\tif( script.dataset.urlItemSupport === 'true' && window.g_rgCurrentTradeStatus && window.location.pathname.startsWith( '/tradeoffer/new' ) )\n\t{\n\t\tconst params = new URLSearchParams( window.location.search );\n\t\tconst theirItems = params.getAll( 'for_item' );\n\t\tconst myItems = params.getAll( 'my_item' );\n\t\tlet redrawTrade = false;\n\n\t\tif( theirItems.length > 0 )\n\t\t{\n\t\t\twindow.g_rgCurrentTradeStatus.them.ready = false;\n\t\t\twindow.g_rgCurrentTradeStatus.them.assets = [];\n\n\t\t\tfor( const item of theirItems )\n\t\t\t{\n\t\t\t\tconst parsed = item.match( /(?<appid>[0-9]+)_(?<contextid>[0-9]+)_(?<assetid>[0-9]+)/ );\n\n\t\t\t\tif( parsed === null )\n\t\t\t\t{\n\t\t\t\t\tcontinue;\n\t\t\t\t}\n\n\t\t\t\twindow.g_rgCurrentTradeStatus.them.assets.push( {\n\t\t\t\t\tappid: parsed.groups.appid,\n\t\t\t\t\tcontextid: parsed.groups.contextid,\n\t\t\t\t\tassetid: parsed.groups.assetid,\n\t\t\t\t\tamount: 1,\n\t\t\t\t} );\n\n\t\t\t\tredrawTrade = true;\n\t\t\t}\n\t\t}\n\n\t\tif( myItems.length > 0 )\n\t\t{\n\t\t\twindow.g_rgCurrentTradeStatus.me.ready = false;\n\t\t\twindow.g_rgCurrentTradeStatus.me.assets = [];\n\n\t\t\tfor( const item of myItems )\n\t\t\t{\n\t\t\t\tconst parsed = item.match( /(?<appid>[0-9]+)_(?<contextid>[0-9]+)_(?<assetid>[0-9]+)/ );\n\n\t\t\t\tif( parsed === null )\n\t\t\t\t{\n\t\t\t\t\tcontinue;\n\t\t\t\t}\n\n\t\t\t\twindow.g_rgCurrentTradeStatus.me.assets.push( {\n\t\t\t\t\tappid: parsed.groups.appid,\n\t\t\t\t\tcontextid: parsed.groups.contextid,\n\t\t\t\t\tassetid: parsed.groups.assetid,\n\t\t\t\t\tamount: 1,\n\t\t\t\t} );\n\n\t\t\t\tredrawTrade = true;\n\t\t\t}\n\t\t}\n\n\t\tif( redrawTrade )\n\t\t{\n\t\t\twindow.RedrawCurrentTradeStatus();\n\t\t}\n\t}\n\n\t// no gift confirmation\n\tif( script.dataset.noGiftConfirm === 'true' )\n\t{\n\t\tconst originalToggleReady = window.ToggleReady;\n\n\t\t/**\n\t\t * @param {any} ready\n\t\t */\n\t\twindow.ToggleReady = function( ready )\n\t\t{\n\t\t\twindow.g_rgCurrentTradeStatus.me.ready = ready;\n\t\t\twindow.g_cTheirItemsInTrade = 1;\n\t\t\twindow.g_bWarnOnReady = false;\n\n\t\t\toriginalToggleReady.apply( this, arguments );\n\t\t};\n\t}\n\n\t// better error messages\n\tconst originalShowAlertDialog = window.ShowAlertDialog;\n\tconst originalSetAssetOrCurrencyInTrade = window.CTradeOfferStateManager.SetAssetOrCurrencyInTrade;\n\n\t/**\n\t * @param {Record<string, any>} item\n\t */\n\twindow.CTradeOfferStateManager.SetAssetOrCurrencyInTrade = function SteamDB_SetAssetOrCurrencyInTrade( item )\n\t{\n\t\ttry\n\t\t{\n\t\t\t// Make sure this item can actually be traded\n\t\t\tconst appName = window.g_rgPartnerAppContextData[ item.appid ].name;\n\t\t\tconst errorTitle = 'Cannot Add \"' + item.name + '\" to Trade';\n\n\t\t\tswitch( window.g_rgPartnerAppContextData[ item.appid ].trade_permissions )\n\t\t\t{\n\t\t\t\tcase 'NONE':\n\t\t\t\t\toriginalShowAlertDialog( errorTitle, window.g_strTradePartnerPersonaName + ' cannot trade items in ' + appName + '.' );\n\t\t\t\t\treturn;\n\n\t\t\t\tcase 'SENDONLY':\n\t\t\t\tcase 'SENDONLY_FULLINVENTORY':\n\t\t\t\t\tif( !item.is_their_item )\n\t\t\t\t\t{\n\t\t\t\t\t\toriginalShowAlertDialog( errorTitle, window.g_strTradePartnerPersonaName + ' cannot receive items in ' + appName + ( window.g_rgPartnerAppContextData[ item.appid ].trade_permissions === 'SENDONLY_FULLINVENTORY' ? ' because their inventory is full' : '' ) + '.' );\n\t\t\t\t\t\treturn;\n\t\t\t\t\t}\n\n\t\t\t\t\tbreak;\n\n\t\t\t\tcase 'RECEIVEONLY':\n\t\t\t\t\tif( item.is_their_item )\n\t\t\t\t\t{\n\t\t\t\t\t\toriginalShowAlertDialog( errorTitle, window.g_strTradePartnerPersonaName + ' cannot send items in ' + appName + '.' );\n\t\t\t\t\t\treturn;\n\t\t\t\t\t}\n\n\t\t\t\t\tbreak;\n\t\t\t}\n\t\t}\n\t\tcatch( ex )\n\t\t{\n\t\t\t// don't care!\n\t\t}\n\n\t\toriginalSetAssetOrCurrencyInTrade.apply( this, arguments );\n\t};\n\n\t/**\n\t * @param {string} strTitle\n\t * @param {string} strDescription\n\t */\n\twindow.ShowAlertDialog = function SteamDB_ShowAlertDialog( strTitle, strDescription )\n\t{\n\t\tconst eresult = strDescription.match( /\\(([0-9]+)\\)$/ );\n\t\tif( eresult !== null )\n\t\t{\n\t\t\tlet explanation;\n\n\t\t\tswitch( +eresult[ 1 ] )\n\t\t\t{\n\t\t\t\tcase 2: explanation = 'There was an internal error when sending your trade offer.'; break;\n\t\t\t\tcase 11: explanation = 'This trade offer is not currently active. It may have been previously accepted or canceled.'; break;\n\t\t\t\tcase 16: explanation = 'The Steam Community servers did not get a timely reply from the economy server. Your offer may or may not have been sent.<br><br>Please check your sent trade offers.'; break;\n\t\t\t\tcase 20: explanation = 'The trade offer server is temporarily unavailable.'; break;\n\t\t\t\tcase 25: explanation = 'You cannot send this trade offer because you have exceeded your active offer limit.<br><br>You are limited to 5 outstanding trade offers to a single user, and 30 outstanding trade offers in total.<br><br>If you are accepting a trade offer, then your inventory for a particular game may be full.'; break;\n\t\t\t\tcase 26: explanation = 'One or more of the items in this trade offer is no longer present in the inventory from which it is being requested.<br><br>Please check all items to ensure that they still exist and are tradable.'; break;\n\t\t\t}\n\n\t\t\tif( explanation )\n\t\t\t{\n\t\t\t\targuments[ 0 ] += ' Failed';\n\t\t\t\targuments[ 1 ] += '<p class=\"steamdb_trade_error\">' + explanation + '</p>';\n\t\t\t\targuments[ 1 ] += '<a href=\"https://steamdb.info/extension/\" target=\"_blank\" class=\"steamdb_trade_error_explained\">(explained by SteamDB)</a>';\n\t\t\t}\n\t\t}\n\n\t\treturn originalShowAlertDialog.apply( this, arguments );\n\t};\n} )() );\n","scripts/community/agecheck_injected.js":"'use strict';\n\n( ( () =>\n{\n\tif( 'AcceptAppHub' in window && 'Proceed' in window )\n\t{\n\t\twindow.Proceed();\n\t}\n} )() );\n","scripts/community/boostercreator_injected.js":"'use strict';\n\n/** @type {HTMLSelectElement} */\nconst gameSelector = document.querySelector( '#booster_game_selector' );\n\nif( gameSelector )\n{\n\t// Add an event listener to catch when the game selector changes and emit new rgBoosterData\n\tgameSelector.addEventListener( 'change', emitBoosterAvailableDate );\n\n\t// Emit rgBoosterData for current selection when the script loads\n\temitBoosterAvailableDate();\n}\n\nfunction emitBoosterAvailableDate( )\n{\n\tconst selectedGame = gameSelector.value;\n\tconst rgBoosterData = window.CBoosterCreatorPage.sm_rgBoosterData[ selectedGame ];\n\n\tgameSelector.dispatchEvent( new CustomEvent( 'steamdb-booster-game-change', { detail: rgBoosterData } ) );\n}\n"};
const CSS_FILES = {"styles/global.css":".steamdb_options_link .ico16 {\n\tbackground: none;\n}\n\n.steamdb_options_link:hover .ico16 {\n\tfilter: invert(1);\n}\n\n.steamdb_downtime {\n\tcolor: #fff;\n\tbackground-color: #c0392b;\n\tline-height: 24px;\n\tpadding: 10px;\n\tfont-family:\n\t\tsystem-ui,\n\t\t-apple-system,\n\t\t\"Segoe UI\",\n\t\tRoboto,\n\t\t\"Helvetica Neue\",\n\t\t\"Noto Sans\",\n\t\t\"Liberation Sans\",\n\t\tArial,\n\t\tsans-serif;\n\tfont-size: 20px;\n\ttext-align: center;\n}\n\n.steamdb_downtime a {\n\ttext-decoration: underline;\n\tcolor: #ffee58;\n}\n\n.steamdb_downtime a:focus,\n.steamdb_downtime a:hover {\n\tcolor: #99fff5;\n}\n\n.steamdb_trade_error {\n\tmargin-top: 2em;\n\tcolor: #ffee58;\n}\n\n.steamdb_trade_error_explained {\n\tfont-style: italic;\n\tfont-size: 90%;\n\tcolor: #ccc;\n}\n\n.steamdb_trade_error_explained:hover {\n\ttext-decoration: underline;\n}\n\n.steamdb_open_desktop_app {\n\tdisplay: inline-block;\n\tpadding: 0 9px;\n\tmargin-left: 4px;\n\tbackground-color: #5c7e10;\n\tcolor: #e5e4dc;\n\n\t&:hover {\n\t\tbackground-color: #6c9018;\n\t\tcolor: #fff;\n\t\ttransition-property: background;\n\t\ttransition-duration: 250ms;\n\t\tcursor: pointer;\n\t}\n}\n","styles/store.css":"a.steamdb_link:hover {\n\ttext-decoration: underline;\n}\n\n.game_area_purchase_game a.steamdb_link,\nhtml.responsive .game_area_purchase_game a.steamdb_link {\n\tcolor: #ebebeb !important;\n}\n\n.steamdb_error_link {\n\tmargin-top: 25px;\n\ttext-align: center;\n}\n\n.steamdb_agecheck_hint {\n\tmargin-top: 25px;\n\ttext-align: center;\n}\n\n.steamdb_agecheck_hint a {\n\ttext-decoration: underline;\n}\n\n.game_area_purchase_game .steamdb_link {\n\tposition: absolute;\n\tleft: 0;\n\ttop: 10px;\n}\n\n.game_area_purchase_game .steamdb_link[hidden] {\n\tvisibility: hidden;\n\tpointer-events: none;\n}\n\n.game_purchase_sub_dropdown .steamdb_link {\n\tposition: absolute;\n\ttop: unset;\n\tbottom: -9px;\n\tleft: 16px;\n}\n\n.linkbar_steamdb {\n\tdisplay: none !important;\n}\n\n@media (max-width: 500px) {\n\t.game_purchase_sub_dropdown .steamdb_link {\n\t\tposition: relative;\n\t\ttop: unset;\n\t\tbottom: unset;\n\t\tleft: unset;\n\t\tmargin-bottom: 20px;\n\t}\n\n\thtml.responsive .game_purchase_action .steamdb_link {\n\t\tposition: relative;\n\t\talign-self: start;\n\t\tmargin-right: auto;\n\t}\n\n\thtml.responsive .linkbar_steamdb {\n\t\tdisplay: block !important;\n\t}\n}\n\n#widget .steamdb_link {\n\tvertical-align: 6px;\n\tmargin-left: 10px;\n}\n\n.btn_steamdb .ico16 {\n\tbackground: none;\n}\n\n.date:not(:hover) .steamdb_last_update_old {\n\tcolor: #f44336;\n}\n\n.steamdb_stats {\n\tfont-family: \"Motiva Sans\", Arial, Helvetica, sans-serif;\n}\n\n.steamdb_stats .block_content_inner {\n\tdisplay: flex;\n\talign-items: center;\n\tjustify-content: space-between;\n\tgap: 5px;\n}\n\n.steamdb_stats_logo {\n\twidth: 54px;\n\theight: 54px;\n\topacity: 0.5;\n\ttransition: opacity 0.1s ease-in-out;\n}\n\n.steamdb_stats:hover .steamdb_stats_logo {\n\topacity: 1;\n}\n\n.steamdb_stats_grid {\n\tdisplay: grid;\n\tgrid-template-columns: min-content 1fr;\n\tgap: 2px 10px;\n\twhite-space: nowrap;\n\tfont-size: 12px;\n\tcolor: #8f98a0;\n}\n\n.steamdb_stats_number {\n\tfont-weight: bold;\n\tcolor: #67c1f5;\n}\n\n.steamdb_stats p:last-child {\n\tmargin-bottom: 0;\n}\n\n.steamdb_last_update {\n\tpadding-bottom: 13px;\n}\n\n.steamdb_last_update .date {\n\tunicode-bidi: plaintext;\n}\n\n.glance_ctn .release_date + .steamdb_last_update {\n\tmargin-top: -13px;\n}\n\n.steamdb_last_update a {\n\tdisplay: block;\n}\n\n#error_display .steamdb_registerkey_lineitem {\n\tmargin-top: 20px;\n}\n\n.steamdb_registerkey_lineitem img {\n\twidth: 16px;\n\theight: 16px;\n\tmargin-right: 5px;\n\tvertical-align: text-top;\n}\n\n.steamdb_prices {\n\tbackground-color: rgb(0 0 0 / 20%);\n\tborder-radius: 4px;\n\tmargin-bottom: 10px;\n\tpadding: 8px 16px;\n\tfont-family: \"Motiva Sans\", Arial, Helvetica, sans-serif;\n\tcolor: #c6d4df;\n\tdisplay: flex;\n\tgap: 10px;\n}\n\n.steamdb_prices_bottom {\n\tfont-style: italic;\n\tfont-size: 12px;\n\tcolor: #8f98a0;\n}\n\n.steamdb_prices img {\n\talign-self: center;\n\twidth: 32px;\n\theight: 32px;\n\topacity: 0.5;\n\ttransition: opacity 0.1s ease-in-out;\n}\n\n.steamdb_prices:hover img {\n\topacity: 1;\n}\n\n.steamdb_prices:hover .steamdb_prices_top {\n\ttext-decoration: underline;\n}\n\n.steamdb_prices:hover .steamdb_prices_bottom {\n\tcolor: #c6d4df;\n}\n\n.steamdb_prices_top b {\n\tfont-weight: bold;\n\tcolor: #a3cf06;\n\tunicode-bidi: plaintext;\n}\n\n.steamdb_rating.steamdb_rating_good {\n\tcolor: #6c3 !important;\n}\n\n.steamdb_rating.steamdb_rating_average {\n\tcolor: #fc3 !important;\n}\n\n.steamdb_rating.steamdb_rating_poor {\n\tcolor: #e60 !important;\n}\n\n.steamdb_rating.steamdb_rating_white {\n\tcolor: #aaa !important;\n}\n\na.steamdb_rating:hover {\n\tcolor: #fff;\n}\n\n.steamdb_already_in_library_link {\n\tcolor: inherit;\n}\n\n.steamdb_already_in_library_link:hover {\n\tcolor: #fff;\n\ttext-decoration: underline;\n}\n\n.steamdb_already_in_library_collapse {\n\tdisplay: flex;\n\talign-items: center;\n\tjustify-content: center;\n\tposition: absolute;\n\tright: 0;\n\ttop: 0;\n\theight: 100%;\n\tpadding: 0 10px;\n\tborder: 0;\n\tbackground: transparent;\n\tcursor: pointer;\n}\n\n.steamdb_already_in_library_collapse:hover,\n.steamdb_already_in_library_collapse:focus {\n\tbackground: hsl(73deg 94% 42% / 50%);\n}\n\n.steamdb_already_in_library_collapse > .graph_toggle_icon {\n\tmargin: 0;\n}\n\n.steamdb_cheat_queue {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 8px 15px;\n}\n\n.steamdb_cheat_queue.discovery_queue_customize_ctn {\n\tmargin-bottom: 0;\n\tborder-bottom: 0;\n}\n\n.steamdb_cheat_queue .btn_medium {\n\tmargin: 0;\n}\n\n.steamdb_cheat_queue_text {\n\tmargin-right: auto;\n}\n\n/**\n * Fix date not fitting after we insert subid links\n */\n.account_table th {\n\tmin-width: 100px;\n}\n\n@media (max-width: 500px) {\n\t.steamdb_cheat_queue {\n\t\tflex-wrap: wrap;\n\t}\n\n\thtml.responsive .responsive_apppage_details_left.block.steamdb_stats {\n\t\tbackground-color: #1b2838 !important;\n\t\tborder-radius: 4px;\n\t\tpadding: 0 !important;\n\n\t\t.block_content_inner {\n\t\t\tmargin: 0;\n\t\t\tpadding: 6px 8px;\n\t\t}\n\t}\n}\n\n.steamdb_dev_pub_link {\n\tdisplay: inline-flex;\n\tmargin-left: 5px;\n\twidth: 14px;\n\theight: 14px;\n\tvertical-align: text-top;\n\topacity: 0.5;\n\ttransition: opacity 0.1s ease-in-out;\n\n\t&:hover {\n\t\topacity: 1;\n\t}\n}\n","styles/account_licenses.css":"table.account_table th.steamdb_license_id_col,\ntable.account_table td.steamdb_license_id_col {\n\twidth: 5em;\n}\n\ntable.account_table td.steamdb_license_id_col a {\n\tcolor: inherit;\n}\n","styles/community.css":"/**\n * Valve has these styles inlined, instead of having them in their .css\n */\n.apphub_OtherSiteInfo .btn_medium {\n\tposition: relative;\n\tz-index: 1;\n}\n\n/**\n * Fix game group logo overflowing on old group page\n */\n#oggLogo img {\n\theight: 200px;\n}\n\n/**\n * We make it clickable\n */\na.apphub_NumInApp {\n\ttext-decoration: underline;\n}\n\na.apphub_NumInApp:hover {\n\ttext-decoration: none;\n\tcolor: #00e676;\n}\n\n.btn_steamdb.btn_medium .ico16 {\n\tbackground: none;\n\tvertical-align: -10px; /* ugh */\n}\n\n.steamdb_ogg_icon {\n\twidth: 16px;\n\theight: 16px;\n}\n\n.steamdb_popup_icon {\n\twidth: 18px;\n\theight: 18px;\n}\n\n.steamdb_self_profile {\n\twidth: 16px;\n\theight: 16px;\n\tmargin: 7px 0;\n\tvertical-align: top;\n}\n\n.steamdb_drops_remaining {\n\tborder-radius: 2px;\n\tdisplay: inline-block;\n\tbackground: rgb(0 0 0 / 30%);\n\tpadding: 1px 5px;\n\tfont-size: 12px;\n\tline-height: 20px;\n}\n\n.profile_small_header_additional.steamdb {\n\tmargin-top: 40px;\n}\n\n.steamdb_gamecards_inventorylink {\n\tdisplay: flex;\n\tflex-wrap: wrap;\n\tgap: 4px;\n\talign-items: center;\n}\n\n.steamdb_reveal_spoilers_button {\n\tcursor: pointer;\n\talign-items: center;\n\tgap: 5px;\n}\n\n.steamdb_reveal_spoilers_button:has(input:checked) {\n\tbackground: #2d6bcd;\n\tcolor: #fff;\n}\n\n.steamdb_reveal_spoilers_button > input {\n\tmargin: 0;\n\tcolor-scheme: dark;\n\tcursor: pointer;\n}\n\nspan.bb_spoiler.steamdb_spoiler_revealed {\n\tbackground-color: rgb(0 0 0 / 50%);\n\tcolor: #fff;\n}\n\nspan.bb_spoiler.steamdb_spoiler_revealed > span {\n\tvisibility: visible;\n}\n","styles/inventory.css":"body {\n\t--steamdb-quick-sell-height: 156px;\n}\n\n.steamdb_sold > img {\n\tfilter: grayscale(1) opacity(0.5);\n}\n\n.steamdb_confirm_listed::before,\n.steamdb_confirm_mobile::before,\n.steamdb_confirm_email::before {\n\tdisplay: block;\n\tpadding: 4px 0;\n\tbackground: #000;\n\tbottom: calc(50% - 18px);\n\tposition: absolute;\n\tcontent: \"CONFIRM\\aON MOBILE\";\n\tcolor: #fff;\n\ttext-align: center;\n\tfont-weight: 400;\n\tfont-size: 14px;\n\tline-height: 1;\n\tfont-family: \"Motiva Sans\", Arial, Helvetica, sans-serif;\n\tz-index: 1;\n\twhite-space: pre;\n\twidth: 100%;\n}\n\n.steamdb_confirm_email::before {\n\tcontent: \"CONFIRM\\aBY EMAIL\";\n}\n\n.steamdb_confirm_listed::before {\n\tcontent: \"LISTED\\aON MARKET\";\n}\n\nsteamdb-iteminfo-footer {\n\tdisplay: block;\n\tpadding: 8px;\n\tfont-variant-numeric: tabular-nums;\n\tborder: 2px solid #2d3687;\n\tborder-top: 0;\n\tbackground: #161920;\n\tbackground-repeat: no-repeat;\n\t/* stylelint-disable-next-line declaration-property-value-no-unknown */\n\tbackground-image: radial-gradient(\n\t\t600px 400px at top right in oklch,\n\t\t#191c37,\n\t\t#171724,\n\t\t#161920\n\t);\n\n\t&[hidden] {\n\t\tdisplay: none;\n\t}\n\n\t.steamdb_gift_info {\n\t\tdisplay: flex;\n\t\tgap: 10px;\n\t}\n\n\t.steamdb_quicksell {\n\t\tmin-height: var(--steamdb-quick-sell-height);\n\t\ttransition: opacity 0.2s ease-in;\n\t\topacity: 0;\n\n\t\t&.steamdb_quicksell_visible {\n\t\t\topacity: 1;\n\t\t}\n\n\t\t.steamdb_order_header {\n\t\t\tdisplay: flex;\n\t\t\tjustify-content: space-between;\n\t\t\tgap: 10px;\n\n\t\t\t.steamdb_icon {\n\t\t\t\twidth: 24px;\n\t\t\t\theight: 24px;\n\t\t\t\tflex-shrink: 0;\n\t\t\t}\n\t\t}\n\n\t\t.steamdb_order_row_clickable {\n\t\t\tcursor: pointer;\n\t\t\tcolor: #bbb;\n\n\t\t\t&:hover {\n\t\t\t\tbackground: #000;\n\t\t\t\tcolor: #fff;\n\t\t\t\ttext-decoration: underline;\n\t\t\t}\n\t\t}\n\n\t\t.steamdb_sell_summary {\n\t\t\tcursor: pointer;\n\t\t\tfont-size: 15px;\n\t\t\tcolor: #bbb;\n\n\t\t\t.steamdb_orders_header_promote {\n\t\t\t\tfont-weight: bold;\n\t\t\t\tcolor: #fff;\n\t\t\t}\n\n\t\t\t&:hover {\n\t\t\t\tcolor: #fff;\n\t\t\t\ttext-decoration: underline;\n\t\t\t}\n\t\t}\n\n\t\t.steamdb_buy_summary {\n\t\t\tcursor: pointer;\n\t\t\tfont-size: 12px;\n\t\t\tcolor: #999;\n\n\t\t\t.steamdb_orders_header_promote {\n\t\t\t\tfont-weight: bold;\n\t\t\t\tcolor: #ddd;\n\t\t\t}\n\n\t\t\t&:hover {\n\t\t\t\tcolor: #fff;\n\t\t\t\ttext-decoration: underline;\n\t\t\t}\n\t\t}\n\n\t\t.steamdb_orders_hover_text {\n\t\t\tdisplay: inline-block;\n\t\t\tmargin: 8px 0;\n\t\t\tpadding: 0 8px;\n\t\t\tfont-size: 15px;\n\t\t\tborder-radius: 6px;\n\t\t\tfont-weight: bold;\n\t\t\tcolor: #d2e885;\n\t\t\tborder: 1px solid #799905;\n\t\t\topacity: 0.3;\n\t\t\ttransition: opacity 0.2s;\n\t\t\twhite-space: nowrap;\n\t\t\toverflow: hidden;\n\t\t\ttext-overflow: ellipsis;\n\t\t\tmax-width: 100%;\n\t\t\tbox-sizing: border-box;\n\n\t\t\t> span {\n\t\t\t\tcolor: #a4d7f5;\n\t\t\t}\n\n\t\t\t&.steamdb_hover_visible {\n\t\t\t\topacity: 1;\n\t\t\t}\n\t\t}\n\n\t\t.steamdb_orders_table {\n\t\t\twidth: 100%;\n\t\t\tfont-size: 12px;\n\t\t\tline-height: 1.5;\n\t\t\tborder-spacing: 0;\n\n\t\t\ttr:nth-child(odd):not(:first-child) {\n\t\t\t\tbackground-color: rgb(255 255 255 / 2%);\n\t\t\t}\n\n\t\t\tth {\n\t\t\t\tfont-size: 10px;\n\t\t\t}\n\n\t\t\tth,\n\t\t\ttd {\n\t\t\t\ttext-align: left;\n\t\t\t\tpadding: 0 4px;\n\t\t\t}\n\t\t}\n\n\t\t.steamdb_multi_sell {\n\t\t\theight: 24px;\n\t\t\tpadding-left: 12px;\n\t\t\tpadding-right: 12px;\n\t\t\tmargin-top: 12px;\n\t\t\tborder-radius: 2px;\n\t\t\tfont-size: 12px;\n\t\t\tline-height: 16px;\n\t\t\tletter-spacing: 0;\n\t\t\tmin-width: 100%;\n\t\t\tbox-sizing: border-box;\n\t\t\tdisplay: inline-flex;\n\t\t\tjustify-content: center;\n\t\t\talign-items: center;\n\t\t\tcursor: pointer;\n\t\t\tbackground: #3d4450;\n\t\t\tcolor: white;\n\t\t\ttransition-property: opacity, background, color, box-shadow;\n\t\t\ttransition-duration: 0.2s;\n\t\t\ttransition-timing-function: ease-out;\n\n\t\t\t&:hover {\n\t\t\t\tbackground: #67707b;\n\t\t\t}\n\t\t}\n\t}\n\n\t.steamdb_badge_info + .steamdb_quicksell {\n\t\tmargin-top: 10px;\n\t}\n}\n\n/**\n * Fix Valve's responsive style removing width/height which breaks gems display\n */\n.trade_item_box .item {\n\taspect-ratio: 1 / 1;\n}\n","styles/achievements.css":"/**\n * Make the scrollbar stable so the page doesn't shift when collapsing all elements\n */\nhtml {\n\tscrollbar-gutter: stable;\n}\n\n.achieveRow .compareImg {\n\tposition: relative;\n\tfont-size: 0; /* fix incorrect extra padding */\n}\n\n.achieveRow:not(.unlocked) .compareImg::before {\n\tcontent: \"\";\n\tbackground-image: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32'%3E%3Cpath fill='%2366C0F4' fill-rule='evenodd' d='M27 26v-2h-1.75l-1.5 2H27zm0 1a3.002 3.002 0 0 1-3.009 3H9.01A3.008 3.008 0 0 1 6 27h21zM6 26v-2h3.25l-1.5 2H6zm2.75 0l1.5-2h2l-1.5 2h-2zm3 0l1.5-2h2l-1.5 2h-2zm3 0l1.5-2h2l-1.5 2h-2zm3 0l1.5-2h2l-1.5 2h-2zm3 0l1.5-2h2l-1.5 2h-2zM27 23v-5.99c0-1.66-1.34-3.005-3-3.01v-3.5a7.5 7.5 0 1 0-15 0V14c-1.658.005-3 1.34-3 3.01V23h21zm-15-9v-3.5C12 8.01 14.015 6 16.5 6c2.48 0 4.5 2.015 4.5 4.5V14h-9z'/%3E%3C/svg%3E%0A\");\n\tbackground-size: 24px 24px;\n\twidth: 24px;\n\theight: 24px;\n\tdisplay: block;\n\tposition: absolute;\n\tleft: 5px;\n\ttop: 22px;\n}\n\n#topSummaryAchievements .compareVal {\n\tmargin-top: 10px;\n}\n\n.steamdb_global_achievements_page {\n\tpadding: 0 !important;\n}\n\n.steamdb_global_achievements_page #compareAvatar {\n\tdisplay: none;\n}\n\n.steamdb_global_achievements_page #headerContent {\n\tmargin-left: 0;\n}\n\n.steamdb_achievement_spoiler {\n\tfilter: brightness(3) blur(6px);\n}\n\n.steamdb_achievement_image.steamdb_achievement_spoiler {\n\tfilter: grayscale(1) blur(6px);\n}\n\n.steamdb_achievement:hover .steamdb_achievement_spoiler {\n\tfilter: unset;\n}\n\n.steamdb_stats_extra_tabs {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 12px;\n}\n\n.steamdb_stats_extra_tabs_native {\n\tjustify-content: flex-end;\n\tmargin: 8px 0;\n}\n\n.steamdb_stats_extra_tabs > a {\n\tdisplay: flex;\n}\n\n.steamdb_stats_tab_icon {\n\twidth: 22px;\n\theight: 22px;\n}\n\n.steamdb_achievements_group {\n\tmargin-bottom: 40px;\n}\n\n.steamdb_achievements_group > summary {\n\tdisplay: flex;\n}\n\n.steamdb_achievements_title {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 15px;\n\tcolor: #fff;\n\tmargin-bottom: 15px;\n\toverflow-wrap: anywhere;\n}\n\n.steamdb_achievements_group .steamdb_achievements_game_logo_contain {\n\tposition: relative;\n\tdisplay: flex;\n}\n\n.steamdb_achievements_group .steamdb_achievements_game_logo {\n\twidth: 184px;\n\theight: 69px;\n}\n\n.steamdb_achievements_game_name {\n\tfont-weight: bold;\n\tfont-size: 21px;\n}\n\n.steamdb_achievements_update_name {\n\tcolor: #83868a;\n\tfont-size: 16px;\n}\n\n.steamdb_completed_achievements_icon {\n\tposition: absolute;\n\tleft: -12px;\n\tbottom: -12px;\n\twidth: 40px;\n\theight: 40px;\n}\n\n.steamdb_fold_button,\n.steamdb_done_button {\n\tmargin-left: auto;\n\tbackground: none;\n\tborder: none;\n\tcolor: #83868a;\n\tdisplay: flex;\n\tplace-content: center;\n\tcursor: pointer;\n\tpadding: 0;\n}\n\n.steamdb_hide_earned_achievements .steamdb_done_button {\n\tcolor: #5aa9d6;\n}\n\n.steamdb_fold_button:hover,\n.steamdb_fold_button:focus,\n.steamdb_done_button:hover,\n.steamdb_done_button:focus {\n\tcolor: #1a9fff;\n}\n\n.steamdb_stats_extra_tabs .steamdb_fold_button,\n.steamdb_stats_extra_tabs .steamdb_done_button {\n\tmargin-left: 30px;\n}\n\n.steamdb_stats_extra_tabs .steamdb_done_button + .steamdb_fold_button {\n\tmargin-left: 0;\n}\n\n.steamdb_achievements_list {\n\tfont-weight: 700;\n\tcolor: #83868a;\n}\n\n.steamdb_achievements_list + .steamdb_achievements_list {\n\tmargin-top: 10px;\n}\n\n.steamdb_achievements_list > summary {\n\tcursor: pointer;\n\tmargin-bottom: 4px;\n}\n\n.steamdb_achievements_list > summary:hover {\n\tcolor: #fff;\n}\n\n.steamdb_achievements_sort_button {\n\tfloat: right;\n\tbackground: #3d4450;\n\tborder: 0;\n\tborder-radius: 2px;\n\tcolor: #fff;\n\tcursor: pointer;\n\tpadding: 4px 10px;\n}\n\n.steamdb_achievements_sort_button:hover {\n\tbackground: #4a5261;\n}\n\n.steamdb_achievement {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 8px;\n\tpadding: 4px;\n\tpadding-right: 8px;\n\tmargin-bottom: 8px;\n\tbackground-color: #23262e;\n\tposition: relative;\n}\n\n.steamdb_achievement[hidden] {\n\tdisplay: none;\n}\n\n.steamdb_achievement_global_progress_overlay {\n\tbackground: linear-gradient(\n\t\tto right,\n\t\t#23262e 40px,\n\t\t#31343e 40px,\n\t\t#31343e var(--steamdb-progress),\n\t\t#23262e var(--steamdb-progress)\n\t);\n}\n\n.steamdb_achievement_image {\n\twidth: 58px;\n\theight: 58px;\n\tz-index: 1;\n}\n\n.steamdb_achievement_image_glow {\n\tbox-shadow:\n\t\t0 0 2px 1px rgb(255 184 78 / 60%),\n\t\t0 0 16px 1px rgb(255 184 78 / 40%);\n}\n\n.steamdb_achievement h3,\n.steamdb_achievement h5,\n.steamdb_achievement h6 {\n\tmargin: 0;\n}\n\n.steamdb_achievement h3 {\n\tfont-size: 16px;\n\tfont-weight: 500;\n\tcolor: #dcdedf;\n\toverflow-wrap: anywhere;\n\tz-index: 1;\n}\n\n.steamdb_achievement h5 {\n\tfont-size: 12px;\n\tfont-weight: 400;\n\tcolor: #b8bcbf;\n\toverflow-wrap: anywhere;\n\tz-index: 1;\n}\n\n.steamdb_achievement h6 {\n\tfont-size: 12px;\n\tfont-weight: 400;\n\tcolor: #8b929a;\n}\n\n.steamdb_hide_earned_achievements .steamdb_earned_achievement {\n\tdisplay: none;\n}\n\n.steamdb_achievement_checkmark {\n\tdisplay: flex;\n\talign-items: center;\n\tjustify-content: center;\n\twidth: 20px;\n\tpadding: 6px;\n\tflex-shrink: 0;\n}\n\n.steamdb_achievement_checkmark > svg {\n\twidth: 20px;\n\tfill: #fff;\n}\n\n.steamdb_achievement_status {\n\tdisplay: flex;\n\tflex-direction: column;\n\tgap: 5px;\n\tmargin-left: auto;\n\ttext-align: right;\n\tfont-size: 12px;\n\tfont-weight: 400;\n\tcolor: #8b929a;\n}\n\n.steamdb_achievement_status_row {\n\tdisplay: flex;\n\talign-items: center;\n\tjustify-content: end;\n\tgap: 8px;\n}\n\n.steamdb_achievement_status_avatar {\n\theight: 24px;\n}\n\n.steamdb_achievement_status_locked .steamdb_achievement_status_avatar {\n\topacity: 0.2;\n}\n\n.steamdb_achievement_status_row_compare {\n\tcolor: #ffcc6a;\n}\n\n.steamdb_achievement_unlock_global {\n\tmargin-left: auto;\n\ttext-align: right;\n\tfont-size: 14px;\n\tfont-weight: 700;\n\tcolor: #fff;\n\tz-index: 1;\n}\n\n.steamdb_achievement_progress {\n\tdisplay: flex;\n\tgap: 10px;\n\tmargin-left: auto;\n\tfont-size: 12px;\n\tfont-weight: 400;\n\tcolor: #b8bcbf;\n\ttext-align: right;\n\twhite-space: nowrap;\n}\n\n.steamdb_achievement_progress_info {\n\twidth: 100%;\n}\n\n.steamdb_achievement_progress_compare {\n\tcolor: #ffcc6a;\n}\n\n.steamdb_achievements_name_container .steamdb_achievement_progress_compare {\n\tmargin-top: 10px;\n}\n\n.steamdb_achievements_title .steamdb_achievement_progress {\n\ttext-align: left;\n}\n\n.steamdb_achievement_progress_avatar {\n\theight: 26px;\n\talign-self: center;\n}\n\n.steamdb_achievement_progressbar {\n\tborder-radius: 10px;\n\theight: 8px;\n\twidth: 200px;\n\tmargin-top: 4px;\n\tbackground: #3d4450;\n\toverflow: hidden;\n}\n\n.achieveBar.steamdb_achievement_progressbar {\n\twidth: 100%;\n\tpadding: 0;\n\tborder: 0;\n}\n\n.achieveBar.steamdb_achievement_progressbar .achieveBarProgress,\n.steamdb_achievement_progressbar_inner {\n\theight: 100%;\n\tborder-top-right-radius: 10px;\n\tborder-bottom-right-radius: 10px;\n\tbackground: #1a9fff;\n\twidth: 0%;\n}\n\n.steamdb_achievement_progressbar.steamdb_achievement_progress_compare\n\t.achieveBarProgress,\n.steamdb_achievement_progress_compare .steamdb_achievement_progressbar_inner {\n\tbackground: #ffcc6a;\n}\n\n.steamdb_achievement_groups_disclaimer {\n\tdisplay: flex;\n\tgap: 8px;\n\talign-items: center;\n\tjustify-content: center;\n\tmargin-left: 16px;\n\tmargin-top: 100px;\n}\n\n.steamdb_achievement_groups_disclaimer > img {\n\twidth: 32px;\n\theight: 32px;\n}\n\n.steamdb_achievement_groups_disclaimer:not(:hover) img {\n\tfilter: grayscale(1) brightness(0.5);\n}\n\n.steamdb_achievement_groups_disclaimer > a {\n\tfont-style: italic;\n\tcolor: inherit;\n}\n\n.steamdb_achievement_groups_disclaimer > a:hover {\n\ttext-decoration: underline;\n}\n\n.steamdb_achievement_search {\n\tdisplay: flex;\n\talign-items: center;\n\tgap: 12px;\n\tmargin-bottom: 16px;\n}\n\n.steamdb_achievement_search > input {\n\tbackground: #1b2838;\n\tcolor: #fff;\n\tborder: 1px solid #000;\n\tborder-radius: 6px;\n\tflex: 1;\n\tmin-width: 0;\n\tfont: inherit;\n\tbox-sizing: border-box;\n\tpadding: 7px 10px 7px 36px;\n\tbackground-image: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'/%3E%3Cpath d='m21 21-4.3-4.3'/%3E%3C/svg%3E\");\n\tbackground-size: 16px;\n\tbackground-position: 10px center;\n\tbackground-repeat: no-repeat;\n}\n\n.steamdb_achievement_search > input:focus {\n\tborder-color: #417b9c;\n\toutline: none;\n}\n\n.steamdb_achievement_search > input::-webkit-search-cancel-button {\n\topacity: 1;\n}\n\n@media (max-width: 600px) {\n\t.steamdb_achievement_search {\n\t\tflex-wrap: wrap;\n\t}\n\n\t.steamdb_achievement_search > .steamdb_stats_extra_tabs {\n\t\tflex-basis: 100%;\n\t\tjustify-content: flex-end;\n\t}\n\n\t.steamdb_achievements_title {\n\t\tflex-flow: row wrap;\n\t}\n\n\t.steamdb_achievements_name_container {\n\t\torder: 2;\n\t\tflex-basis: 100%;\n\t}\n\n\t.steamdb_achievement_progressbar {\n\t\tmax-width: 200px;\n\t\twidth: 100%;\n\t}\n\n\t.steamdb_achievement_image_compare {\n\t\tdisplay: none;\n\t}\n}\n","styles/achievements_cs2.css":".steamdb_achievements_csrating {\n\twidth: 100%;\n\tborder-spacing: 0;\n\tborder: solid 1px #2c405b;\n\tcolor: #c6d4df;\n\tbackground-color: #1b2838;\n\tfont-variant-numeric: tabular-nums;\n}\n\n.steamdb_achievements_csrating_fold {\n\tcolor: #fff;\n\tcursor: pointer;\n\twidth: fit-content;\n}\n\n.steamdb_achievements_csrating-value {\n\tfont-weight: bold;\n}\n\n.steamdb_achievements_csrating tr:nth-child(odd) {\n\tbackground-color: rgb(0 0 0 / 20%);\n}\n\n.steamdb_achievements_csrating tr:hover {\n\tbackground-color: rgb(255 255 255 / 20%);\n}\n\n.steamdb_achievements_csrating th {\n\tbackground-color: #0197cf;\n\tpadding-left: 10px;\n\ttext-align: left;\n}\n\n.steamdb_achievements_csrating .steamdb_achievements_csrating_season {\n\tbackground-color: #417a9b;\n\ttext-align: center;\n}\n\n.steamdb_achievements_csrating td {\n\tpadding: 10px;\n}\n\n.steamdb_achievements_csrating_negative {\n\tcolor: #f44336;\n}\n\n.steamdb_achievements_csrating_positive {\n\tcolor: #0b8;\n}\n\n.steamdb_achievements_csrating_significant {\n\tfont-weight: bold;\n}\n\n.steamdb_achievements_csrating_graph {\n\tdisplay: block;\n\theight: 200px;\n\twidth: 100%;\n}\n\n.steamdb_achievements_csrating_graph_slider {\n\tcolor-scheme: dark;\n\tdirection: rtl;\n\twidth: 100%;\n\tmargin: 2px 0;\n}\n\n.community_tooltip.steamdb_achievements_csrating_graph_tooltip {\n\tdisplay: none;\n\tposition: absolute;\n\twhite-space: pre;\n\tfont-size: 14px;\n\tfont-weight: 500;\n\tz-index: 9999;\n}\n","styles/boostercreator.css":"#booster_available_date {\n\tcolor: #d94126;\n\tmargin-top: 8px;\n}\n","styles/appicon.css":".apphub_AppIcon {\n\tdisplay: block !important;\n\tposition: relative;\n\theight: 32px;\n\twidth: 32px;\n\tfloat: left;\n\tmargin-right: 10px;\n}\n\n.apphub_AppIcon > img {\n\theight: 32px;\n\twidth: 32px;\n\tborder-radius: 3px; /* hide the terrible jpeg rounded corner */\n}\n\n.game_page_background .apphub_AppIcon {\n\tmargin-top: 4px;\n}\n","styles/inventory-sidebar.css":"@media (min-width: 1450px) {\n\t/**\n\t* Make the scrollbar stable so the page doesn't shift when selecting items\n\t*/\n\thtml {\n\t\tscrollbar-gutter: stable;\n\t}\n\n\t.tabitems_ctn {\n\t\tfloat: left;\n\t\twidth: 242px;\n\t\tmargin-left: -259px;\n\t}\n\n\t.games_list_separator {\n\t\tborder: 1px solid #2c3235;\n\t\tmargin-top: 0;\n\t\tpadding: 8px 12px;\n\t}\n\n\t.games_list_separator:not(.actionable) {\n\t\tdisplay: none; /* Hide \"Active inventories\" header */\n\t}\n\n\t.games_list_tabs_ctn {\n\t\tborder: 1px solid #2c3235;\n\t\tpadding: 0;\n\t\tborder-radius: 0;\n\t}\n\n\t.games_list_tabs {\n\t\tpadding: 0;\n\t\tborder-radius: 0;\n\t\toverflow-y: auto;\n\t\tmax-height: min(100vh, 600px);\n\t}\n\n\t#tabcontent_inventory {\n\t\tfloat: right;\n\t\twidth: 924px;\n\t\tmargin-top: 0;\n\t}\n\n\t.games_list_tab,\n\ta.games_list_tab {\n\t\twidth: 100%;\n\t\tfloat: none;\n\t\tdisplay: flex;\n\t\tgap: 8px;\n\t\talign-items: center;\n\t\tbackground: unset;\n\t\tborder: 0 !important;\n\t\tborder-radius: 0 !important;\n\t}\n\n\t.games_list_tab > span,\n\ta.games_list_tab > span {\n\t\tpadding: 0;\n\t\tline-height: 1;\n\t}\n\n\t.games_list_tab_icon {\n\t\tmargin: 8px 0;\n\t}\n\n\t.games_list_tab_number {\n\t\tmargin-left: auto;\n\t}\n\n\t.games_list_tab:first-child {\n\t\tborder-top: 0;\n\t}\n\n\t.games_list_tab_separator,\n\t.games_list_tab_row_separator {\n\t\tdisplay: none;\n\t}\n\n\t.games_list_tab:hover,\n\ta.games_list_tab:hover {\n\t\tbackground: #4e7297;\n\t}\n\n\t.games_list_tab:hover .games_list_tab_name,\n\ta.games_list_tab:hover .games_list_tab_name {\n\t\ttext-decoration: underline;\n\t}\n\n\t.games_list_tab.active {\n\t\tbox-shadow: unset;\n\t\tbackground: #2c4056;\n\t\tposition: sticky;\n\t\ttop: 0;\n\t\tbottom: 0;\n\t}\n\n\t#mainContents::after {\n\t\tcontent: \"\";\n\t\tdisplay: table;\n\t\tclear: both;\n\t}\n}\n"};

/* ---------------- Options page ---------------- */
const OPTIONS_CSS = "*,\n*::before,\n*::after {\n\tbox-sizing: border-box;\n}\n\n[hidden] {\n\tdisplay: none !important;\n}\n\nhtml {\n\tcolor-scheme: dark;\n\tfont-size: 16px;\n\tbackground: #1b1b24;\n\taccent-color: #00aff4;\n\tscrollbar-gutter: stable;\n\tscrollbar-color: hsl(197deg 100% 30%) #1b1b24;\n\theight: 100%;\n}\n\nbody {\n\theight: 100%;\n\tmargin: 0;\n\tfont:\n\t\t1rem/1.5 system-ui,\n\t\t-apple-system,\n\t\t\"Segoe UI\",\n\t\tRoboto,\n\t\t\"Helvetica Neue\",\n\t\t\"Noto Sans\",\n\t\t\"Liberation Sans\",\n\t\tArial,\n\t\tsans-serif,\n\t\t\"Apple Color Emoji\",\n\t\t\"Segoe UI Emoji\",\n\t\t\"Segoe UI Symbol\",\n\t\t\"Noto Color Emoji\";\n\tcolor: #c6d4df;\n\tdisplay: flex;\n\tflex-direction: column;\n}\n\na {\n\tcolor: inherit;\n}\n\na:hover {\n\tcolor: #fff;\n}\n\n:target {\n\toutline: 3px solid #00aff4;\n\toutline-offset: 5px;\n}\n\nbutton {\n\tcursor: pointer;\n}\n\nh1,\nh2,\nh3,\nh4 {\n\tmargin: 0 0 0.5rem;\n\tfont-weight: normal;\n\tline-height: 1;\n}\n\nh1 {\n\tfont-size: 3rem;\n}\n\nh2 {\n\tfont-size: 2.5rem;\n}\n\nh3 {\n\tmargin-top: 3rem;\n\tfont-size: 1.75rem;\n\tfont-weight: 600;\n\tfont-style: italic;\n\tcolor: #fff;\n\ttext-transform: uppercase;\n}\n\nh4 {\n\tfont-size: 1.25rem;\n}\n\nh3:first-child {\n\tmargin-top: 0;\n}\n\np {\n\tmargin: 0 0 1rem;\n}\n\nsummary {\n\tcursor: pointer;\n}\n\nsummary:hover {\n\tcolor: #fff;\n\ttext-decoration: underline;\n}\n\n.muted {\n\tfont-size: 80%;\n\tcolor: #999;\n}\n\n.container {\n\tmargin: 0 auto;\n\tpadding: 1rem 2rem;\n\twidth: 100%;\n\tmax-width: 34rem;\n}\n\n.options-list {\n\tmargin-bottom: auto;\n}\n\n.built-in-checkboxes {\n\tmargin-top: 3rem;\n\tcolor: #888;\n}\n\nheader {\n\tpadding-top: 0.5rem;\n\tpadding-bottom: 0.5rem;\n\tborder-bottom: 1px solid #0197cf;\n\tbackground-color: #000;\n\tcolor: #fff;\n}\n\nheader .container {\n\tdisplay: flex;\n\talign-items: center;\n\tjustify-content: space-between;\n\tflex-wrap: wrap;\n\tgap: 1rem;\n}\n\nheader .logo {\n\tfont-size: 20px;\n}\n\nheader svg {\n\tvertical-align: middle;\n}\n\n#localization {\n\tbackground-color: #16161d;\n\tcolor: #888;\n\tdirection: ltr;\n}\n\n#localization .container {\n\tpadding-top: 0.3rem;\n\tpadding-bottom: 0.3rem;\n}\n\nfooter {\n\tmargin-top: 3rem;\n\tpadding-top: 3rem;\n\tpadding-bottom: 3rem;\n\tborder-top: 1px solid #0197cf;\n\tbackground-color: #000;\n\tcolor: #34c8fe;\n\ttext-align: center;\n}\n\nfooter svg {\n\tmargin-bottom: 1rem;\n}\n\nfooter p {\n\tmargin-bottom: 0.5rem;\n}\n\n.checkbox {\n\tdisplay: flex;\n\tgap: 0.4rem;\n\tmargin-top: 0.4rem;\n}\n\n:focus,\n.checkbox:focus {\n\toutline: solid;\n\toutline-color: #00aff4;\n\toutline-offset: 4px;\n\toutline-width: 2px;\n}\n\n.checkbox > input {\n\twidth: 1rem;\n\theight: 1rem;\n\tmargin: 0;\n\tmargin-top: 0.3rem;\n\tflex-shrink: 0;\n}\n\n#welcome {\n\tpadding-bottom: 1rem;\n\tmargin-top: 1rem;\n\tcolor: #34c8fe;\n\ttext-wrap: balance;\n\ttext-wrap: pretty;\n}\n\n#welcome h2 {\n\tfont-size: 1.3rem;\n\tfont-weight: bold;\n\tline-height: 1.4;\n\tmargin-bottom: 1rem;\n}\n\n#permissions {\n\tbackground: #000;\n\tcolor: #fff;\n\tborder-bottom: 0.4rem solid red;\n\tmargin-top: 1rem;\n\tpadding: 1rem;\n\tborder-top-left-radius: 1rem;\n\tborder-top-right-radius: 1rem;\n}\n\n#steamchina-permissions {\n\tmargin-top: 3rem;\n}\n\n#star {\n\tbackground: #000;\n\tcolor: #fff;\n\tmargin-top: 1rem;\n\tpadding: 1rem;\n\tborder-radius: 1rem;\n\tfont-weight: bold;\n}\n\n#js-get-steamchina-permissions,\n#js-get-permissions {\n\tappearance: none;\n\tborder: 0;\n\tborder-radius: 0.5rem;\n\tbackground: #0064ff;\n\tcolor: #fff;\n\tfont: inherit;\n\tfont-weight: bold;\n\tline-height: 1;\n\tpadding: 0.8rem 1rem;\n\twidth: 100%;\n}\n\n#js-get-steamchina-permissions:focus,\n#js-get-steamchina-permissions:hover,\n#js-get-permissions:focus,\n#js-get-permissions:hover {\n\tbackground: #00f;\n\tcolor: #fff;\n}\n\n.search {\n\tflex-grow: 1;\n\n\tinput {\n\t\tbackground: #1b2838;\n\t\tcolor: #fff;\n\t\tborder: 0;\n\t\tborder-radius: 10rem;\n\t\twidth: 100%;\n\t\tfont: inherit;\n\t\tpadding: 5px 12px 5px 40px;\n\t\tbackground-image: url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='8'/%3E%3Cpath d='m21 21-4.3-4.3'/%3E%3C/svg%3E\");\n\t\tbackground-size: 16px;\n\t\tbackground-position: 12px center;\n\t\tbackground-repeat: no-repeat;\n\t}\n}\n\n@media (max-width: 34rem) {\n\t.container {\n\t\tpadding: 1rem;\n\t}\n}\n";
const OPTIONS_BODY = "\n\t\n\t\n\n\t<header>\n\t\t<div class=\"container\">\n\t\t\t<div class=\"logo\">\n\t\t\t\t<svg width=\"32\" height=\"32\" viewBox=\"0 0 128 128\" aria-hidden=\"true\"><path fill=\"#fff\" fill-rule=\"evenodd\" d=\"M63.9 0C30.5 0 3.1 11.9.1 27.1l35.6 6.7c2.9-.9 6.2-1.3 9.6-1.3l16.7-10c-.2-2.5 1.3-5.1 4.7-7.2 4.8-3.1 12.3-4.8 19.9-4.8 5.2-.1 10.5.7 15 2.2 11.2 3.8 13.7 11.1 5.7 16.3-5.1 3.3-13.3 5-21.4 4.8l-22 7.9c-.2 1.6-1.3 3.1-3.4 4.5-5.9 3.8-17.4 4.7-25.6 1.9-3.6-1.2-6-3-7-4.8L2.5 38.4c2.3 3.6 6 6.9 10.8 9.8C5 53 0 59 0 65.5c0 6.4 4.8 12.3 12.9 17.1C4.8 87.3 0 93.2 0 99.6 0 115.3 28.6 128 64 128c35.3 0 64-12.7 64-28.4 0-6.4-4.8-12.3-12.9-17 8.1-4.8 12.9-10.7 12.9-17.1 0-6.5-5-12.6-13.4-17.4 8.3-5.1 13.3-11.4 13.3-18.2 0-16.5-28.7-29.9-64-29.9zm22.8 14.2c-5.2.1-10.2 1.2-13.4 3.3-5.5 3.6-3.8 8.5 3.8 11.1 7.6 2.6 18.1 1.8 23.6-1.8s3.8-8.5-3.8-11c-3.1-1-6.7-1.5-10.2-1.5zm.3 1.7c7.4 0 13.3 2.8 13.3 6.2 0 3.4-5.9 6.2-13.3 6.2s-13.3-2.8-13.3-6.2c0-3.4 5.9-6.2 13.3-6.2zM45.3 34.4c-1.6.1-3.1.2-4.6.4l9.1 1.7a10.8 5 0 1 1-8.1 9.3l-8.9-1.7c1 .9 2.4 1.7 4.3 2.4 6.4 2.2 15.4 1.5 20-1.5s3.2-7.2-3.2-9.3c-2.6-.9-5.7-1.3-8.6-1.3zM109 51v9.3c0 11-20.2 19.9-45 19.9-24.9 0-45-8.9-45-19.9v-9.2c11.5 5.3 27.4 8.6 44.9 8.6 17.6 0 33.6-3.3 45.2-8.7zm0 34.6v8.8c0 11-20.2 19.9-45 19.9-24.9 0-45-8.9-45-19.9v-8.8c11.6 5.1 27.4 8.2 45 8.2s33.5-3.1 45-8.2z\"></path></svg>\n\t\t\t\t<span data-msg=\"options\"></span>\n\t\t\t</div>\n\t\t\t<div class=\"search\">\n\t\t\t\t<input type=\"search\" id=\"search-field\" maxlength=\"255\" accesskey=\"/\">\n\t\t\t</div>\n\t\t</div>\n\t</header>\n\n\t<div id=\"localization\">\n\t\t<div class=\"container\">\n\t\t\t<!-- This is intentionally not translated. -->\n\t\t\tSee an issue with localization? <a href=\"https://crowdin.com/project/steamdb-extension\" target=\"_blank\">Translate on Crowdin</a>\n\t\t</div>\n\t</div>\n\n\t<div class=\"container options-list\">\n\t\t<div id=\"welcome\" hidden>\n\t\t\t<h2 data-msg=\"options_welcome_title\"></h2>\n\t\t\t<p data-msg=\"options_welcome_description\"></p>\n\t\t\t<ul>\n\t\t\t\t<li data-msg=\"options_welcome_option1\"></li>\n\t\t\t\t<li data-msg=\"options_welcome_option2\"></li>\n\t\t\t\t<li data-msg=\"options_welcome_option3\"></li>\n\t\t\t</ul>\n\t\t</div>\n\n\t\t<div id=\"permissions\">\n\t\t\t<p data-msg=\"options_permissions_description\"></p>\n\t\t\t<button type=\"button\" id=\"js-get-permissions\" data-msg=\"options_permissions_button\"></button>\n\t\t</div>\n\n\t\t<div id=\"star\" hidden>⭐ <a href=\"https://steamdb.info/extension/\" target=\"_blank\" data-msg=\"options_review\"></a></div>\n\n\t\t<h3 data-msg=\"options_header_website\"></h3>\n\n\t\t<details style=\"margin-bottom:1rem\">\n\t\t\t<summary data-msg=\"options_website_explanation\"></summary>\n\t\t\t<p data-msg=\"options_website_explanation1\"></p>\n\t\t\t<p data-msg=\"options_website_explanation2\" style=\"font-weight:bold\"></p>\n\t\t\t<p data-msg=\"options_website_explanation3\"></p>\n\t\t\t<p data-msg=\"options_website_explanation4\"></p>\n\t\t</details>\n\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"steamdb-highlight\" id=\"checkbox-steamdb-highlight\" checked>\n\t\t\t<div>\n\t\t\t\t<label for=\"checkbox-steamdb-highlight\" data-msg=\"options_website_highlight\"></label>\n\t\t\t\t<label class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"steamdb-highlight-family\" checked>\n\t\t\t\t\t<div data-msg=\"options_website_family\"></div>\n\t\t\t\t</label>\n\t\t\t\t<div class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t\t\t<div data-msg=\"options_website_highlight1\"></div>\n\t\t\t\t</div>\n\t\t\t\t<div class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t\t\t<div data-msg=\"options_website_highlight2\"></div>\n\t\t\t\t</div>\n\t\t\t\t<div class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t\t\t<div data-msg=\"options_website_highlight3\"></div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\n\t\t<h3 data-msg=\"options_header_extra_data\"></h3>\n\n\t\t<details style=\"margin-bottom:1rem\">\n\t\t\t<summary data-msg=\"options_extra_data\"></summary>\n\t\t\t<p data-msg=\"options_extra_data_prices\"></p>\n\t\t\t<p data-msg=\"options_extra_data_players\"></p>\n\t\t\t<p data-msg=\"options_extra_data_achievement_groups\"></p>\n\t\t</details>\n\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"steamdb-lowest-price\" checked>\n\t\t\t<div data-msg=\"options_steamdb_lowest_price\"></div>\n\t\t</label>\n\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"online-stats\" checked>\n\t\t\t<div data-msg=\"options_online_stats\"></div>\n\t\t</label>\n\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"steamdb-last-update\" checked>\n\t\t\t<div data-msg=\"options_steamdb_last_update\"></div>\n\t\t</label>\n\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"achievements-group-updates\" checked>\n\t\t\t<div data-msg=\"options_achievement_groups\"></div>\n\t\t</label>\n\n\t\t<h3 data-msg=\"options_header_buttons_and_links\"></h3>\n\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"button-app\" checked>\n\t\t\t<div data-msg=\"options_button_app\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"button-pcgw\" checked>\n\t\t\t<div data-msg=\"options_button_pcgw\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"button-sub\" checked>\n\t\t\t<div data-msg=\"options_button_sub\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"button-gamehub\" checked>\n\t\t\t<div data-msg=\"options_button_gamehub\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"button-gamecards\" checked>\n\t\t\t<div data-msg=\"options_button_gamecards\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"steamdb-dev-pub-links\" checked>\n\t\t\t<div data-msg=\"options_steamdb_dev_pub_links\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"link-subid\" checked>\n\t\t\t<div data-msg=\"options_link_subid\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"link-subid-widget\" checked>\n\t\t\t<div data-msg=\"options_link_subid_widget\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"link-accountpage\" checked>\n\t\t\t<div data-msg=\"options_link_accountpage\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"profile-calculator\" checked>\n\t\t\t<div data-msg=\"options_profile_calculator\"></div>\n\t\t</label>\n\n\t\t<h3 data-msg=\"options_header_inventory\" id=\"inventory\"></h3>\n\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-inventory-sidebar\" checked>\n\t\t\t<div data-msg=\"options_enhancement_inventory_sidebar\"></div>\n\t\t</label>\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"link-inventory\" id=\"checkbox-link-inventory\" checked>\n\t\t\t<label for=\"checkbox-link-inventory\" data-msg=\"options_link_inventory\"></label>\n\t\t</div>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-inventory-no-sell-reload\" checked>\n\t\t\t<div data-msg=\"options_enhancement_inventory_no_sell_reload\"></div>\n\t\t</label>\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-inventory-quick-sell\" id=\"checkbox-enhancement-inventory-quick-sell\" checked>\n\t\t\t<div>\n\t\t\t\t<label for=\"checkbox-enhancement-inventory-quick-sell\" data-msg=\"options_enhancement_inventory_quick_sell\"></label>\n\t\t\t\t<label class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-inventory-quick-sell-auto\">\n\t\t\t\t\t<div data-msg=\"options_enhancement_inventory_quick_sell_auto\"></div>\n\t\t\t\t</label>\n\t\t\t</div>\n\t\t</div>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-inventory-badge-info\" checked>\n\t\t\t<div data-msg=\"options_enhancement_inventory_badge_info\"></div>\n\t\t</label>\n\n\t\t<h3 data-msg=\"options_header_trade_offers\"></h3>\n\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-tradeoffer-url-items\" checked>\n\t\t\t<div>\n\t\t\t\t<div data-msg=\"options_enhancement_tradeoffer_url_items\"></div>\n\t\t\t\t<div><a href=\"https://github.com/SteamDatabase/BrowserExtension#trade-offers-support-for-for_item-and-my_item\" target=\"_blank\" class=\"muted\" data-msg=\"options_github_explanation\"></a></div>\n\t\t\t</div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-tradeoffer-no-gift-confirm\">\n\t\t\t<div data-msg=\"options_enhancement_tradeoffer_no_gift_confirm\"></div>\n\t\t</label>\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t<div data-msg=\"options_enhancement_tradeoffer_better_errors\"></div>\n\t\t</div>\n\n\t\t<h3 data-msg=\"options_header_achievements\"></h3>\n\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"improve-achievements\" checked id=\"checkbox-improve-achievements\">\n\t\t\t<div>\n\t\t\t\t<label for=\"checkbox-improve-achievements\" data-msg=\"options_improve_achievements\"></label>\n\t\t\t\t<label class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"spoiler-achievements\" checked>\n\t\t\t\t\t<div data-msg=\"options_spoiler_achievements\"></div>\n\t\t\t\t</label>\n\t\t\t\t<label class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"achievements-global-unlock\" checked>\n\t\t\t\t\t<div data-msg=\"options_achievements_global_unlock\"></div>\n\t\t\t\t</label>\n\t\t\t\t<label class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"achievements-group-updates\" checked>\n\t\t\t\t\t<div data-msg=\"options_achievement_groups\"></div>\n\t\t\t\t</label>\n\t\t\t\t<div class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t\t\t<div data-msg=\"options_modernized_achievements\"></div>\n\t\t\t\t</div>\n\t\t\t\t<div class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t\t\t<div><a href=\"https://steamcommunity.com/my/stats/CSGO\" target=\"_blank\" data-msg=\"options_builtin_achievements_csrating\"></a></div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t<div>\n\t\t\t\t<div data-msg=\"options_builtin_achievements_global\"></div>\n\t\t\t\t<div class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t\t\t<div data-msg=\"options_builtin_achievements_link\"></div>\n\t\t\t\t</div>\n\t\t\t\t<div class=\"checkbox\">\n\t\t\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t\t\t<div data-msg=\"options_builtin_achievements_locked\"></div>\n\t\t\t\t</div>\n\t\t\t</div>\n\t\t</div>\n\n\t\t<h3 data-msg=\"options_header_enhancements\"></h3>\n\n\t\t<label class=\"checkbox\" id=\"skip_agecheck\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-skip-agecheck\">\n\t\t\t<div>\n\t\t\t\t<div data-msg=\"options_enhancement_skip_agecheck\"></div>\n\t\t\t\t<div class=\"muted\" data-msg=\"options_enhancement_skip_agecheck_description\"></div>\n\t\t\t</div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-no-linkfilter\">\n\t\t\t<div data-msg=\"options_enhancement_no_linkfilter\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-market-ssa\">\n\t\t\t<div data-msg=\"options_enhancement_market_ssa\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-hide-install-button\" checked>\n\t\t\t<div data-msg=\"options_enhancement_hide_install_button\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-open-desktop-app-button\">\n\t\t\t<div data-msg=\"options_enhancement_open_desktop_app_button\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-hide-mobile-app-button\">\n\t\t\t<div data-msg=\"options_enhancement_hide_mobile_app_button\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"steamdb-rating\" checked>\n\t\t\t<div data-msg=\"options_steamdb_rating\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"enhancement-appicon\" checked>\n\t\t\t<div data-msg=\"options_enhancement_appicon\"></div>\n\t\t</label>\n\t\t<label class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" data-option=\"prevent-store-images\">\n\t\t\t<div>\n\t\t\t\t<div data-msg=\"options_prevent_store_images\"></div>\n\t\t\t\t<div class=\"muted\" data-msg=\"options_prevent_store_images_description\"></div>\n\t\t\t</div>\n\t\t</label>\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t<div data-msg=\"options_builtin_collapse_library\"></div>\n\t\t</div>\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t<div data-msg=\"options_builtin_card_drops\"></div>\n\t\t</div>\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t<div data-msg=\"options_builtin_queue_cheat\"></div>\n\t\t</div>\n\t\t<div class=\"checkbox\">\n\t\t\t<input type=\"checkbox\" class=\"option-check\" checked disabled>\n\t\t\t<div data-msg=\"options_builtin_multibuy_redirect\"></div>\n\t\t</div>\n\t</div>\n\n\t<footer>\n\t\t<p data-msg=\"options_footer1\"></p>\n\t\t<p data-msg=\"options_footer2\"></p>\n\t\t<p class=\"built-in-checkboxes\" data-msg=\"options_disabled_checkboxes\"></p>\n\t</footer>\n";
const OPTIONS_TITLE = "<title data-msg=\"options\">Options · SteamDB</title>";
function optionsPage() {
"use strict";
'use strict';

( ( () =>
{
	document.body.dir = _t( '@@bidi_dir' );

	/** @type {NodeListOf<HTMLElement>} */
	const localizable = document.querySelectorAll( '[data-msg]' );

	for( const element of localizable )
	{
		const token = element.dataset.msg;
		let msg = null;

		if( token === 'options_extra_data_players' )
		{
			msg = _t( token, [ _t( 'options_online_stats' ), _t( 'options_steamdb_last_update' ) ] );
		}
		else if( token === 'options_extra_data_prices' )
		{
			msg = _t( token, [ _t( 'options_steamdb_lowest_price' ) ] );
		}
		else if( token === 'options_extra_data_achievement_groups' )
		{
			msg = _t( token, [ _t( 'options_achievement_groups' ) ] );
		}
		else if( token === 'options_enhancement_open_desktop_app_button' )
		{
			msg = _t( token, [ _t( 'open_desktop_app' ) ] );
		}
		else
		{
			msg = _t( token );
		}

		if( !msg )
		{
			console.error( 'Missing localization', element, token );
		}

		if( element.tagName === 'TITLE' )
		{
			msg += ' · SteamDB';
		}

		element.innerHTML = msg;
	}

	if( location.search.includes( 'welcome=1' ) )
	{
		document.getElementById( 'welcome' ).hidden = false;
	}

	let starDismissed = false;

	/** @type {NodeListOf<HTMLInputElement>} */
	const checkboxes = document.querySelectorAll( '.option-check:not(:disabled)' );

	/** @type {Record<string, HTMLInputElement[]>} */
	const options = {
		'clicked-star': null,
	};

	/**
	 * @this {HTMLInputElement}
	 * @param {Event} e
	 */
	const CheckboxChange = function( e )
	{
		if( !e.isTrusted )
		{
			return;
		}

		this.disabled = true;

		SetOption( this.dataset.option, this.checked );
	};

	for( let i = 0; i < checkboxes.length; i++ )
	{
		const element = checkboxes[ i ];
		const item = element.dataset.option;

		if( !options[ item ] )
		{
			options[ item ] = [ element ];
		}
		else
		{
			options[ item ].push( element );
		}

		element.addEventListener( 'change', CheckboxChange );
	}

	GetOption( Object.keys( options ), ( items ) =>
	{
		for( const [ item, value ] of Object.entries( items ) )
		{
			if( item === 'clicked-star' )
			{
				starDismissed = true;
				document.getElementById( 'star' ).hidden = true;
				continue;
			}

			for( const element of options[ item ] )
			{
				element.checked = value;
			}
		}
	} );

	ExtensionApi.storage.sync.onChanged.addListener( ( changes ) =>
	{
		const changedItems = Object.keys( changes );

		for( const item of changedItems )
		{
			if( options[ item ] )
			{
				for( const element of options[ item ] )
				{
					element.checked = !!changes[ item ].newValue;
					element.disabled = false;
				}
			}
		}
	} );

	// Must be synced with host_permissions in manifest.json
	const permissions = {
		origins: [
			'https://steamdb.info/*',
			'https://steamcommunity.com/*',
			'https://*.steampowered.com/*',
		],
	};

	document.getElementById( 'js-get-permissions' ).addEventListener( 'click', ( e ) =>
	{
		e.preventDefault();

		try
		{
			ExtensionApi.permissions.request( permissions ).catch( ( ex ) =>
			{
				alert( `Failed to request permissions: ${ex.message}` );
			} );
		}
		catch( ex )
		{
			alert( `Failed to request permissions: ${ex}` );
		}
	} );

	ExtensionApi.permissions.onAdded.addListener( HideButtonIfAllPermissionsGranted );
	ExtensionApi.permissions.onRemoved.addListener( HideButtonIfAllPermissionsGranted );

	HideButtonIfAllPermissionsGranted();

	function HideButtonIfAllPermissionsGranted()
	{
		ExtensionApi.permissions.contains( permissions ).then( ( result ) =>
		{
			document.getElementById( 'permissions' ).hidden = result;
			document.getElementById( 'star' ).hidden = starDismissed || !result;
		} );
	}

	let storeHref = null;

	if( ExtensionApi.runtime.id === 'kdbmhfkmnlmbkgbabkdealhhbfhlmmon' )
	{
		storeHref = 'https://chromewebstore.google.com/detail/steamdb/kdbmhfkmnlmbkgbabkdealhhbfhlmmon?utm_source=Options';
	}
	else if( ExtensionApi.runtime.id === 'hjknpdomhlodgaebegjopkmfafjpbblg' )
	{
		storeHref = 'https://microsoftedge.microsoft.com/addons/detail/steamdb/hjknpdomhlodgaebegjopkmfafjpbblg?utm_source=Options';
	}
	else if( ExtensionApi.runtime.id === 'firefox-extension@steamdb.info' )
	{
		storeHref = 'https://addons.mozilla.org/firefox/addon/steam-database/?utm_source=Options';
	}

	/** @type {HTMLAnchorElement} */
	const storeUrl = document.querySelector( '#star a' );
	storeUrl.addEventListener( 'click', () =>
	{
		starDismissed = true;
		SetOption( 'clicked-star', true );
		document.getElementById( 'star' ).hidden = true;
	} );

	if( storeHref !== null )
	{
		storeUrl.href = storeHref;
	}

	// Search functionality for filtering options
	/** @type {HTMLInputElement} */
	const searchField = document.querySelector( '#search-field' );
	searchField.placeholder = _t( 'search' );

	searchField.addEventListener( 'input', function()
	{
		const searchVal = this.value.trim().normalize( 'NFD' ).toLocaleUpperCase();

		/** @type {NodeListOf<HTMLElement>} */
		const sections = document.querySelectorAll( 'h3, .checkbox, label.checkbox, details' );

		if( searchVal.length === 0 )
		{
			for( const section of sections )
			{
				section.hidden = false;
			}

			return;
		}

		for( const section of sections )
		{
			section.hidden = true;
		}

		/** @type {Set<Element>} */
		const visibleHeaders = new Set();

		/** @type {NodeListOf<HTMLElement>} */
		const checkboxContainers = document.querySelectorAll( '.checkbox, label.checkbox' );

		for( const container of checkboxContainers )
		{
			const textContent = container.textContent.trim().normalize( 'NFD' ).toLocaleUpperCase();
			const isMatch = textContent.includes( searchVal );

			if( !isMatch )
			{
				continue;
			}

			container.hidden = false;

			let currentElement = container.previousElementSibling;

			while( currentElement )
			{
				if( currentElement.tagName === 'DETAILS' )
				{
					visibleHeaders.add( currentElement );
				}

				if( currentElement.tagName === 'H3' )
				{
					visibleHeaders.add( currentElement );
					break;
				}

				currentElement = currentElement.previousElementSibling;
			}
		}

		// Show relevant headers
		for( const header of visibleHeaders )
		{
			if( header instanceof HTMLElement )
			{
				header.hidden = false;
			}
		}
	} );

	// Focus search field when pressing '/' or 's'
	document.addEventListener( 'keydown', ( e ) =>
	{
		if( e.ctrlKey || e.metaKey )
		{
			return;
		}

		if( e.target instanceof Element && [ 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON' ].includes( e.target.tagName ) )
		{
			return;
		}

		if( e.code === 'Slash' || e.code === 'KeyS' || e.key === '/' || e.key === 's' )
		{
			e.preventDefault();
			searchField.focus();
		}
	} );
} )() );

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
    for (const e of active) for (const f of e.css) addStyle(CSS_FILES[f], "steamdb-" + f.replace(/\W/g, "-"));
    await loadLocale();
    for (const e of active) {
        if (!e.js) continue;
        atRunTime(e.run_at, () => { try { e.js(); } catch (err) { console.error("[SteamDB userscript]", err); } });
    }
}
whenRoot(route);
})();
