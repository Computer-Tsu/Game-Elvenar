#!/usr/bin/env bash
# Build the static site into site/ (the web root that gets deployed).
#
#   site-src/            authored pages: hub (index.html), about/, and partials/
#   <tool>/web           each tool's own files, copied to site/<route>/
#
# site/ is fully generated (and ignored by git): it is deleted and rebuilt on every run.
# Every .html page gets the shared header and footer from site-src/partials/ injected,
# so the tools' own source files stay untouched. The hub page gets the footer only.
#
# Usage: scripts/build-site.sh        (run from anywhere; needs bash and perl)
set -euo pipefail
cd "$(dirname "$0")/.."

OUT=site
PARTIALS=site-src/partials

# copy_tool <source folder> <route under site/>
copy_tool() {
  local src=$1 route=$2
  [ -d "$src" ] || { echo "missing source: $src" >&2; exit 1; }
  mkdir -p "$OUT/$route"
  cp -R "$src"/. "$OUT/$route"/
  echo "  $src -> $OUT/$route/"
}

echo "Building $OUT/"
rm -rf "${OUT:?}"
mkdir -p "$OUT"
cp -R site-src/. "$OUT"/
rm -rf "$OUT/partials"

copy_tool spire-solver/web spire
# Add further tools here as they are brought into the repo, e.g.:
#   copy_tool war-table/web war-table
#   copy_tool spire-solver/pwa spire-app

# Inject header after <body ...> and footer before </body> in every page.
HEADER=$(cat "$PARTIALS/header.html")
FOOTER=$(cat "$PARTIALS/footer.html")
count=0
while IFS= read -r -d '' page; do
  H=$HEADER
  [ "$page" = "$OUT/index.html" ] && H=""   # hub: no "All Elvenar tools" link to itself
  H="$H" F="$FOOTER" perl -0pi -e '
    $n1 = s/(<body[^>]*>)/$1 . "\n" . $ENV{H}/ie;
    $n2 = s{</body>}{$ENV{F} . "\n</body>"}ie;
    die "no <body> / </body> in $ARGV\n" unless $n1 && $n2;
  ' "$page"
  count=$((count + 1))
done < <(find "$OUT" -name '*.html' -print0)
echo "  header/footer injected into $count pages"
echo "Done."
