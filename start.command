#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then echo "Node.js가 필요해요. https://nodejs.org 에서 LTS 버전을 설치해 주세요."; open https://nodejs.org; read -p "엔터를 누르면 닫혀요"; exit; fi
[ -d node_modules ] || npm install
(sleep 2; open http://localhost:3000) &
echo "서버가 켜졌어요! 이 창을 닫으면 게임 서버도 꺼져요."
node server.js
