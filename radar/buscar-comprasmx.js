// Radar ComprasMX: abre el sitio público en un navegador real (Playwright),
// recorre los "Anuncios vigentes" como lo haría una persona y guarda el listado
// para que la app lo califique contra el perfil de la empresa.
//
// Uso:
//   npm run radar                 → todas las páginas, navegador invisible
//   npm run radar -- --ver        → con la ventana visible
//   npm run radar -- --paginas 3  → solo las primeras 3 páginas
//
// Reglas: usa el portal público sin iniciar sesión. No resuelve ni elude CAPTCHA:
// si el portal muestra un reto visible, se detiene y pide que lo resuelva una persona
// (con --ver la ventana queda abierta para hacerlo). Hace una pausa entre páginas.

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SITIO = "https://comprasmx.buengobierno.gob.mx/sitiopublico/#/";
const DETALLE = (uuid, proceso) => `${SITIO}sitiopublico/detalle/${uuid}/${proceso === 0 ? "procedimiento" : "proyecto"}`;
const args = process.argv.slice(2);
const ver = args.includes("--ver");
const maxPag = Number(args[args.indexOf("--paginas") + 1]) || Infinity;
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

const navegador = await chromium.launch({ headless: !ver });
const pagina = await navegador.newPage({ locale: "es-MX", viewport: { width: 1400, height: 1000 } });

// Escuchamos las respuestas que el propio portal pide al cargar cada página del listado.
const recibidas = [];
pagina.on("response", async (r) => {
  if (r.url().includes("/whitney/sitiopublico/expedientes") && r.request().method() === "POST") {
    if (process.env.DEPURAR) console.log("\n[resp]", r.status(), r.url().slice(-60));
    if (r.status() !== 200) return;
    try { const j = await r.json(); if (j?.data?.[0]?.registros) recibidas.push(j); } catch {}
  }
});

async function hayReto() {
  const marcos = pagina.frames().map((f) => f.url()).join(" ");
  return /recaptcha\/api2\/bframe|challenge/i.test(marcos) && (await pagina.locator('iframe[src*="bframe"]').isVisible().catch(() => false));
}
async function esperarRespuesta(n, msg) {
  for (let i = 0; i < 60; i++) {
    if (recibidas.length >= n) return;
    if (await hayReto()) {
      if (!ver) { console.error("\n⚠ ComprasMX pidió un reto de verificación. Vuelve a correr con: npm run radar -- --ver"); await navegador.close(); process.exit(2); }
      console.log("⚠ ComprasMX pide verificación: resuélvela en la ventana. Espero…");
      await pagina.waitForTimeout(5000); i = 0; continue;
    }
    await pausa(500);
  }
  await pagina.screenshot({ path: path.join(AQUI, "salida", "_error.png") }).catch(() => {});
  throw new Error("ComprasMX no respondió: " + msg);
}

console.log("Abriendo ComprasMX (sitio público)…");
await pagina.goto(SITIO, { waitUntil: "domcontentloaded", timeout: 90000 });
await esperarRespuesta(1, "listado inicial");
const pag0 = recibidas[0].data[0].paginacion[0];
const total = Math.min(pag0.total_paginas, maxPag);
console.log(`Anuncios vigentes: ${pag0.total_registros} en ${pag0.total_paginas} páginas. Leeré ${total}.`);

for (let n = 2; n <= total; n++) {
  await pausa(1500); // ritmo de persona: no saturar el portal
  // Espera a que se quite el indicador de carga antes de pasar de página.
  await pagina.locator(".p-paginator-next").first().click({ timeout: 30000 });
  await esperarRespuesta(n, "página " + n);
  process.stdout.write(`  página ${n}/${total}\r`);
}

const registros = recibidas.flatMap((j) => j.data[0].registros);
const unicos = [...new Map(registros.map((r) => [r.numero_procedimiento, r])).values()];
const fecha = (f) => (f ? f.replace("T", " ").slice(0, 16) : "");
const filas = unicos.map((r) => ({
  "Número de procedimiento": r.numero_procedimiento,
  "Nombre": r.nombre_procedimiento,
  "Dependencia (siglas)": r.siglas,
  "Unidad compradora": r.unidad_compradora,
  "Tipo de procedimiento": r.tipo_procedimiento,
  "Tipo de contratación": r.tipo_contratacion,
  "Carácter": r.caracter,
  "Estatus": r.estatus_alterno,
  "Junta de aclaraciones": fecha(r.fecha_aclaraciones),
  "Presentación y apertura": fecha(r.fecha_apertura),
  "Entidad": r.entidad_federativa_contratacion,
  "Expediente": r.cod_expediente,
  "Liga": DETALLE(r.uuid_procedimiento, r.id_proceso),
}));

const dir = path.join(AQUI, "salida");
fs.mkdirSync(dir, { recursive: true });
const hoy = new Date().toISOString().slice(0, 10);
const csvCelda = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
const csv = "﻿" + [Object.keys(filas[0]), ...filas.map(Object.values)].map((f) => f.map(csvCelda).join(",")).join("\r\n");
const archivo = path.join(dir, `ComprasMX_vigentes_${hoy}.csv`);
fs.writeFileSync(archivo, csv);
fs.writeFileSync(archivo.replace(/\.csv$/, ".json"), JSON.stringify({ consultado: new Date().toISOString(), fuente: SITIO, filas }, null, 1));
console.log(`\n✔ ${filas.length} procedimientos guardados en ${archivo}`);
console.log("  Súbelo en la etapa 1 · Radar de la app.");
await navegador.close();
