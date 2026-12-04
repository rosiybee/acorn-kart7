#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then echo "Node.js가 필요해요. https://nodejs.org 에서 LTS 버전을 설치해 주세요."; open https://nodejs.org; read -p "엔터를 누르면 닫혀요"; exit; fi
[ -d node_modules ] || npm install
node server.js &
sleep 2
echo ""
echo "잠시 후 아래에 https://xxxx.trycloudflare.com 주소가 나타나요."
echo "그 주소를 복사해서 브라우저로 접속 -> 방 만들기 -> 초대 링크를 친구에게 보내세요."
echo "(localhost 주소로 접속하면 친구가 못 들어와요. 이 창을 닫으면 게임이 끝나요)"
npx -y cloudflared tunnel --url http://localhost:3000
