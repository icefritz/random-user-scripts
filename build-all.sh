#!/usr/bin/env bash
# Rebuilds every userscript whose upstream project (or build script) changed
# since the last build. Writes dist/<name>.user.js and dist/<name>.state.
# Set FORCE=true to rebuild everything. Failed builds are listed in failed.txt.
set -uo pipefail

ROOT=$(pwd)
export BUILD_STAMP=${BUILD_STAMP:-$(date -u +%Y%m%d%H%M)}
: > "$ROOT/failed.txt"
: > "$ROOT/built.txt"

build_one() {
    local name=$1 upstream=$2
    local work
    work=$(mktemp -d)
    git clone -q --depth 1 "https://github.com/$upstream" "$work/src" || return 1
    local sha
    sha=$(git -C "$work/src" rev-parse HEAD)
    local buildhash
    buildhash=$(cat "$ROOT/$name"/* | sha256sum | cut -c1-16)
    local want="$sha $buildhash"

    if [ "${FORCE:-}" != "true" ] && [ -f "dist/$name.state" ] && [ "$(cat "dist/$name.state")" = "$want" ]; then
        echo "== $name: up to date (${sha:0:7})"
        rm -rf "$work"
        return 0
    fi

    echo "== $name: building ${sha:0:7}"
    case "$name" in
        aqw-wiki-enhanced|steamdb)
            node "$ROOT/$name/build.mjs" "$work/src" "$sha" "$work/out.user.js" || return 1
            ;;
        augmented-steam)
            (cd "$work/src" && npm ci --no-audit --no-fund --loglevel=error && npm run build chrome -- --production) || return 1
            mkdir -p "$work/src/us"
            cp "$ROOT/$name"/* "$work/src/us/"
            node "$work/src/us/build.mjs" "$sha" "$work/out.user.js" || return 1
            ;;
    esac

    node --check "$work/out.user.js" || return 1
    cp "$work/out.user.js" "dist/$name.user.js"
    echo "$want" > "dist/$name.state"
    echo "$name" >> "$ROOT/built.txt"
    rm -rf "$work"
}

mkdir -p dist
while read -r name upstream; do
    [ -z "$name" ] && continue
    if ! build_one "$name" "$upstream"; then
        echo "!! $name: build failed"
        echo "$name $upstream" >> "$ROOT/failed.txt"
    fi
done <<'EOF'
aqw-wiki-enhanced 60GHz/aqw-wiki-enhanced
steamdb SteamDatabase/BrowserExtension
augmented-steam IsThereAnyDeal/AugmentedSteam
EOF
