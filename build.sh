#!/bin/sh
# Puts the QR library and engine.js into page.html to make the single-file game, index.html
cd "$(dirname "$0")" && node -e 'const f=require("fs"),r=n=>f.readFileSync(n,"utf8");f.writeFileSync("index.html",r("page.html").replace("/*QR*/",()=>r("vendor/qrcode.js")).replace("/*ENGINE*/",()=>r("engine.js")))'
