#!/bin/sh
# Run before each update. Gives every file a fresh address so browsers can't mix old and new copies.
cd "$(dirname "$0")" || exit 1
v=$(date -u +%Y%m%d%H%M%S)
sed -i -E "s#(from '\.[^'?]*\.js)(\?v=[0-9]+)?'#\1?v=$v'#" js/*.js js/campaign/*.js app/js/cloud.js app/js/public.js
sed -i -E "s#(href|src)=\"((css|js)/[a-z]+\.(css|js)|style\.css)(\?v=[0-9]+)?\"#\1=\"\2?v=$v\"#" index.html app/edit.html app/player.html
