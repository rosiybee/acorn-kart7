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
start "" cmd /c "timeout /t 2 >nul & start http://localhost:3000"
echo 서버가 켜졌어요! 이 창을 닫으면 게임 서버도 꺼져요.
node server.js
pause
