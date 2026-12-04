@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js가 필요해요. 열리는 사이트에서 LTS 버전을 설치한 뒤 이 파일을 다시 실행해 주세요.
  start https://nodejs.org
  pause
  exit /b
)
if not exist node_modules call npm install
start "게임 서버 - 닫지 마세요" cmd /k node server.js
timeout /t 2 >nul
echo.
echo ============================================================
echo  잠시 후 아래에 https://xxxx.trycloudflare.com 주소가 나타나요.
echo  1) 그 주소를 복사해서 브라우저에 붙여넣고 접속하세요.
echo  2) 거기서 방 만들기 - 초대 링크 복사 - 친구에게 보내기!
echo  (localhost 주소로 접속하면 친구가 못 들어와요)
echo  이 창과 게임 서버 창을 닫으면 게임이 끝나요.
echo ============================================================
echo.
npx -y cloudflared tunnel --url http://localhost:3000
pause
