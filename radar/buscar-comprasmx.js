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
const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Mexico_City" }); // AAAA-MM-DD en hora de México
if (process.env.DEPURAR) console.log("\nCampos del listado:", Object.keys(unicos[0]).join(", "));

// ¿Cuáles son NUEVAS? Las que no estaban en la corrida anterior (el listado público no trae
// fecha de publicación). La primera corrida solo fija la línea base.
const datosDir = path.join(AQUI, "..", "datos");
fs.mkdirSync(datosDir, { recursive: true });
const archivoHoy = path.join(datosDir, "licitaciones-hoy.json");
let previos = null, fechaPrevia = null;
try {
  const ant = JSON.parse(fs.readFileSync(archivoHoy, "utf8"));
  // Si ya se corrió hoy, se conserva la base de comparación de la primera corrida del día.
  previos = new Set(ant.fecha === hoy ? ant.conocidos_antes || [] : ant.filas.map((f) => f["Número de procedimiento"]));
  fechaPrevia = ant.fecha === hoy ? ant.comparado_con : ant.fecha;
  if (ant.fecha === hoy && !ant.conocidos_antes) previos = null;
} catch {}
for (const f of filas) f["Nueva"] = previos && !previos.has(f["Número de procedimiento"]) ? "Sí" : "";
const nuevas = filas.filter((f) => f["Nueva"]).length;

const csvCelda = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
const csv = "\ufeff" + [Object.keys(filas[0]), ...filas.map(Object.values)].map((f) => f.map(csvCelda).join(",")).join("\r\n");
const archivo = path.join(dir, `ComprasMX_vigentes_${hoy}.csv`);
fs.writeFileSync(archivo, csv);
const salida = { fecha: hoy, consultado: new Date().toISOString(), fuente: SITIO, comparado_con: fechaPrevia,
  criterio_nuevas: previos ? "No estaban en la corrida anterior" : "Primera corrida: línea base, mañana se marcan las nuevas", nuevas, filas };
fs.writeFileSync(archivo.replace(/\.csv$/, ".json"), JSON.stringify(salida, null, 1));
// Archivo del día que lee la app (pantalla 1 · Licitaciones del día).
if (maxPag === Infinity) fs.writeFileSync(archivoHoy, JSON.stringify({ ...salida, conocidos_antes: previos ? [...previos] : undefined }));
else console.log("  (corrida parcial: no se actualiza el archivo del día)");
console.log(`\n✔ ${filas.length} procedimientos vigentes · ${nuevas} nuevos (${salida.criterio_nuevas.toLowerCase()})`);
console.log(`  Excel: ${archivo}`);
console.log(`  La app los muestra en "Licitaciones del día" (datos/licitaciones-hoy.json).`);
await navegador.close();
