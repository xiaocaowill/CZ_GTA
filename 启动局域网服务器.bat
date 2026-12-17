@echo off
chcp 65001 >nul
title 桥境局域网联机服务器
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js，请先安装 Node.js 18 或更高版本。
  echo 下载地址：https://nodejs.org/
  pause
  exit /b 1
)
echo 正在启动桥境局域网联机服务器...
node server\lan-server.js
pause
