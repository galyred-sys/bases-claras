# Programar el monitoreo diario

El robot `npm run radar` entra al sitio público de ComprasMX, baja el listado vigente y marca
como **nuevas** las licitaciones que no estaban en la corrida anterior. Hay dos formas de dejarlo diario:

## En la nube (GitHub Actions)
El archivo `.github/workflows/monitoreo-diario.yml` lo corre todos los días a las 7:00 a.m. (hora
del centro de México) y publica `datos/licitaciones-hoy.json`; Vercel vuelve a desplegar la app sola.
También se puede lanzar a mano desde la pestaña **Actions → Monitoreo diario → Run workflow**.

## En tu Mac (launchd)
1. Copia `radar/mx.basesclaras.radar.plist` a `~/Library/LaunchAgents/` y cambia `RUTA_DEL_PROYECTO`.
2. Actívalo: `launchctl load ~/Library/LaunchAgents/mx.basesclaras.radar.plist`

Si ComprasMX pide un reto de verificación, el robot se detiene: corre `npm run radar -- --ver`
y resuélvelo tú en la ventana. El robot nunca resuelve ni evade un CAPTCHA.
