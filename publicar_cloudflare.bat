@echo off
chcp 65001 >nul
rem Vitalis Help: publica la app en Cloudflare Workers (app + CIE-11 + IA opcional).
rem Doble clic. La primera vez abre el navegador para iniciar sesion en Cloudflare.
rem El detalle queda en publicar_log.txt (no contiene claves).
cd /d "%~dp0"
echo === %date% %time% === > publicar_log.txt
where node >> publicar_log.txt 2>&1
if errorlevel 1 (
  echo FALTA_NODE >> publicar_log.txt
  echo  Falta Node.js. Instalelo desde https://nodejs.org y vuelva a ejecutar este archivo.
  timeout /t 20 >nul
  exit /b 1
)
echo  Revisando la sesion de Cloudflare...
call npx --yes wrangler@4 whoami >> publicar_log.txt 2>&1
findstr /c:"You are logged in" publicar_log.txt >nul
if errorlevel 1 (
  echo.
  echo  Se abrira el navegador para iniciar sesion en Cloudflare.
  echo  Autorice a Wrangler y vuelva a esta ventana.
  call npx --yes wrangler@4 login
  call npx --yes wrangler@4 whoami >> publicar_log.txt 2>&1
)
echo  Publicando Vitalis Help en Cloudflare...
call npx --yes wrangler@4 deploy >> publicar_log.txt 2>&1
echo DEPLOY_EXIT %errorlevel% >> publicar_log.txt
if exist .env call "%~dp0configurar_claves_cloudflare.bat"
echo FIN >> publicar_log.txt
echo.
findstr /i /c:"workers.dev" /c:"ERROR" publicar_log.txt
echo.
echo  Listo. El detalle esta en publicar_log.txt
timeout /t 15 >nul
