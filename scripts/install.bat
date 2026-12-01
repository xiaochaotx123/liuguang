@echo off
chcp 65001 >nul
cd /d "%~dp0.."
echo.
echo   流光 Liuguang - 安装运行环境
echo   ---------------------------------
echo   正在下载 Electron（约 100MB），首次可能需要几分钟
echo.
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo   安装失败，请检查网络后重试。
  echo   如果下载慢，可以先执行：
  echo     set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
  echo.
  pause
  exit /b 1
)
echo.
echo   安装完成，现在可以双击 scripts\start.vbs 启动。
echo   也可以直接 npm start
echo.
pause
