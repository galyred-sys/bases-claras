// Descarga los anexos públicos (convocatoria, anexo técnico, modelo de contrato…)
// de un procedimiento de ComprasMX, usando los botones del propio sitio público.
//
// Uso:
//   npm run bases -- "<liga de ComprasMX>"            (la que muestra el Radar)
//
// ComprasMX pide un CAPTCHA (operación matemática) para descargar. El robot NO lo
// resuelve: abre la ventana, da clic en "descargar todo" y espera a que la persona
// escriba el resultado. Así se respeta la verificación humana del portal.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const liga = args.find((a) => a.startsWith("http"));
const ver = !args.includes("--invisible");
if (!liga) { console.error('Uso: npm run bases -- "<liga de ComprasMX>"'); process.exit(1); }

const navegador = await chromium.launch(ver ? { headless: false, channel: "chrome" } : { headless: true });
const contexto = await navegador.newContext({ locale: "es-MX", acceptDownloads: true, viewport: { width: 1400, height: 1100 } });
const pagina = await contexto.newPage();

let ficha = null;
pagina.on("response", async (r) => {
  if (/\/whitney\/sitiopublico\/expedientes\/[0-9a-f]{32}\?/.test(r.url())) {
    try { ficha = (await r.json()).data.registro[0]; } catch {}
  }
});

console.log("Abriendo el procedimiento en ComprasMX…");
await pagina.goto(liga, { waitUntil: "networkidle", timeout: 90000 });
for (let i = 0; i < 40 && !ficha; i++) await pagina.waitForTimeout(500);
if (!ficha) throw new Error("No se pudo leer la ficha del procedimiento.");

const carpeta = path.join(AQUI, "salida", ficha.numero_procedimiento);
fs.mkdirSync(carpeta, { recursive: true });
fs.writeFileSync(path.join(carpeta, "ficha-comprasmx.json"), JSON.stringify(ficha, null, 1));
console.log(`${ficha.numero_procedimiento} · ${ficha.nombre_procedimiento}`);

// Botón "descargar todos los anexos" (arriba de la tabla de anexos): un solo CAPTCHA.
const tabla = pagina.locator("table", { hasText: "Tipo de documento" }).first();
await tabla.waitFor({ timeout: 30000 });
const botonTodo = pagina.locator("button:has(.pi-download)").first();
await botonTodo.scrollIntoViewIfNeeded();
const guardados = [];
console.log("\n👉 En la ventana de ComprasMX aparece un CAPTCHA: escribe el resultado y da clic en Verificar.");
console.log("   (Tienes 5 minutos; si se vence, da clic en Refrescar.)\n");
const espera = pagina.waitForEvent("download", { timeout: 300000 });
await botonTodo.click();
const descarga = await espera;
const destino = path.join(carpeta, descarga.suggestedFilename() || "anexos.zip");
await descarga.saveAs(destino);
guardados.push(path.basename(destino));
console.log("  ✔ Descargado:", path.basename(destino));
console.log(`\nListo: ${guardados.length} archivo(s) en ${carpeta}`);
console.log("Sube la CONVOCATORIA (y las actas, cuando las haya) en la etapa 2 · Análisis.");
await navegador.close();
