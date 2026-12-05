@echo off
setlocal
cd /d "C:\Users\Usuario\Downloads\XPK_Discord_Bot"
title XPK Discord Bot

echo A verificar o Node.js...
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instala o Node.js 24 LTS e abre uma nova sessao do Windows.
  pause
  exit /b 1
)
if not exist ".env" (
  echo Ficheiro .env nao encontrado. Cria-o na pasta do bot e define DISCORD_TOKEN.
  pause
  exit /b 1
)
if not exist "node_modules" (
  echo Dependencias ainda nao instaladas. A instalar com npm ci...
  call npm.cmd ci
  if errorlevel 1 (
    echo A instalacao das dependencias falhou.
    pause
    exit /b 1
  )
)
echo A iniciar o XPK Discord Bot. Mantem esta janela aberta.
call npm.cmd start
set "BOT_EXIT_CODE=%ERRORLEVEL%"
echo.
echo O bot terminou com codigo %BOT_EXIT_CODE%.
pause
exit /b %BOT_EXIT_CODE%
