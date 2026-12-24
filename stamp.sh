#!/bin/sh
# Run before each update. Gives every file a fresh address so browsers can't mix old and new copies.
cd "$(dirname "$0")" || exit 1
v=$(date -u +%Y%m%d%H%M%S)
sed -i -E "s#(from '\.[^'?]*\.js)(\?v=[0-9]+)?'#\1?v=$v'#" js/*.js
sed -i -E "s#((css|js)/hub\.(css|js))(\?v=[0-9]+)?\"#\1?v=$v\"#" index.html
