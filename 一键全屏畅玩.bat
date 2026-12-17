@echo off
chcp 65001 >nul
set "TARGET=%~dp0双击直接开始游戏.html"
where msedge >nul 2>nul
if %errorlevel%==0 (
  start "" msedge --app="file:///%TARGET:\=/%" --start-maximized
  exit /b 0
)
where chrome >nul 2>nul
if %errorlevel%==0 (
  start "" chrome --app="file:///%TARGET:\=/%" --start-maximized
  exit /b 0
)
start "" "%TARGET%"
