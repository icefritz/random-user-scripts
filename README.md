# random user scripts

Userscript ports of browser extensions, for browsers or setups where the
extension itself isn't available (for example Safari with the
[Userscripts](https://github.com/quoid/userscripts) app, or
any browser with Tampermonkey or Violentmonkey).

Each script is built from the original project's own code; only the browser
extension API layer is replaced. A GitHub Action checks the original projects
every day and republishes a script when its project changes, so installed
copies update themselves through your userscript manager.

| Script | Original project | Install |
| --- | --- | --- |
| AQW Wiki Enhanced | [60GHz/aqw-wiki-enhanced](https://github.com/60GHz/aqw-wiki-enhanced) | [Install](https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/aqw-wiki-enhanced.user.js) |
| SteamDB | [SteamDatabase/BrowserExtension](https://github.com/SteamDatabase/BrowserExtension) | [Install](https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/steamdb.user.js) |
| Augmented Steam | [IsThereAnyDeal/AugmentedSteam](https://github.com/IsThereAnyDeal/AugmentedSteam) | [Install](https://raw.githubusercontent.com/icefritz/random-user-scripts/main/dist/augmented-steam.user.js) |

## How it works

- `build-all.sh` clones each original project, and rebuilds its userscript when
  the project's latest commit or the build script in this repository changed.
  The last built commit is recorded in `dist/<name>.state`.
- `.github/workflows/rebuild.yml` runs it daily (and on demand from the Actions
  tab, with an option to force a full rebuild), then commits the new scripts.
- If an upstream change breaks a build, the previous working script stays
  published and an issue titled "Build failed: <name>" is opened.

Versions look like `<original version>.<build time>`, e.g. `4.38.202612060301`,
so every rebuild counts as an update.

## Licenses

Each script keeps its original project's license: AQW Wiki Enhanced and
Augmented Steam are GPL-3.0, SteamDB is BSD-3-Clause. The build scripts in this
repository are GPL-3.0.
