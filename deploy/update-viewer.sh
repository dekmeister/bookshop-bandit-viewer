#!/bin/sh
# Run on the web host: install a built release of the viewer into a directory.
# Needs curl, tar, sha256sum and rsync; no Node.
#
#   ./update-viewer.sh /path/to/site            # latest release
#   ./update-viewer.sh /path/to/site v0.1.0     # a given one, e.g. to roll back
#
# site.json, instances.json and instances/ in the site directory are left alone.
set -eu

[ $# -ge 1 ] || { echo "usage: $0 site-directory [release-tag]" >&2; exit 2; }
site=${1%/}
releases=${VIEWER_RELEASES:-https://github.com/dekmeister/bookshop-bandit-viewer/releases}
url=$releases/latest/download
[ $# -lt 2 ] || url=$releases/download/$2

# rsync --delete below would wipe whatever else the directory holds, so only
# accept one that is empty or already a viewer site.
[ -d "$site" ] || { echo "no such directory: $site" >&2; exit 1; }
if [ -n "$(ls -A "$site")" ] && ! grep -qs "^# bookshop-bandit-viewer" "$site/.htaccess" &&
	[ ! -e "$site/instances.json" ] && [ ! -d "$site/instances" ]; then
	echo "$site holds other files and is not a viewer site" >&2
	exit 1
fi

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL -o "$tmp/viewer.tar.gz" "$url/viewer.tar.gz"
curl -fsSL -o "$tmp/viewer.tar.gz.sha256" "$url/viewer.tar.gz.sha256"
(cd "$tmp" && sha256sum -c viewer.tar.gz.sha256)
mkdir "$tmp/site"
tar -xzf "$tmp/viewer.tar.gz" -C "$tmp/site"
[ -f "$tmp/site/index.html" ] || { echo "release has no index.html" >&2; exit 1; }

rsync -rc --delay-updates --delete-after --chmod=F644,D755 \
	--exclude=/site.json --exclude=/instances.json --exclude=/instances/ \
	"$tmp/site/" "$site/"
echo "installed into $site"
