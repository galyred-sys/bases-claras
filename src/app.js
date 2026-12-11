/* Bases Claras — de ComprasMX a la propuesta lista para presentar.
   Configuración · Mi empresa: materias, perfil y aliados.
   1 · Licitaciones del día: el monitoreo diario de ComprasMX filtrado por mis materias.
   2 · Resumen y viabilidad: qué se licita, fechas, requisitos y si me conviene (con mis aliados).
   3 · Junta de aclaraciones: preguntas listas para revisar y aprobar.
   4 · Propuesta técnica y económica (+ escritos legales).
   5 · Presentación en ComprasMX: revisión final y visto bueno.
   Regla: nada sale de la app sin el visto bueno de la persona. La app no firma ni envía.
   Todo lo que dice la IA trae una cita, y la app la busca en el documento original SIN IA. */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const guardar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };

const st = {
  dia: null, calif: {}, sel: new Set(leer("bc_sel", [])), elegidas: leer("bc_elegidas", []), actual: null,
  textoBases: "", textoActas: "", datos: null, viab: null, preguntas: [], prop: null, pres: null,
  estados: {}, checks: {}, precios: {}, cants: {}, iva: 16, vb: {},
};
let fuenteN = "", fuenteL = "", fuentePal = "", mapaPal = [];

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

/* ================= Navegación ================= */
const GUIA = {
  config: ["Configuración", "Dile a la app qué buscas, quién eres y con quién cuentas.", "ver las licitaciones del día"],
  dia: ["Paso 1 de 5 · Licitaciones del día", "Elige las que te interesan.", "dar tu visto bueno a la selección"],
  viabilidad: ["Paso 2 de 5 · Resumen y viabilidad", "Sube las bases: la app las resume y te dice si te conviene.", "decidir si participas"],
  junta: ["Paso 3 de 5 · Junta de aclaraciones", "Revisa y aprueba las preguntas.", "preparar la propuesta"],
  propuesta: ["Paso 4 de 5 · Propuesta técnica y económica", "Revisa los borradores y captura tus precios.", "la revisión final"],
  presentar: ["Paso 5 de 5 · Presentación en ComprasMX", "Última revisión antes de enviar.", "autorizar y presentar en ComprasMX"],
};
function irA(paso) {
  $$(".pasos button").forEach((b) => b.classList.toggle("activo", b.dataset.paso === paso));
  $$(".paso").forEach((s) => (s.hidden = s.id !== "paso-" + paso));
  const [t, q, sig] = GUIA[paso];
  $("#guia").innerHTML = `<b>${t}</b> — ${q} <span class="sig">Sigue: ${sig}.</span>`;
  if (paso === "dia") pintarDia();
  if (paso === "presentar") pintarPresentar();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
$$(".pasos button").forEach((b) => b.addEventListener("click", () => irA(b.dataset.paso)));
document.addEventListener("click", (e) => { const b = e.target.closest("[data-ir]"); if (b && !b.disabled) irA(b.dataset.ir); });
function marcarHecho(paso, si = true) { $(`.pasos button[data-paso="${paso}"]`).classList.toggle("hecho", !!si); }

// Pestañas internas de cada sección
$$(".pestanas").forEach((nav) => nav.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
  nav.querySelectorAll("button").forEach((x) => x.classList.toggle("activa", x === b));
  const cont = nav.parentElement;
  nav.querySelectorAll("button").forEach((x) => (cont.querySelector("#p-" + x.dataset.p).hidden = x !== b));
})));

/* ================= Configuración del modelo ================= */
$("#btnConfig").addEventListener("click", () => ($("#modalConfig").hidden = false));
$("#llave").value = localStorage.getItem("bc_llave") || "";
$("#llave").addEventListener("input", (e) => localStorage.setItem("bc_llave", e.target.value.trim()));
$("#modelo").value = localStorage.getItem("bc_modelo") || "anthropic/claude-sonnet-5.5";
$("#modelo").addEventListener("change", (e) => localStorage.setItem("bc_modelo", e.target.value));
document.addEventListener("click", (e) => {
  const c = e.target.closest("[data-cerrar]"); if (c) $("#" + c.dataset.cerrar).hidden = true;
  if (e.target.classList.contains("modal")) e.target.hidden = true;
});

async function preguntarIA(sistema, usuario, etiqueta) {
  const llave = $("#llave").value.trim();
  const modelo = $("#modelo").value;
  const t0 = Date.now();
  const reloj = setInterval(() => aviso(`${etiqueta} con ${modelo}… ${Math.round((Date.now() - t0) / 1000)} s`), 1000);
  try {
    if (!llave) {
      // Sin llave propia: usa el backend (la llave vive en el servidor, con cascada de modelos).
      const r = await fetch("api/ia", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sistema, usuario, modelo }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 404 || r.status === 405) { $("#modalConfig").hidden = false; throw new Error("Este servidor no tiene backend: escribe tu llave de OpenRouter."); }
        throw new Error((j.error || "Error " + r.status) + (j.intentos ? " · " + j.intentos.map((i) => i.modelo + ": " + i.error).join(" | ") : ""));
      }
      if (j._meta?.intentos?.length) console.warn("Cascada de modelos:", j._meta.intentos);
      return j;
    }
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + llave, "Content-Type": "application/json", "X-Title": "Bases Claras" },
      body: JSON.stringify({
        model: modelo, max_tokens: 24000, temperature: 0, reasoning: { effort: "low" },
        messages: [{ role: "system", content: sistema }, { role: "user", content: usuario }],
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || "Error " + r.status);
    const crudo = j.choices?.[0]?.message?.content;
    if (!crudo) throw new Error("el modelo no devolvió texto (" + (j.choices?.[0]?.finish_reason || "sin detalle") + "). Intenta de nuevo.");
    const json = JSON.parse(crudo.slice(crudo.indexOf("{"), crudo.lastIndexOf("}") + 1));
    json._meta = { modelo, segundos: Math.round((Date.now() - t0) / 1000), uso: j.usage };
    return json;
  } finally { clearInterval(reloj); }
}

// JSON válido no basta: cada operación exige su estructura. Si no cumple, se rechaza con un mensaje claro.
function validar(tipo, j) {
  const falla = (m) => { throw new Error("la respuesta de la IA vino incompleta (" + m + "). Intenta de nuevo."); };
  const lista = (x, m) => (Array.isArray(x) ? x : falla(m)), obj = (x, m) => (x && typeof x === "object" && !Array.isArray(x) ? x : falla(m));
  const txt = (x) => (typeof x === "string" ? x : x == null ? "" : String(x));
  if (!j || typeof j !== "object") falla("sin objeto");
  if (tipo === "analisis") {
    obj(j.ficha, "ficha");
    lista(j.requisitos, "requisitos").forEach((r, i) => { if (!r || typeof r !== "object" || typeof r.id !== "string" || !/^[\w.\-]{1,24}$/.test(r.id)) falla("requisito " + (i + 1)); r.cita = txt(r.cita); for (const k of ["categoria", "documento", "que_pide"]) r[k] = txt(r[k]); r.desecha = r.desecha === true; });
    if (new Set(j.requisitos.map((r) => r.id)).size !== j.requisitos.length) falla("requisitos con identificador repetido");
    for (const g of ["calendario", "garantias", "penas", "alertas"]) j[g] = Array.isArray(j[g]) ? j[g].filter((x) => x && typeof x === "object") : [];
    j.calendario.forEach((e) => { if (e.fecha && !/^\d{4}-\d{2}-\d{2}$/.test(e.fecha)) e.fecha = null; });
  } else if (tipo === "viabilidad") {
    const v = obj(j.viabilidad, "viabilidad"), rs = obj(j.resumen, "resumen");
    for (const k of ["requisitos_principales", "documentos_que_piden"]) rs[k] = Array.isArray(rs[k]) ? rs[k].filter((x) => x && typeof x === "object") : [];
    v.veredicto = txt(v.veredicto); v.explicacion = txt(v.explicacion);
    const p = num(v.puntaje); v.puntaje = p === null ? null : Math.max(0, Math.min(100, Math.round(p)));
    for (const k of ["a_favor", "en_contra", "que_falta", "aliados"]) v[k] = Array.isArray(v[k]) ? v[k].filter((x) => x && typeof x === "object") : [];
    j.preguntas_junta = lista(j.preguntas_junta || [], "preguntas").filter((x) => x && typeof x.pregunta === "string");
  } else if (tipo === "propuesta") {
    const soloObj = (xs) => xs.filter((x) => x && typeof x === "object" && !Array.isArray(x));
    const tec = obj(j.propuesta_tecnica, "propuesta técnica"); tec.secciones = soloObj(lista(tec.secciones, "secciones")); if (!tec.secciones.length) falla("propuesta técnica sin secciones");
    tec.secciones.forEach((x) => { x.titulo = txt(x.titulo); x.texto = txt(x.texto); });
    const e = obj(j.propuesta_economica, "propuesta económica");
    e.partidas = soloObj(lista(e.partidas, "partidas")); e.partidas.forEach((x) => { x.cantidad = num(x.cantidad); x.partida = txt(x.partida); x.descripcion = txt(x.descripcion); x.unidad = x.unidad ? txt(x.unidad) : null; });
    e.condiciones = Array.isArray(e.condiciones) ? soloObj(e.condiciones) : [];
  } else if (tipo === "presentacion") {
    const soloObj = (xs) => xs.filter((x) => x && typeof x === "object" && !Array.isArray(x));
    j.escritos = soloObj(lista(j.escritos, "escritos")); j.escritos.forEach((x) => { x.id = txt(x.id); x.titulo = txt(x.titulo); x.texto = txt(x.texto); });
    j.plan = Array.isArray(j.plan) ? soloObj(j.plan) : []; j.checklist_entrega = Array.isArray(j.checklist_entrega) ? soloObj(j.checklist_entrega) : [];
  }
  return j;
}

// Si mientras la IA respondía se cambió de licitación o de documentos, esa respuesta ya no corresponde.
function vigente(c) { if (c !== (st.corrida || 0)) { const e = new Error("respuesta de un expediente anterior, descartada"); e.viejo = true; throw e; } }

/* ================= Lectura de archivos ================= */
async function leerArchivo(f) {
  const n = f.name.toLowerCase();
  if (n.endsWith(".txt")) return await f.text();
  if (n.endsWith(".docx")) return (await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value;
  if (n.endsWith(".pdf")) {
    const pdf = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
    let t = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const c = await (await pdf.getPage(i)).getTextContent();
      t += c.items.map((x) => x.str + (x.hasEOL ? "\n" : " ")).join("") + "\n";
    }
    if (t.replace(/\s/g, "").length < pdf.numPages * 40)
      throw new Error(`"${f.name}" parece un PDF escaneado (sin texto). Súbelo en Word o en un PDF con texto.`);
    return t;
  }
  throw new Error("Formato no soportado: " + f.name);
}

/* ================= CONFIGURACIÓN · MI EMPRESA ================= */
// Valores de ejemplo: cada quien los cambia por los suyos. Se guardan solo en el navegador.
const PERFIL_EJEMPLO = {
  materias: "cómputo, servidores, red lan, wlan, switches, ciberseguridad, centro de datos, ups, pantallas, licenciamiento, licencias, software, tecnologías de la información, telecomunicaciones, videovigilancia, soporte técnico",
  tipo: "Persona moral · pequeña empresa (MIPYME)",
  giro: "Integradora de tecnologías de la información",
  capacidad: "Venta, instalación y soporte de equipo de cómputo, servidores, redes, ciberseguridad, UPS y pantallas. Cobertura nacional con base en CDMX.",
  experiencia: "",
  aliados: [
    { nombre: "Fabricantes (Dell, Lenovo, HP)", aporta: "Cartas de fabricante, equipo, garantías y soporte de marca" },
    { nombre: "Mayorista con línea de crédito", aporta: "Financiamiento, inventario y logística de entrega" },
    { nombre: "Socio de servicios", aporta: "Ingenieros certificados para instalación, mesa de ayuda y atención en sitio" },
  ],
};
const perfil = { ...PERFIL_EJEMPLO, ...leer("bc_perfil", {}) };
const CAMPOS_PERFIL = { cfgMaterias: "materias", cfgTipo: "tipo", cfgGiro: "giro", cfgCapacidad: "capacidad", cfgExperiencia: "experiencia" };
for (const [id, k] of Object.entries(CAMPOS_PERFIL)) {
  $("#" + id).value = perfil[k] || "";
  $("#" + id).addEventListener("input", (e) => { perfil[k] = e.target.value; guardar("bc_perfil", perfil); });
}
function pintarAliados() {
  $("#aliados").innerHTML = perfil.aliados.map((a, i) => `<div class="aliado">
    <input data-ali="${i}" data-k="nombre" placeholder="Aliado" value="${esc(a.nombre)}">
    <input data-ali="${i}" data-k="aporta" placeholder="Qué puede aportar" value="${esc(a.aporta)}">
    <button data-quitar-ali="${i}" title="Quitar">×</button></div>`).join("") || '<p class="nota">Sin aliados registrados.</p>';
}
$("#aliados").addEventListener("input", (e) => {
  const i = e.target.dataset.ali; if (i === undefined) return;
  perfil.aliados[i][e.target.dataset.k] = e.target.value; guardar("bc_perfil", perfil);
});
$("#aliados").addEventListener("click", (e) => {
  const b = e.target.closest("[data-quitar-ali]"); if (!b) return;
  perfil.aliados.splice(b.dataset.quitarAli, 1); guardar("bc_perfil", perfil); pintarAliados();
});
$("#btnAliado").addEventListener("click", () => { perfil.aliados.push({ nombre: "", aporta: "" }); pintarAliados(); });
pintarAliados();

function perfilTexto() {
  const ali = perfil.aliados.filter((a) => a.nombre.trim());
  return `Tipo de empresa: ${perfil.tipo || "[sin dato]"}\nGiro: ${perfil.giro || "[sin dato]"}\nCapacidad: ${perfil.capacidad || "[sin dato]"}\n` +
    `Experiencia: ${perfil.experiencia || "[sin dato]"}\nMaterias de interés: ${perfil.materias}\nALIADOS:\n` +
    (ali.length ? ali.map((a) => `- ${a.nombre}: ${a.aporta || "[sin detalle]"}`).join("\n") : "- (ninguno)");
}

/* ================= 1. LICITACIONES DEL DÍA ================= */
// El robot (npm run radar, programado a diario) deja datos/licitaciones-hoy.json con el listado
// vigente de ComprasMX y marca las NUEVAS (las que no estaban en la corrida anterior).
const sinAcentos = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const COL = { num: "Número de procedimiento", nom: "Nombre", dep: "Dependencia (siglas)", uc: "Unidad compradora", tipo: "Tipo de procedimiento",
  contr: "Tipo de contratación", car: "Carácter", ja: "Junta de aclaraciones", ap: "Presentación y apertura", ent: "Entidad", liga: "Liga", nueva: "Nueva" };

async function cargarDia() {
  try {
    const r = await fetch("datos/licitaciones-hoy.json", { cache: "no-store" });
    if (!r.ok) throw new Error("sin archivo del día");
    st.dia = await r.json();
  } catch {
    st.dia = null;
    $("#diaEstado").innerHTML = 'Aún no hay monitoreo de hoy. Corre <code>npm run radar</code> o sube un listado exportado de ComprasMX.';
  }
  pintarDia();
}

function materias() { return perfil.materias.split(/[,\n;]+/).map((m) => m.trim()).filter(Boolean); }
function coincide(nombre, mats) {
  // "Servidores públicos" son personas, no equipos: se quita antes de comparar para no dar falsos positivos.
  const n = " " + sinAcentos(nombre).replace(/[^a-z0-9]+/g, " ").replace(/\b(servidor(es|as|a)?|persona(s)?) public[oa]s?\b/g, " ") + " ";
  return mats.filter((m) => n.includes(" " + sinAcentos(m).replace(/[^a-z0-9]+/g, " ").trim() + " "));
}

function pintarDia() {
  if (!st.dia) { $("#listaDia").innerHTML = ""; $("#barraSel").hidden = true; return; }
  const mats = materias(), ahora = ahoraCDMX();
  // Se descartan las que ya pasaron su presentación y apertura (fecha Y hora, horario de CDMX).
  let filas = st.dia.filas.map((f) => ({ f, m: coincide(f[COL.nom], mats) })).filter((x) => x.m.length)
    .filter((x) => !x.f[COL.ap] || (x.f[COL.ap].length > 10 ? x.f[COL.ap].slice(0, 16) >= ahora : x.f[COL.ap].slice(0, 10) >= ahora.slice(0, 10)));
  const nNuevas = filas.filter((x) => x.f[COL.nueva]).length;
  if ($("#soloNuevas").checked) filas = filas.filter((x) => x.f[COL.nueva]);
  filas.sort((a, b) => (b.f[COL.nueva] ? 1 : 0) - (a.f[COL.nueva] ? 1 : 0)
    || (st.calif[b.f[COL.num]]?.afinidad ?? -1) - (st.calif[a.f[COL.num]]?.afinidad ?? -1)
    || (a.f[COL.ap] || "9999").localeCompare(b.f[COL.ap] || "9999"));
  st.listaDia = filas.map((x) => x.f);
  const cuando = st.dia.consultado ? new Date(st.dia.consultado).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }) : st.dia.fecha;
  $("#diaEstado").innerHTML = `Monitoreo de ComprasMX del <b>${esc(cuando)}</b>: ${miles(st.dia.filas.length)} procedimientos vigentes` +
    (st.dia.comparado_con ? ` · <b>${num(st.dia.nuevas) ?? 0} detectados</b> desde ${esc(st.dia.comparado_con)}` : " · primera corrida (mañana se marcan los nuevos)") +
    `. En tus materias: <b>${filas.length}</b>${nNuevas ? ` (${nNuevas} recién detectados)` : ""}. <a href="#" data-ir="config">Cambiar materias</a>` +
    `<br><span class="nota">"Nueva" = no estaba en la corrida anterior del robot; ComprasMX no publica la fecha de publicación en su listado.</span>` +
    (horasDesde(st.dia.consultado) > 24 ? `<br><b style="color:var(--mal)">⚠ Este listado tiene más de 24 horas: vuelve a correr el monitoreo antes de decidir.</b>` : "");
  const clase = { "Va": "va", "Revisar": "revisar", "No va": "nova" };
  $("#listaDia").innerHTML = filas.slice(0, 80).map(({ f, m }) => {
    const num = f[COL.num], c = st.calif[num], sel = st.sel.has(num);
    return `<div class="op lic ${sel ? "sel" : ""}">
      <input type="checkbox" data-sel="${esc(num)}" ${sel ? "checked" : ""} title="Me interesa">
      <div class="af">${c ? `<b style="color:${c.afinidad >= 70 ? "var(--ok)" : c.afinidad >= 45 ? "var(--med)" : "var(--suave)"}">${c.afinidad}</b><span>afinidad</span>` : ""}</div>
      <div><div class="num">${esc(num)}${f[COL.nueva] ? '<span class="nueva" title="No estaba en la corrida anterior del robot">NUEVA</span>' : ""}</div>
        <h4>${esc(f[COL.nom])}</h4>
        <p class="nota" style="margin:0">${esc([f[COL.uc] || f[COL.dep], f[COL.tipo], f[COL.car], f[COL.ent]].filter(Boolean).join(" · "))}</p>
        <p style="font-size:13px">${f[COL.ja] ? "Junta de aclaraciones: <b>" + esc(f[COL.ja]) + "</b> · " : ""}Presentación y apertura: <b>${esc(f[COL.ap] || "por definir")}</b></p>
        <p>${m.map((x) => `<span class="mat">${esc(x)}</span>`).join("")}</p>
        ${c ? `<p>${esc(c.por_que)}</p>${c.riesgos ? `<p class="rie">⚠ ${esc(c.riesgos)}</p>` : ""}` : ""}</div>
      <div class="lado">${c ? `<span class="dec ${clase[c.decision] || "nova"}">${esc(c.decision)}</span>` : ""}
        ${f[COL.liga] ? `<a class="secundario boton" href="${esc(f[COL.liga])}" target="_blank" rel="noopener">Ver en ComprasMX ↗</a>` : ""}</div></div>`;
  }).join("") || '<div class="tarjeta"><p class="nota" style="margin:0">Hoy no hay procedimientos en tus materias con ese filtro.</p></div>';
  $("#btnCalificar").disabled = !filas.length;
  pintarSel();
}
function pintarSel() {
  $("#barraSel").hidden = st.sel.size === 0;
  $("#selCuenta").innerHTML = `<b>${st.sel.size}</b> licitación(es) elegida(s)`;
}
$("#soloNuevas").addEventListener("change", pintarDia);
$("#listaDia").addEventListener("change", (e) => {
  const num = e.target.dataset.sel; if (!num) return;
  e.target.checked ? st.sel.add(num) : st.sel.delete(num);
  guardar("bc_sel", [...st.sel]);
  e.target.closest(".op").classList.toggle("sel", e.target.checked); pintarSel();
});

// Visto bueno 1: la selección de licitaciones.
$("#btnVbSeleccion").addEventListener("click", () => {
  st.elegidas = (st.dia?.filas || []).filter((f) => st.sel.has(f[COL.num]));
  // El caso de demostración sigue disponible como expediente aparte; cualquier otro expediente que ya no esté elegido se limpia.
  if (st.demoLic && st.actual === st.demoLic && st.datos) st.elegidas = [st.demoLic, ...st.elegidas.filter((f) => f[COL.num] !== st.demoLic[COL.num])];
  if (st.actual && !st.elegidas.some((f) => f[COL.num] === st.actual[COL.num])) { limpiarExpediente(true); st.actual = null; }
  guardar("bc_elegidas", st.elegidas);
  guardar("bc_vb_seleccion", new Date().toISOString());
  marcarHecho("dia"); pintarElegidas();
  aviso(`Visto bueno registrado: ${st.elegidas.length} licitación(es) pasan a resumen y viabilidad.`);
  irA("viabilidad");
});

// Calificación opcional con IA: solo sobre las que ya coinciden con mis materias.
$("#btnCalificar").addEventListener("click", async () => {
  $("#btnCalificar").disabled = true;
  try {
    const cols = [COL.num, COL.nom, COL.uc, COL.tipo, COL.contr, COL.car, COL.ja, COL.ap, COL.ent];
    const tabla = [cols.join(" | "), ...st.listaDia.slice(0, 150).map((f) => cols.map((c) => String(f[c] || "").replace(/\s+/g, " ")).join(" | "))].join("\n");
    const r = await preguntarIA(PROMPT_RADAR, `=== PERFIL ===\n${perfilTexto()}\nFecha de hoy: ${hoyCDMX()}\n\n=== LISTADO COMPRASMX ===\n${tabla}`, "Calificando oportunidades");
    aplicarCalificacion(r); aviso("");
  } catch (err) { aviso("No se pudo: " + err.message, true); }
  $("#btnCalificar").disabled = false;
});
function aplicarCalificacion(r) {
  const validos = new Set((st.dia?.filas || []).map((f) => f[COL.num]));
  st.calif = {};
  // Verificación sin IA: solo se aceptan números que existen en el listado real.
  for (const o of r.oportunidades || []) if (validos.has(o.numero)) st.calif[o.numero] = o;
  $("#radarResumen").textContent = r.resumen || ""; $("#radarResumen").hidden = !r.resumen;
  pintarDia();
}

// Alternativa manual: subir el listado exportado (Excel/CSV) o el JSON del robot.
$("#archListado").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    if (f.name.toLowerCase().endsWith(".json")) st.dia = JSON.parse(await f.text());
    else {
      const libro = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      const filas = XLSX.utils.sheet_to_json(libro.Sheets[libro.SheetNames[0]], { header: 1, raw: false, defval: "" }).filter((r) => r.some((c) => String(c).trim()));
      const ini = Math.max(0, filas.findIndex((r) => r.filter((c) => String(c).trim()).length >= 4));
      const enc = filas[ini].map((c) => String(c).trim());
      st.dia = { fecha: hoyCDMX(), consultado: null,
        filas: filas.slice(ini + 1).map((r) => Object.fromEntries(enc.map((c, i) => [c, String(r[i] ?? "").trim()]))) };
    }
    st.calif = {}; pintarDia();
    aviso(`Listado leído: ${miles(st.dia.filas.length)} procedimientos.`);
  } catch (err) { aviso("No pude leer el listado: " + err.message, true); }
});

/* ================= 2. RESUMEN Y VIABILIDAD ================= */
function pintarElegidas() {
  if (!st.actual && st.elegidas.length) st.actual = st.elegidas[0];
  $("#elegidas").innerHTML = st.elegidas.map((f, i) =>
    `<button class="chip ${st.actual && st.actual[COL.num] === f[COL.num] ? "activa" : ""}" data-elegida="${i}">${esc(f[COL.num])}</button>`).join("");
  const a = st.actual;
  $("#ayudaBases").innerHTML = a
    ? `<b>${esc(a[COL.nom])}</b><br>Baja las bases con <code>npm run bases -- "${esc(a[COL.liga] || "liga del expediente en ComprasMX")}"</code> (tú resuelves el CAPTCHA de ComprasMX) o desde ${a[COL.liga] ? `<a href="${esc(a[COL.liga])}" target="_blank" rel="noopener">su expediente ↗</a>` : "ComprasMX"}, y súbelas aquí.`
    : "Elige licitaciones en el paso 1, o sube directamente una convocatoria.";
}
$("#elegidas").addEventListener("click", (e) => {
  const b = e.target.closest("[data-elegida]"); if (!b) return;
  const nueva = st.elegidas[b.dataset.elegida];
  if (st.actual && nueva[COL.num] !== st.actual[COL.num]) limpiarExpediente(true); // cada licitación es un expediente aparte
  st.actual = nueva; pintarElegidas();
});

// Cambiar de licitación o de documentos invalida todo lo que se calculó con los anteriores.
function limpiarExpediente(conDocumentos) {
  st.corrida = (st.corrida || 0) + 1;
  Object.assign(st, { datos: null, viab: null, preguntas: [], prop: null, pres: null, estados: {}, checks: {}, precios: {}, cants: {}, iva: 16, vb: {}, clave: null });
  if (conDocumentos) {
    st.textoBases = ""; st.textoActas = ""; st.nombreBases = "";
    $("#nomBases").textContent = ""; $("#nomActas").textContent = "";
    $("#zonaBases").classList.remove("lista"); $("#zonaActas").classList.remove("lista");
    $("#archBases").value = ""; $("#archActas").value = ""; $("#btnAnalizar").disabled = true;
  }
  for (const id of ["resultado", "veredicto", "resJunta", "resProp", "resPres"]) $("#" + id).hidden = true;
  $("#juntaVacia").hidden = false; $("#presVacia").hidden = false;
  $("#btnPropuesta").disabled = true; $("#notaProp").textContent = "";
  for (const p of ["viabilidad", "junta", "propuesta", "presentar"]) $(`.pasos button[data-paso="${p}"]`).classList.remove("hecho");
  $("#avisoFolio").hidden = true;
  $("#chkVbJunta").checked = false; $("#chkVbFinal").checked = false;
}
// Comprueba (sin IA) que el documento analizado sea el de la licitación elegida.
function revisarFolio() {
  const elegido = st.actual?.[COL.num], leido = st.datos?.ficha?.numero, limpio = (t) => String(t || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const distinto = elegido && leido && !limpio(leido).includes(limpio(elegido)) && !limpio(elegido).includes(limpio(leido));
  $("#avisoFolio").hidden = !distinto;
  if (distinto) $("#avisoFolio").textContent = `⚠ El documento analizado dice ${leido}, pero la licitación elegida es ${elegido}. Revisa que subiste las bases correctas.`;
}

$("#archBases").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    aviso(`Leyendo ${f.name}…`);
    const texto = await leerArchivo(f);
    const habiaActas = !!st.textoActas;
    limpiarExpediente(true); // bases nuevas: ni el análisis ni las actas anteriores siguen valiendo
    st.textoBases = texto; st.nombreBases = f.name;
    $("#nomBases").textContent = `${f.name} · ${miles(st.textoBases.length)} caracteres`;
    $("#zonaBases").classList.add("lista");
    $("#btnAnalizar").disabled = false;
    aviso(`Listo: ${miles(st.textoBases.length)} caracteres leídos.` + (habiaActas ? " Se quitaron las actas anteriores: súbelas de nuevo si corresponden a estas bases." : ""));
  } catch (err) { aviso(err.message, true); }
});
$("#archActas").addEventListener("change", async (e) => {
  if (st.datos) { limpiarExpediente(false); aviso("Actas nuevas: vuelve a analizar para que el resultado las tome en cuenta."); }
  st.textoActas = ""; const nombres = [];
  try {
    for (const f of e.target.files) { st.textoActas += `\n=== ACTA: ${f.name} ===\n` + (await leerArchivo(f)); nombres.push(f.name); }
    $("#nomActas").textContent = nombres.join(", ");
    $("#zonaActas").classList.toggle("lista", nombres.length > 0);
  } catch (err) { aviso(err.message, true); st.textoActas = ""; }
});

$("#btnAnalizar").addEventListener("click", async () => {
  $("#btnAnalizar").disabled = true;
  const corrida = st.corrida || 0;
  try {
    const json = await preguntarIA(PROMPT_SISTEMA,
      "=== CONVOCATORIA ===\n" + st.textoBases + (st.textoActas ? "\n\n" + st.textoActas : ""),
      "Analizando la convocatoria (1 a 3 minutos)");
    vigente(corrida); validar("analisis", json);
    json._meta.documento = st.nombreBases;
    // Análisis nuevo: no se heredan preguntas, precios ni vistos buenos de una corrida anterior del mismo folio.
    const clave = "bc_" + (json.ficha?.numero || "doc");
    for (const k of ["_vb", "_preguntas", "_precios", "_cants", "_iva", "_checks", "_estados"]) localStorage.removeItem(clave + k);
    mostrarAnalisis(json, st.textoBases + "\n" + st.textoActas);
    const v = await preguntarIA(PROMPT_VIABILIDAD, `=== PERFIL ===\n${perfilTexto()}\n\n=== ANÁLISIS DE LA CONVOCATORIA ===\n${JSON.stringify(analisisCompacto())}`,
      "Calculando la viabilidad para tu empresa");
    vigente(corrida); validar("viabilidad", v);
    mostrarViabilidad(v);
    aviso("");
  } catch (err) { if (err.viejo) { $("#btnAnalizar").disabled = !st.textoBases; return; } aviso("No se pudo analizar: " + err.message, true); }
  $("#btnAnalizar").disabled = false;
});

function mostrarAnalisis(json, fuente) {
  st.datos = json;
  prepararFuente(fuente);
  st.clave = "bc_" + (json.ficha?.numero || "doc");
  st.estados = JSON.parse(localStorage.getItem(st.clave + "_estados") || "{}");
  for (const g of ["calendario", "requisitos", "garantias", "penas", "alertas"]) (json[g] || []).forEach((x) => (x._v = verificar(x.cita)));
  st.precios = leer(st.clave + "_precios", {});
  st.cants = leer(st.clave + "_cants", {});
  st.iva = num(leer(st.clave + "_iva", 16)) ?? 16;
  st.vb = leer(st.clave + "_vb", {});
  revisarFolio();
  pintarFicha(); pintarKPIs(); pintarMatriz(); pintarCalendario(); pintarGarantias();
  const cats = [...new Set(json.requisitos.map((r) => r.categoria))];
  $("#fCategoria").innerHTML = '<option value="">Todas las categorías</option>' + cats.map((c) => `<option>${esc(c)}</option>`).join("");
  const m = json._meta || {};
  $("#meta").textContent = `Documento: ${m.documento || "—"} · Modelo: ${m.modelo || "—"} · Tiempo: ${m.segundos ?? "—"} s` +
    (m.uso ? ` · Tokens: ${miles(m.uso.prompt_tokens)} de entrada, ${miles(m.uso.completion_tokens)} de salida` : "") +
    ". La verificación de citas se hace en tu navegador, sin IA.";
  $("#resultado").hidden = false;
  $("#btnPropuesta").disabled = false;
  $("#notaProp").textContent = `Convocatoria cargada: ${json.ficha?.numero || ""}.`;
  for (const id of ["juntaNum", "propNum", "presNum"]) $("#" + id).textContent = "· " + (json.ficha?.numero || "");
}

// El análisis ya extraído (sin citas largas) es lo que recibe la IA para dictaminar la viabilidad.
function analisisCompacto() {
  // Se quita la cita larga, pero se conserva si la app la localizó o no en el documento.
  const d = st.datos, sinCita = ({ cita, _v, ...r }) => (_v ? { ...r, cita_en_documento: { ok: "localizada", parcial: "parcial", mal: "NO localizada" }[_v.nivel] } : r);
  return { ficha: sinCita(d.ficha || {}), calendario: (d.calendario || []).map(sinCita), requisitos: d.requisitos.map(sinCita),
    garantias: (d.garantias || []).map(sinCita), penas: (d.penas || []).map(sinCita), alertas: (d.alertas || []).map(sinCita) };
}

// Referencia a un requisito de la matriz: la app comprueba que el id exista (sin IA) y abre su cita.
function refReq(id) {
  if (!id) return "";
  const i = st.datos.requisitos.findIndex((r) => r.id === id);
  return i < 0 ? `<span class="ref mal" title="La IA citó un requisito que no existe en la matriz">${esc(id)} ✖</span>`
    : `<button class="ref ok ver" data-g="requisitos" data-i="${i}" title="Ver la cita en el documento">${esc(id)}</button>`;
}

function mostrarViabilidad(v) {
  st.viab = v;
  const via = v.viabilidad || {}, res = v.resumen || {};
  const tono = /^No/i.test(via.veredicto) ? "no" : via.veredicto === "Viable" ? "si" : "cond";
  $("#veredicto").className = "veredicto " + tono; $("#veredicto").hidden = false;
  $("#veredicto").innerHTML = `<div class="p">${num(via.puntaje) ?? "—"}<small>/100</small></div><h2>${esc(via.veredicto || "")}</h2><p>${esc(via.explicacion || "")}</p>`;
  const lista = (xs, campo) => `<ul class="puntos">${(xs || []).map((x) => `<li>${esc(x[campo])} ${refReq(x.requisito_id)}</li>`).join("") || "<li>—</li>"}</ul>`;
  const fechas = (st.datos.calendario || []).filter((e) => e.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((e) => `<li><b>${fechaLarga(e.fecha)}${e.hora ? ", " + e.hora + " h" : ""}</b> · ${esc(e.evento)}</li>`).join("");
  $("#lResumen").innerHTML = `<div class="dos">
      <div><h3>Qué se licita</h3><p>${esc(res.que_se_licita || "")}</p><h3>Quién convoca</h3><p>${esc(res.quien_convoca || "")}</p>
        <h3>Fechas clave</h3><ul class="puntos">${fechas || "<li>—</li>"}</ul></div>
      <div><h3>Requisitos principales</h3>${lista(res.requisitos_principales, "texto")}
        <h3>Documentos que se piden</h3>${lista(res.documentos_que_piden, "texto")}</div></div>`;
  const nombres = new Set(perfil.aliados.map((a) => a.nombre.trim()));
  $("#lViab").innerHTML = `<div class="dos">
      <div><h3>✔ Por qué sí</h3>${lista(via.a_favor, "punto")}</div>
      <div><h3>✖ Por qué no</h3>${lista(via.en_contra, "punto")}</div></div>
    <h3>Qué me faltaría y cómo cubrirlo</h3>
    ${(via.que_falta || []).map((x) => `<div class="falta"><b>${esc(x.falta)}</b> ${refReq(x.requisito_id)}<br>${esc(x.como_cubrirlo)}
      ${x.aliado ? `<br><span class="ali">Aliado: ${esc(x.aliado)}${nombres.has(x.aliado) ? "" : " (✖ no está en tu lista)"}</span>` : ""}</div>`).join("") || "<p>Nada pendiente.</p>"}
    <h3>Lo que aportan mis aliados en esta licitación</h3>
    <ul class="puntos">${(via.aliados || []).map((a) => `<li><b>${esc(a.aliado)}</b>${nombres.has(a.aliado) ? "" : " (✖ no está en tu lista)"}: ${esc(a.aporta)}</li>`).join("") || "<li>—</li>"}</ul>`;
  st.preguntas = leer(st.clave + "_preguntas", null) || (v.preguntas_junta || []).map((p) => ({ ...p, incluir: true }));
  pintarJunta();
}
$("#btnSiParticipo").addEventListener("click", () => { marcarHecho("viabilidad"); irA("junta"); });
$("#btnNoParticipo").addEventListener("click", () => { aviso("Descartada. Elige otra licitación del día."); irA("dia"); });

/* ================= 3. JUNTA DE ACLARACIONES ================= */
function pintarJunta() {
  $("#juntaVacia").hidden = true; $("#resJunta").hidden = false;
  const ev = (st.datos.calendario || []).filter((e) => /aclaraci/i.test(e.evento));
  $("#juntaFecha").innerHTML = ev.length ? ev.map((e) => `<b>${esc(e.evento)}:</b> ${e.fecha ? fechaLarga(e.fecha) : "fecha no indicada"}${e.hora ? ", " + e.hora + " h" : ""}`).join(" · ")
    : "La convocatoria no indica la fecha de la junta de aclaraciones.";
  $("#lPreguntas").innerHTML = st.preguntas.map((p, i) => `<div class="preg-ed ${p.incluir ? "" : "fuera"}">
    <input type="checkbox" data-preg="${i}" data-k="incluir" ${p.incluir ? "checked" : ""} title="Incluir">
    <div><input type="text" data-preg="${i}" data-k="numeral" value="${esc(p.numeral || "")}" title="${esc(p.numeral || "")}" placeholder="Numeral / anexo"><small>${esc(p.tema || "Pregunta propia")}</small></div>
    <textarea data-preg="${i}" data-k="pregunta">${esc(p.pregunta || "")}</textarea>
    <div>${refReq(p.requisito_id)}</div></div>`).join("");
  pintarVb();
}
$("#lPreguntas").addEventListener("input", (e) => {
  const i = e.target.dataset.preg; if (i === undefined) return;
  const k = e.target.dataset.k;
  st.preguntas[i][k] = k === "incluir" ? e.target.checked : e.target.value;
  if (k === "incluir") e.target.closest(".preg-ed").classList.toggle("fuera", !e.target.checked);
  guardar(st.clave + "_preguntas", st.preguntas);
  pintarVb(); // si cambian, la huella ya no coincide y se vuelve a aprobar
});
$("#btnPregunta").addEventListener("click", () => {
  st.preguntas.push({ id: "P" + String(st.preguntas.length + 1).padStart(2, "0"), numeral: "", tema: "", pregunta: "", incluir: true });
  pintarJunta();
});

// Vistos buenos 2 y 3: preguntas de la junta y propuesta final. Sin ellos no se descarga ni se abre ComprasMX.
// Cada visto bueno guarda la huella de lo que se aprobó; si el contenido cambia, deja de valer.
function huella(o) { const t = JSON.stringify(o); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return h.toString(16) + "-" + t.length; }
const huellaJunta = () => huella(st.preguntas.filter((p) => p.incluir).map((p) => [p.numeral, p.pregunta]));
const huellaFinal = () => huella({ junta: huellaJunta(), perfil, lic, bases: (st.textoBases || "").length, actas: (st.textoActas || "").length, iva: st.iva, precios: st.precios, cants: st.cants,
  tec: st.prop?.propuesta_tecnica?.secciones?.map((x) => x.texto), eco: st.prop?.propuesta_economica?.partidas?.map((x) => [x.partida, x.cantidad, x.unidad]),
  esc: st.pres?.escritos?.map((x) => x.texto) });
function vbVale(cual) {
  const v = st.vb[cual]; if (!v) return false;
  const actual = cual === "junta" ? huellaJunta() : huellaFinal();
  if (v.huella === actual) return true;
  delete st.vb[cual]; if (st.clave) guardar(st.clave + "_vb", st.vb); return false;
}
function darVb(cual, si) {
  si ? (st.vb[cual] = { fecha: new Date().toISOString(), huella: cual === "junta" ? huellaJunta() : huellaFinal() }) : delete st.vb[cual];
  guardar(st.clave + "_vb", st.vb);
}
// Pendientes que impiden llamar "aprobado" al paquete.
function pendientes() {
  const t = totales(), m = marcadores(), l = [];
  if (!vbVale("junta")) l.push("falta tu visto bueno a las preguntas de la junta (paso 3)");
  if (m.tec + m.esc) l.push(`${m.tec + m.esc} datos por completar [entre corchetes]`);
  if (t.con < t.n) l.push(`${t.n - t.con} partida(s) sin precio`);
  if (t.sinCant) l.push(`${t.sinCant} partida(s) sin cantidad confirmada`);
  const sinUnidad = (st.prop?.propuesta_economica?.partidas || []).filter((x) => !x.unidad).length;
  if (sinUnidad) l.push(`${sinUnidad} partida(s) con unidad por confirmar en la convocatoria`);
  const reqPend = (st.datos?.requisitos || []).filter((r) => !["listo", "na"].includes(st.estados[r.id])).length;
  if (reqPend) l.push(`${reqPend} requisito(s) de la matriz sin marcar como Listo o No aplica (paso 2)`);
  const chk = st.pres?.checklist_entrega || [], chkPend = chk.filter((_, i) => !st.checks["c" + i]).length;
  if (chkPend) l.push(`${chkPend} punto(s) de la verificación final sin marcar`);
  return l;
}
function pintarVb() {
  if (!st.datos) return;
  const j = vbVale("junta"), f = vbVale("final") && j;
  $("#chkVbJunta").checked = j; $("#vbJunta").classList.toggle("dado", j);
  $("#btnWordJunta").disabled = !j; $("#btnAJPropuesta").disabled = !j;
  marcarHecho("junta", j);
  $("#chkVbFinal").checked = f; $("#vbFinal").classList.toggle("dado", f);
  const pend = st.prop && st.pres ? pendientes() : ["falta preparar la propuesta"];
  const aprobado = f && pend.length === 0;
  $("#btnPaquete").disabled = !f;
  $("#btnPaquete").textContent = aprobado ? "Descargar el paquete aprobado" : "Descargar el paquete (BORRADOR)";
  $("#estadoPaquete").innerHTML = aprobado ? "<b style='color:var(--ok)'>Paquete aprobado:</b> sin pendientes detectados por la app."
    : `<b style="color:var(--mal)">Paquete en borrador.</b> Pendiente: ${pend.map(esc).join("; ")}.`;
  const cmx = $("#btnComprasMX");
  // Sin visto bueno el enlace no existe: ni con teclado se puede abrir ComprasMX.
  // ComprasMX solo se abre con el paquete aprobado: vistos buenos dados y sin pendientes.
  const abre = aprobado;
  cmx.classList.toggle("deshabilitado", !abre);
  if (abre) { cmx.href = "https://comprasmx.buengobierno.gob.mx/"; cmx.removeAttribute("aria-disabled"); cmx.tabIndex = 0; }
  else { cmx.removeAttribute("href"); cmx.setAttribute("aria-disabled", "true"); cmx.tabIndex = -1; }
  marcarHecho("presentar", aprobado);
  marcarHecho("propuesta", !!(st.prop && st.pres) && pend.filter((p) => !/visto bueno/.test(p)).length === 0);
}
$("#chkVbJunta").addEventListener("change", (e) => { darVb("junta", e.target.checked); pintarVb(); });
$("#chkVbFinal").addEventListener("change", (e) => {
  if (e.target.checked && !vbVale("junta")) { e.target.checked = false; return aviso("Primero aprueba las preguntas de la junta de aclaraciones (paso 3).", true); }
  if (e.target.checked && !(st.prop && st.pres)) { e.target.checked = false; return aviso("Primero prepara la propuesta (paso 4).", true); }
  darVb("final", e.target.checked); aviso(""); pintarVb(); pintarPresentar();
});
// Cambiar el perfil, los aliados o los datos del licitante invalida la aprobación final (la huella ya no coincide).
for (const id of ["paso-config"]) $("#" + id).addEventListener("input", () => { if (st.datos && st.vb.final) pintarVb(); });
$("#btnWordJunta").addEventListener("click", () => {
  const f = st.datos.ficha || {}, ps = st.preguntas.filter((p) => p.incluir && p.pregunta.trim());
  const texto = `${lic.ciudad || "[CIUDAD]"}, a ${new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}.\n\n` +
    `${f.convocante || "[CONVOCANTE]"}\nPresente.\n\nProcedimiento: ${f.numero || "[NÚMERO]"}\n${f.objeto || ""}\n\n` +
    `${lic.rep || "[REPRESENTANTE LEGAL]"}, en representación de ${lic.razon || "[RAZÓN SOCIAL]"}, con interés en participar en el procedimiento citado, ` +
    `presento las siguientes solicitudes de aclaración a la convocatoria:\n\n` +
    ps.map((p, i) => `${i + 1}. ${p.numeral ? "(" + p.numeral + ") " : ""}${p.pregunta}`).join("\n\n") +
    `\n\nAtentamente,\n\n\n${lic.rep || "[REPRESENTANTE LEGAL]"}\n${lic.cargo || "[CARGO]"}\n${lic.razon || "[RAZÓN SOCIAL]"}`;
  descargar(docWord([{ titulo: "Solicitudes de aclaración a la convocatoria", texto }]), `Preguntas_junta_${slug(f.numero)}.doc`, "application/msword");
});


function pintarFicha() {
  const f = st.datos.ficha || {};
  const campos = [["Procedimiento", f.procedimiento], ["Carácter", f.caracter], ["Medio", f.medio], ["Criterio de evaluación", f.criterio_evaluacion],
    ["Tipo de contrato", f.tipo_contrato], ["Vigencia", f.vigencia], ["Partidas", f.partidas], ["Convocante", f.convocante]];
  $("#ficha").innerHTML = `<div class="num">${esc(f.numero || "")}</div><h2>${esc(f.objeto || "Convocatoria")}</h2>
    <dl>${campos.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v || "—")}</dd></div>`).join("")}</dl>`;
}

function pintarKPIs() {
  const d = st.datos, rs = d.requisitos;
  const todas = ["calendario", "requisitos", "garantias", "penas", "alertas"].flatMap((g) => d[g] || []);
  const ok = todas.filter((x) => x._v.nivel === "ok").length, par = todas.filter((x) => x._v.nivel === "parcial").length, mal = todas.length - ok - par;
  const listos = rs.filter((r) => ["listo", "na"].includes(st.estados[r.id])).length;
  const pct = rs.length ? Math.round((listos / rs.length) * 100) : 0;
  $("#kpis").innerHTML = `
    <div class="kpi"><b>${rs.length}</b><span>requisitos identificados</span></div>
    <div class="kpi"><b style="color:var(--mal)">${rs.filter((r) => r.desecha).length}</b><span>son causal de desechamiento</span></div>
    <div class="kpi"><b style="color:var(--ok)">${ok}/${todas.length}</b><span>citas localizadas literal${par ? ` · ${par} parciales` : ""}${mal ? ` · <span style="color:var(--mal);font-weight:700">${mal} no localizadas</span>` : ""}</span></div>
    <div class="kpi"><b>${pct}%</b><span>avance de mi propuesta</span><div class="barra-av"><i style="width:${pct}%"></i></div></div>`;
}

function etiquetaVer(v, grupo, i) {
  if (!v) return "";
  const txt = { ok: "✔ Cita localizada", parcial: "≈ Cita parcial", mal: "✖ Cita no localizada" }[v.nivel];
  return `<button class="ver ${v.nivel}" data-g="${grupo}" data-i="${i}">${txt}</button>`;
}

function pintarMatriz() {
  const q = $("#buscar").value.toLowerCase(), cat = $("#fCategoria").value, soloD = $("#fDesecha").checked;
  let html = "", ultima = "";
  st.datos.requisitos.forEach((r, i) => {
    if (cat && r.categoria !== cat) return;
    if (soloD && !r.desecha) return;
    if (q && !(r.documento + " " + r.que_pide + " " + (r.numeral || "")).toLowerCase().includes(q)) return;
    if (r.categoria !== ultima) { html += `<tr class="cat"><td colspan="6">${esc(r.categoria)}</td></tr>`; ultima = r.categoria; }
    const e = st.estados[r.id] || "pendiente";
    html += `<tr class="${e !== "pendiente" ? "hecho" : ""}">
      <td><select data-id="${esc(r.id)}">
        <option value="pendiente" ${e === "pendiente" ? "selected" : ""}>Pendiente</option>
        <option value="listo" ${e === "listo" ? "selected" : ""}>Listo</option>
        <option value="na" ${e === "na" ? "selected" : ""}>No aplica</option></select></td>
      <td>${esc(r.id)}</td>
      <td class="doc"><b>${esc(r.documento)}</b><span>${esc(r.que_pide)}</span>
        ${r.modificacion_junta ? `<span class="junta">✎ Junta de aclaraciones: ${esc(r.modificacion_junta)}</span>` : ""}</td>
      <td>${esc(r.numeral || "—")}</td>
      <td>${r.desecha ? '<span class="etq si">Sí, desecha</span>' : '<span class="etq no">No</span>'}</td>
      <td>${etiquetaVer(r._v, "requisitos", i)}</td></tr>`;
  });
  $("#tMatriz tbody").innerHTML = html || '<tr><td colspan="6">Sin resultados con ese filtro.</td></tr>';
}
["#buscar", "#fCategoria", "#fDesecha"].forEach((s) => $(s).addEventListener("input", pintarMatriz));
document.addEventListener("change", (e) => {
  if (e.target.matches("#tMatriz select")) {
    st.estados[e.target.dataset.id] = e.target.value;
    localStorage.setItem(st.clave + "_estados", JSON.stringify(st.estados));
    pintarMatriz(); pintarKPIs(); pintarVb();
  }
  if (e.target.matches("[data-check]")) {
    st.checks[e.target.dataset.check] = e.target.checked;
    guardar(st.clave + "_checks", st.checks);
    pintarPresentar(); pintarVb();
  }
});

function pintarCalendario() {
  const hoy = new Date().toISOString().slice(0, 10);
  const ev = (st.datos.calendario || []).map((e, i) => ({ ...e, _i: i })).sort((a, b) => (a.fecha || "9999").localeCompare(b.fecha || "9999"));
  $("#linea").innerHTML = ev.map((e) => `<div class="hito ${e.fecha && e.fecha < hoy ? "pasado" : ""}">
    <div class="f">${e.fecha ? fechaLarga(e.fecha) : "Fecha no indicada"}${e.hora ? " · " + e.hora + " h" : ""}</div>
    <div>${esc(e.evento)}</div><div class="d">${esc(e.lugar || "")}</div>${etiquetaVer(e._v, "calendario", e._i)}</div>`).join("");
}
function pintarGarantias() {
  const item = (x, i, g) => `<div class="item"><h4>${esc(x.tipo || x.concepto)}</h4>
    <p>${esc(x.monto || "")}${x.plazo ? " · " + esc(x.plazo) : ""}${x.tope ? " · Tope: " + esc(x.tope) : ""}</p>${etiquetaVer(x._v, g, i)}</div>`;
  $("#lGarantias").innerHTML = (st.datos.garantias || []).map((x, i) => item(x, i, "garantias")).join("") || "<p>No se identificaron.</p>";
  $("#lPenas").innerHTML = (st.datos.penas || []).map((x, i) => item(x, i, "penas")).join("") || "<p>No se identificaron.</p>";
}
function pintarAlertas() { if (!$("#lAlertas")) return;
  $("#lAlertas").innerHTML = (st.datos.alertas || []).map((a, i) => `<div class="item ${a.nivel}">
    <h4>${a.nivel === "alta" ? "🔴" : "🟠"} ${esc(a.tema)}</h4><p>${esc(a.por_que)}</p>
    <p class="preg"><b>Pregunta sugerida para la junta:</b> ${esc(a.pregunta_sugerida)}</p>${etiquetaVer(a._v, "alertas", i)}</div>`).join("");
}

/* ================= 4. PROPUESTA TÉCNICA Y ECONÓMICA ================= */
const CAMPOS_LIC = [
  ["razon", "Razón social"], ["rfc", "RFC"], ["domicilio", "Domicilio fiscal"],
  ["rep", "Representante legal"], ["cargo", "Cargo del representante"], ["poder", "Escritura del poder (número, fecha, notario)"],
  ["acta", "Acta constitutiva (número, fecha, notario)"], ["correo", "Correo para notificaciones"], ["tel", "Teléfono"],
  ["estrato", "Estratificación (micro, pequeña, mediana)"], ["ciudad", "Ciudad para firmar"], ["objeto", "Objeto social (resumen)"],
];
const lic = leer("bc_licitante", {});
$("#formLicitante").innerHTML = CAMPOS_LIC.map(([k, t]) => `<label class="campo">${t}<input data-lic="${k}" value="${esc(lic[k] || "")}"></label>`).join("");
$("#formLicitante").addEventListener("input", (e) => { lic[e.target.dataset.lic] = e.target.value; guardar("bc_licitante", lic); });

$("#btnPropuesta").addEventListener("click", async () => {
  $("#btnPropuesta").disabled = true;
  const corrida = st.corrida || 0;
  try {
    // Expediente consolidado: bases + actas de la junta (las actas prevalecen en lo que modifiquen).
    const doc = (st.textoBases || window.DEMO_FUENTE || "") + (st.textoActas ? "\n\n=== ACTAS DE LA JUNTA DE ACLARACIONES (forman parte de la convocatoria y prevalecen sobre las bases en lo que las modifiquen) ===" + st.textoActas : "");
    const datosLic = CAMPOS_LIC.map(([k, t]) => `${t}: ${lic[k] || "[sin dato]"}`).join("\n");
    const hoy = hoyCDMX();
    const p = await preguntarIA(PROMPT_PROPUESTA,
      `=== PERFIL DE LA EMPRESA ===\n${perfilTexto()}\n\n=== DATOS DEL LICITANTE ===\n${datosLic}\n\n=== CONVOCATORIA ===\n${doc}`,
      "Redactando la propuesta técnica y el formato económico (1 a 3 minutos)");
    vigente(corrida); validar("propuesta", p);
    mostrarPropuesta(p);
    const reqs = st.datos.requisitos.map(({ id, categoria, documento, que_pide, numeral, desecha }) => ({ id, categoria, documento, que_pide, numeral, desecha }));
    const r = await preguntarIA(PROMPT_PRESENTACION,
      `=== DATOS DEL LICITANTE ===\n${datosLic}\nFecha de hoy: ${hoy}\n\n=== CALENDARIO ===\n${JSON.stringify(st.datos.calendario)}\n\n=== MATRIZ DE REQUISITOS ===\n${JSON.stringify(reqs)}\n\n=== CONVOCATORIA ===\n${doc}`,
      "Preparando escritos, plan y verificación final (1 a 3 minutos)");
    vigente(corrida); validar("presentacion", r);
    mostrarPresentacion(r);
    aviso("");
  } catch (err) { if (err.viejo) { $("#btnPropuesta").disabled = !st.datos; return; } aviso("No se pudo: " + err.message, true); }
  $("#btnPropuesta").disabled = false;
});

function mostrarPropuesta(p) {
  st.prop = p;
  const tec = p.propuesta_tecnica || { secciones: [] }, eco = p.propuesta_economica || { partidas: [], condiciones: [] };
  tec.secciones.forEach((x) => (x._v = verificar(x.cita)));
  eco.partidas.forEach((x) => (x._v = verificar(x.cita)));
  (eco.condiciones || []).forEach((x) => (x._v = verificar(x.cita)));
  $("#lTecnica").innerHTML = `<h3 style="margin-top:0">${esc(tec.titulo || "Propuesta técnica")}</h3>` + tec.secciones.map((x, i) =>
    `<div class="sec-tec"><h4>${i + 1}. ${esc(sinNum(x.titulo))}<span class="espacio"></span>${etiquetaVer(x._v, "secciones", i)}</h4><p>${marcar(esc(x.texto))}</p></div>`).join("");
  $("#ecoMoneda").textContent = (eco.moneda ? "Moneda: " + eco.moneda + ". " : "") + (eco.instrucciones || "");
  $("#lCondiciones").innerHTML = (eco.condiciones || []).map((c, i) => `<div class="item exp"><span>${esc(c.texto)}</span>${etiquetaVer(c._v, "condiciones", i)}</div>`).join("") || "<p>—</p>";
  pintarEconomica(); pintarKPIsProp();
  $("#resProp").hidden = false;
}

const dinero = (n) => n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100; // importes redondeados a centavos, partida por partida
// Cantidad de la partida: la de la convocatoria o, si no la trae, la que confirme la persona. Nunca se supone.
function cantidad(i) { const c = num(st.prop.propuesta_economica.partidas[i].cantidad); return c > 0 ? c : (num(st.cants[i]) > 0 ? num(st.cants[i]) : null); }
const precio = (i) => { const p = num(st.precios[i]); return p !== null && Number.isFinite(p) && p > 0 ? r2(p) : null; };
function importe(i) { const pu = precio(i), c = cantidad(i); return pu && c ? r2(pu * c) : null; }
function totales() {
  const ps = st.prop?.propuesta_economica?.partidas || [];
  let sub = 0, con = 0, sinCant = 0;
  ps.forEach((x, i) => { if (precio(i)) con++; if (!cantidad(i)) sinCant++; const im = importe(i); if (im) sub += im; });
  sub = r2(sub); const t0 = num(st.iva), tasa = t0 !== null && t0 >= 0 && t0 <= 100 ? t0 : 16, iva = r2(sub * tasa / 100);
  return { sub, iva, total: r2(sub + iva), tasa, con, sinCant, n: ps.length, definitivo: ps.length > 0 && con === ps.length && sinCant === 0 };
}
function pintarEconomica() {
  const ps = st.prop.propuesta_economica.partidas;
  $("#tEco tbody").innerHTML = ps.map((x, i) => {
    const c = num(x.cantidad), im = importe(i);
    return `<tr><td>${esc(x.partida)}</td><td>${esc(x.descripcion)}</td><td>${esc(x.unidad || "por confirmar")}</td>
      <td class="n">${c > 0 ? esc(c) : `<input type="number" min="0" step="any" data-cant="${i}" value="${esc(st.cants[i] ?? "")}" placeholder="confirmar" title="La convocatoria no indica la cantidad: confírmala tú">`}</td>
      <td class="n"><input type="number" min="0" step="0.01" data-precio="${i}" value="${esc(st.precios[i] ?? "")}" placeholder="0.00"></td>
      <td class="n" data-imp="${i}">${im ? dinero(im) : "pendiente"}</td><td>${etiquetaVer(x._v, "partidas", i)}</td></tr>`;
  }).join("") || '<tr><td colspan="7">La convocatoria no trae partidas identificables.</td></tr>';
  pintarTotales();
}
function pintarTotales() {
  const t = totales();
  $("#tEco tfoot").innerHTML = `<tr><td colspan="5">Subtotal</td><td class="n">${dinero(t.sub)}</td><td></td></tr>
    <tr><td colspan="5">IVA <input type="number" min="0" max="100" step="any" data-iva value="${esc(t.tasa)}" style="width:64px"> %</td><td class="n">${dinero(t.iva)}</td><td></td></tr>
    <tr><td colspan="5">Total ${t.definitivo ? "" : "(parcial, no definitivo)"}</td><td class="n">${dinero(t.total)}</td><td></td></tr>
    <tr><td colspan="7" style="font-weight:400;text-align:left;color:var(--suave);font-size:13px">Precios capturados por ti: ${t.con} de ${t.n} partidas${t.sinCant ? ` · ${t.sinCant} partida(s) sin cantidad confirmada: no entran al total` : ""}. Importes redondeados a centavos por partida. Confirma en la convocatoria la tasa de IVA, la moneda y el periodo de cada precio.</td></tr>`;
}
$("#tEco").addEventListener("change", (e) => {
  const d = e.target.dataset;
  aviso("");
  if (d.precio !== undefined) {
    const p = num(e.target.value), ok = p !== null && Number.isFinite(p) && p > 0 && r2(p) > 0;
    if (e.target.value !== "" && !ok) aviso("Precio no válido: debe ser mayor que cero, con máximo dos decimales. Se dejó sin capturar.", true);
    else if (ok && r2(p) !== p) aviso("El precio se redondeó a centavos.");
    st.precios[d.precio] = ok ? String(r2(p)) : ""; e.target.value = st.precios[d.precio];
    guardar(st.clave + "_precios", st.precios);
  } else if (d.cant !== undefined) {
    const c = num(e.target.value), ok = c !== null && Number.isFinite(c) && c > 0;
    if (e.target.value !== "" && !ok) aviso("Cantidad no válida: debe ser mayor que cero.", true);
    st.cants[d.cant] = ok ? String(c) : ""; e.target.value = st.cants[d.cant];
    guardar(st.clave + "_cants", st.cants);
  } else if (d.iva !== undefined) {
    const t = num(e.target.value), ok = t !== null && Number.isFinite(t) && t >= 0 && t <= 100;
    if (!ok) aviso("Tasa de IVA no válida: debe estar entre 0 y 100. Se dejó en 16 %; confírmala en la convocatoria.", true);
    st.iva = ok ? t : 16; guardar(st.clave + "_iva", st.iva);
  } else return;
  const i = d.precio ?? d.cant;
  if (i !== undefined) { const im = importe(i); $(`[data-imp="${i}"]`).textContent = im ? dinero(im) : "pendiente"; }
  pintarTotales(); pintarKPIsProp(); pintarVb(); // cambiar precios, cantidades o IVA invalida la aprobación final
});

function mostrarPresentacion(p) {
  st.pres = p;
  st.checks = leer(st.clave + "_checks", {});
  (p.escritos || []).forEach((x) => (x._v = verificar(x.cita)));
  (p.checklist_entrega || []).forEach((x) => (x._v = x.cita ? verificar(x.cita) : null));
  const hoy = hoyCDMX();
  $("#lPlan").innerHTML = (p.plan || []).map((t) => `<div class="hito ${t.fecha && t.fecha < hoy ? "pasado" : ""}">
    <div class="f">${t.fecha ? fechaLarga(t.fecha) : "Sin fecha"}</div><div>${esc(t.tarea)}</div><div class="d">${esc(t.detalle || "")}</div></div>`).join("");
  $("#lEscritos").innerHTML = (p.escritos || []).map((x, i) => `<details class="escrito">
    <summary>${esc(x.id)} · ${esc(x.titulo)}<span class="espacio"></span>${etiquetaVer(x._v, "escritos", i)}</summary>
    <div class="cuerpo"><pre>${marcar(esc(x.texto))}</pre><button class="secundario" data-word="${i}">Descargar en Word</button></div></details>`).join("");
  $("#lEntrega").innerHTML = (p.checklist_entrega || []).map((c, i) => `<div class="item entrega"><label>
    <input type="checkbox" data-check="c${i}" ${st.checks["c" + i] ? "checked" : ""}> <span>${esc(c.punto)}</span></label>
    ${c._v ? etiquetaVer(c._v, "checklist_entrega", i) : ""}</div>`).join("");
  pintarKPIsProp(); pintarPresentar();
}
const cuentaMarc = (t) => (String(t || "").match(/\[[^\]]+\]/g) || []).length;
function marcadores() {
  const tec = (st.prop?.propuesta_tecnica?.secciones || []).reduce((n, x) => n + cuentaMarc(x.texto), 0);
  const esc_ = (st.pres?.escritos || []).reduce((n, x) => n + cuentaMarc(x.texto), 0);
  return { tec, esc: esc_ };
}
function pintarKPIsProp() {
  if (!st.prop) return;
  const t = totales(), m = marcadores();
  $("#kpisProp").innerHTML = `
    <div class="kpi"><b>${st.prop.propuesta_tecnica.secciones.length}</b><span>secciones de la propuesta técnica</span></div>
    <div class="kpi"><b>${t.con}/${t.n}</b><span>partidas con precio capturado</span><div class="barra-av"><i style="width:${t.n ? (t.con / t.n) * 100 : 0}%"></i></div></div>
    <div class="kpi"><b>${(st.pres?.escritos || []).length}</b><span>escritos y manifiestos redactados</span></div>
    <div class="kpi"><b style="color:var(--med)">${m.tec + m.esc}</b><span>datos por completar [entre corchetes]</span></div>`;
}
function marcar(t) { return t.replace(/\[[^\]]+\]/g, (m) => `<span class="marc">${m}</span>`); }

function docWord(escritos) {
  const cuerpo = escritos.map((x) => `<h3 style="font-family:Arial">${esc(x.titulo)}</h3>` +
    esc(x.texto).split("\n").map((l) => `<p style="font-family:Arial;font-size:11pt;text-align:justify">${l || "&nbsp;"}</p>`).join("")).join('<br style="page-break-before:always">');
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"></head><body>${cuerpo}</body></html>`;
}
const slug = (t) => String(t || "licitacion").replace(/\W+/g, "_");
function wordTecnica() {
  const tec = st.prop.propuesta_tecnica;
  return docWord([{ titulo: tec.titulo || "Propuesta técnica", texto: tec.secciones.map((x, i) => `${i + 1}. ${sinNum(x.titulo).toUpperCase()}\n\n${x.texto}`).join("\n\n") }]);
}
function wordEconomica() {
  const eco = st.prop.propuesta_economica, t = totales(), f = st.datos.ficha || {};
  const filas = eco.partidas.map((x, i) => { const pu = parseFloat(st.precios[i]), c = cantidad(i), im = importe(i);
    return `<tr><td>${esc(x.partida)}</td><td>${esc(x.descripcion)}</td><td>${esc(x.unidad || "[UNIDAD]")}</td><td align="right">${c ? esc(c) : "[CANTIDAD]"}</td>
      <td align="right">${pu > 0 ? dinero(pu) : "[PRECIO]"}</td><td align="right">${im ? dinero(im) : "[IMPORTE]"}</td></tr>`; }).join("");
  return `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"></head><body style="font-family:Arial;font-size:10pt">
    <h3>Propuesta económica</h3><p>${esc(f.numero || "")} · ${esc(f.objeto || "")}</p><p>${esc(lic.razon || "[RAZÓN SOCIAL]")}${eco.moneda ? " · Moneda: " + esc(eco.moneda) : ""}</p>
    <table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;font-size:9pt"><tr><th>Partida</th><th>Descripción</th><th>Unidad</th><th>Cantidad</th><th>Precio unitario</th><th>Importe</th></tr>${filas}
    <tr><td colspan="5" align="right"><b>Subtotal</b></td><td align="right">${dinero(t.sub)}</td></tr>
    <tr><td colspan="5" align="right"><b>IVA ${esc(t.tasa)}%</b></td><td align="right">${dinero(t.iva)}</td></tr>
    <tr><td colspan="5" align="right"><b>Total${t.definitivo ? "" : " (PARCIAL, NO DEFINITIVO)"}</b></td><td align="right">${dinero(t.total)}</td></tr></table>
    ${(eco.condiciones || []).map((c) => `<p>• ${esc(c.texto)}</p>`).join("")}
    <p><br><br>${esc(lic.rep || "[REPRESENTANTE LEGAL]")}<br>${esc(lic.cargo || "[CARGO]")}</p></body></html>`;
}
const wordEscritos = () => docWord(st.pres.escritos);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-word]"); if (!b) return;
  const x = st.pres.escritos[b.dataset.word];
  descargar(selloBorrador(docWord([x])), `${pref()}${x.id}_${x.titulo.replace(/[^\p{L}\p{N}]+/gu, "_").slice(0, 50)}.doc`, "application/msword");
});
$("#btnWordTodos").addEventListener("click", () => descargar(selloBorrador(wordEscritos()), `${pref()}Escritos_${slug(st.datos.ficha?.numero)}.doc`, "application/msword"));
// Mientras el paquete no esté aprobado, toda descarga de la propuesta sale sellada como BORRADOR.
function esBorrador() { return !(vbVale("final") && vbVale("junta")) || pendientes().length > 0; }
function selloBorrador(html) {
  if (!esBorrador()) return html;
  return html.replace(/<body[^>]*>/, (m) => m + '<p style="font-family:Arial;color:#b00020;border:2px solid #b00020;padding:6px"><b>BORRADOR — NO PRESENTAR.</b> Falta completar datos o dar los vistos buenos en la app.</p>');
}
const pref = () => (esBorrador() ? "BORRADOR_" : "");
$("#btnWordTecnica").addEventListener("click", () => descargar(selloBorrador(wordTecnica()), `${pref()}Propuesta_tecnica_${slug(st.datos.ficha?.numero)}.doc`, "application/msword"));
$("#btnWordEco").addEventListener("click", () => descargar(selloBorrador(wordEconomica()), `${pref()}Propuesta_economica_${slug(st.datos.ficha?.numero)}.doc`, "application/msword"));
$("#btnCSVEco").addEventListener("click", () => {
  const filas = [["Partida", "Descripción", "Unidad", "Cantidad", "Precio unitario", "Importe"]];
  if (esBorrador()) filas.unshift(["BORRADOR — NO PRESENTAR. Falta completar datos o dar los vistos buenos en la app."]);
  st.prop.propuesta_economica.partidas.forEach((x, i) => { const pu = precio(i) || 0;
    filas.push([x.partida, x.descripcion, x.unidad || "", cantidad(i) ?? "", pu > 0 ? pu : "", importe(i) ?? ""]); });
  descargar("﻿" + filas.map((f) => f.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\r\n"), `${pref()}Propuesta_economica_${slug(st.datos.ficha?.numero)}.csv`, "text/csv");
});

/* ================= 5. PRESENTACIÓN EN COMPRASMX ================= */
function pintarPresentar() {
  if (!st.prop || !st.pres) return;
  $("#presVacia").hidden = true; $("#resPres").hidden = false;
  const t = totales(), m = marcadores(), rs = st.datos.requisitos;
  const listos = rs.filter((r) => ["listo", "na"].includes(st.estados[r.id])).length;
  const ch = (st.pres.checklist_entrega || []).length, hechos = Object.values(st.checks).filter(Boolean).length;
  const apertura = (st.datos.calendario || []).find((e) => /apertura|presentaci/i.test(e.evento) && e.fecha);
  const dias = apertura ? Math.ceil((new Date(apertura.fecha) - new Date(hoyCDMX())) / 864e5) : null;
  const vbs = [leer("bc_vb_seleccion", null), vbVale("junta"), vbVale("final")].filter(Boolean).length;
  $("#kpisPres").innerHTML = `
    <div class="kpi"><b style="color:${dias !== null && dias >= 0 && dias < 5 ? "var(--mal)" : dias !== null && dias < 0 ? "var(--suave)" : "var(--tinta)"}${dias !== null && dias < 0 ? ";font-size:20px;line-height:1.6" : ""}">${dias === null ? "—" : dias < 0 ? "Fecha vencida" : dias}</b><span>${dias !== null && dias >= 0 ? "días para la presentación y apertura" : dias !== null ? "la presentación y apertura de esta convocatoria ya pasó" : "presentación y apertura"}</span></div>
    <div class="kpi"><b>${listos}/${rs.length}</b><span>requisitos de la matriz listos</span><div class="barra-av"><i style="width:${rs.length ? (listos / rs.length) * 100 : 0}%"></i></div></div>
    <div class="kpi"><b>${hechos}/${ch}</b><span>verificación final</span><div class="barra-av"><i style="width:${ch ? (hechos / ch) * 100 : 0}%"></i></div></div>
    <div class="kpi"><b style="color:${vbs === 3 ? "var(--ok)" : "var(--med)"}">${vbs}/3</b><span>vistos buenos: selección, preguntas y propuesta final</span></div>`;
  const estado = (ok, txt) => `<span class="etq ${ok ? "no" : "si"}" style="${ok ? "background:var(--okf);color:var(--ok)" : ""}">${txt}</span>`;
  $("#lExpediente").innerHTML = [
    ["Propuesta técnica", `${st.prop.propuesta_tecnica.secciones.length} secciones`, m.tec === 0, m.tec ? `${m.tec} datos por completar` : "Completa"],
    ["Propuesta económica", `${t.n} partidas · Total ${t.definitivo ? "" : "parcial "}${dinero(t.total)}`, t.definitivo, t.definitivo ? "Precios y cantidades completos" : `Faltan ${t.n - t.con} precios${t.sinCant ? ` y ${t.sinCant} cantidades` : ""}`],
    ["Documentación legal y administrativa", `${st.pres.escritos.length} escritos y manifiestos`, m.esc === 0, m.esc ? `${m.esc} datos por completar` : "Completa"],
  ].map(([n, d, ok, txt]) => `<div class="item exp"><div><h4>${n}</h4><p>${d}</p></div>${estado(ok, txt)}</div>`).join("");
  pintarVb();
}
$("#btnPaquete").addEventListener("click", () => {
  if (!(vbVale("final") && vbVale("junta"))) return pintarVb();
  const n = slug(st.datos.ficha?.numero), pend = pendientes(), pre = pend.length ? "BORRADOR_" : "";
  const sello = pend.length ? `<p style="font-family:Arial;color:#b00020;border:2px solid #b00020;padding:6px"><b>BORRADOR — NO PRESENTAR.</b> Pendiente: ${pend.map(esc).join("; ")}.</p>` : "";
  const conSello = (h) => h.replace(/<body[^>]*>/, (m) => m + sello);
  [[wordTecnica(), `${pre}1_Propuesta_tecnica_${n}.doc`], [wordEconomica(), `${pre}2_Propuesta_economica_${n}.doc`], [wordEscritos(), `${pre}3_Documentacion_legal_${n}.doc`]]
    .forEach(([c, nombre], i) => setTimeout(() => descargar(conSello(c), nombre, "application/msword"), i * 400));
});

/* ================= Verificación de citas (sin IA) ================= */
function normalizar(t) {
  return (t || "").normalize("NFC").replace(/[“”«»„"]/g, '"').replace(/[‘’´`]/g, "'").replace(/[–—‐]/g, "-")
    .replace(/ /g, " ").replace(/\s+/g, " ").trim();
}
function palabras(t) { return t.toLowerCase().split(/[^\p{L}\p{N}%$.]+/u).filter(Boolean); }
function prepararFuente(texto) {
  fuenteN = normalizar(texto); fuenteL = fuenteN.toLowerCase();
  mapaPal = []; const ws = []; const re = /[\p{L}\p{N}%$.]+/gu; let m;
  while ((m = re.exec(fuenteL))) { ws.push(m[0]); mapaPal.push(m.index); }
  fuentePal = " " + ws.join(" ") + " ";
}
function verificar(cita) {
  const c = normalizar(cita).toLowerCase();
  if (!c) return { nivel: "mal", pos: -1, ratio: 0 };
  const pos = fuenteL.indexOf(c);
  if (pos >= 0) return { nivel: "ok", pos, largo: c.length, ratio: 1 };
  // Coincidencia por fragmentos de 5 palabras: tolera cortes de línea, viñetas o una palabra distinta.
  const w = palabras(c);
  if (w.length < 5) return { nivel: "mal", pos: -1, ratio: 0 };
  let hallados = 0, primera = -1;
  for (let i = 0; i + 5 <= w.length; i++) {
    const p = fuentePal.indexOf(" " + w.slice(i, i + 5).join(" ") + " ");
    if (p >= 0) { hallados++; if (primera < 0) primera = p; }
  }
  const ratio = hallados / (w.length - 4);
  if (ratio >= 0.6) {
    const idx = fuentePal.slice(0, primera + 1).trim().split(" ").filter(Boolean).length;
    return { nivel: "parcial", pos: mapaPal[idx] ?? -1, largo: c.length, ratio };
  }
  return { nivel: "mal", pos: -1, ratio };
}

document.addEventListener("click", (e) => {
  const b = e.target.closest(".ver[data-g]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const g = b.dataset.g;
  const lista = g === "escritos" || g === "checklist_entrega" ? st.pres[g]
    : g === "secciones" ? st.prop.propuesta_tecnica.secciones
    : g === "partidas" || g === "condiciones" ? st.prop.propuesta_economica[g] : st.datos[g];
  const x = lista[b.dataset.i], v = x._v;
  $("#mTitulo").textContent = x.documento || x.evento || x.tipo || x.concepto || x.tema || x.titulo || x.punto || x.descripcion || x.texto;
  $("#mEstado").innerHTML = {
    ok: '<span class="ver ok">✔ La cita aparece literalmente en el documento. Eso prueba que el texto existe, no que la conclusión sea correcta: léela.</span>',
    parcial: `<span class="ver parcial">≈ Coincide el ${Math.round(v.ratio * 100)}% de la cita. Revísala contra el original.</span>`,
    mal: '<span class="ver mal">✖ Esta cita NO aparece en el documento. No confíes en este dato sin revisarlo.</span>',
  }[v.nivel];
  $("#mCita").textContent = x.cita || "(sin cita)";
  if (v.pos >= 0) {
    const L = v.largo || 200, ini = Math.max(0, v.pos - 400), fin = Math.min(fuenteN.length, v.pos + L + 400);
    $("#mContexto").innerHTML = (ini > 0 ? "…" : "") + esc(fuenteN.slice(ini, v.pos)) + "<mark>" + esc(fuenteN.slice(v.pos, v.pos + L)) + "</mark>" + esc(fuenteN.slice(v.pos + L, fin)) + "…";
  } else $("#mContexto").textContent = "No se encontró un pasaje equivalente en el documento.";
  $("#modal").hidden = false;
}, true);
$("#cerrarModal").addEventListener("click", () => ($("#modal").hidden = true));

/* ================= Exportar ================= */
$("#btnCSV").addEventListener("click", () => {
  const filas = [["ID", "Categoría", "Documento", "Qué pide", "Numeral", "Causal de desechamiento", "Modificación en junta", "Estado", "Verificación de cita", "Cita textual"]];
  st.datos.requisitos.forEach((r) => filas.push([r.id, r.categoria, r.documento, r.que_pide, r.numeral || "", r.desecha ? "Sí" : "No",
    r.modificacion_junta || "", { listo: "Listo", na: "No aplica" }[st.estados[r.id]] || "Pendiente",
    { ok: "Cita localizada", parcial: "Cita parcial", mal: "Cita no localizada" }[r._v.nivel], r.cita]));
  const csv = "﻿" + filas.map((f) => f.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\r\n");
  descargar(csv, `Matriz_${(st.datos.ficha?.numero || "convocatoria").replace(/\W+/g, "_")}.csv`, "text/csv");
});
$("#btnICS").addEventListener("click", () => {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bases Claras//ES"];
  (st.datos.calendario || []).filter((e) => e.fecha).forEach((e, i) => {
    const d = e.fecha.replace(/-/g, ""), h = (e.hora || "").replace(":", "");
    L.push("BEGIN:VEVENT", `UID:bc-${d}-${i}@basesclaras`, h ? `DTSTART;TZID=America/Mexico_City:${d}T${h}00` : `DTSTART;VALUE=DATE:${d}`,
      `SUMMARY:${(st.datos.ficha?.numero || "")} · ${e.evento}`.replace(/[,;]/g, " "), `DESCRIPTION:${(e.lugar || "").replace(/[,;\n]/g, " ")}`,
      "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:Mañana", "END:VALARM", "END:VEVENT");
  });
  L.push("END:VCALENDAR");
  descargar(L.join("\r\n"), "Calendario_licitacion.ics", "text/calendar");
});

/* ================= Demo precalculada ================= */
// Carga un caso completo ya calculado (convocatoria pública FOVISSSTE N-176) para recorrer los 5 pasos sin gastar IA.
$("#btnDemo").addEventListener("click", async () => {
  try {
    aviso("Cargando la demo…");
    for (const f of ["fuente", "demo", "viabilidad", "propuesta", "presentacion", "radar"]) await cargarScript(`demo/${f}.js`).catch(() => {});
    if (window.DEMO_RADAR && st.dia) aplicarCalificacion(window.DEMO_RADAR);
    if (window.DEMO) {
      st.nombreBases = window.DEMO._meta?.documento;
      st.actual = st.demoLic = { [COL.num]: window.DEMO.ficha.numero, [COL.nom]: window.DEMO.ficha.objeto, [COL.liga]: "" };
      st.elegidas = [st.actual, ...st.elegidas.filter((f) => f[COL.num] !== st.actual[COL.num])];
      pintarElegidas();
      limpiarExpediente(true);
      mostrarAnalisis(validar("analisis", window.DEMO), window.DEMO_FUENTE);
      $("#nomBases").textContent = (st.nombreBases || "Convocatoria") + " · demo"; $("#zonaBases").classList.add("lista");
    }
    if (window.DEMO_VIAB) mostrarViabilidad(validar("viabilidad", window.DEMO_VIAB));
    if (window.DEMO_PROP) mostrarPropuesta(validar("propuesta", window.DEMO_PROP));
    if (window.DEMO_PRES) mostrarPresentacion(validar("presentacion", window.DEMO_PRES));
    aviso("Demo cargada: recorre los pasos 1 a 5. El paso 1 muestra el monitoreo real de ComprasMX; los pasos 2 a 5 son resultados PRECALCULADOS con IA sobre la convocatoria pública FOVISSSTE N-176 y un perfil de empresa de ejemplo.");
    irA("dia");
  } catch (err) { aviso("No se pudo cargar la demo: " + err.message, true); }
});
function cargarScript(src) {
  return new Promise((ok, mal) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = () => mal(new Error("No se encontró " + src));
    document.body.appendChild(s);
  });
}

/* ================= Utilidades ================= */
function descargar(contenido, nombre, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo })); a.download = nombre; a.click();
}
function aviso(t, error) { const e = $("#estado"); e.hidden = !t; e.textContent = t; e.classList.toggle("error", !!error); }
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
const sinNum = (t) => String(t || "").replace(/^\s*\d+[.)]\s*/, "");
const hoyCDMX = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Mexico_City" });
const ahoraCDMX = () => new Date().toLocaleString("sv-SE", { timeZone: "America/Mexico_City" }).slice(0, 16);
const num = (v) => (typeof v === "number" && isFinite(v) ? v : (typeof v === "string" && v.trim() !== "" && isFinite(Number(v)) ? Number(v) : null));
const horasDesde = (iso) => (iso ? (Date.now() - new Date(iso).getTime()) / 36e5 : 0);
function miles(n) { return Number(n || 0).toLocaleString("es-MX"); }
function fechaLarga(f) {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

// Arranque: carga el monitoreo del día y, con index.html#demo, el caso de demostración.
irA("dia");
pintarElegidas();
cargarDia().then(() => { if (location.hash === "#demo") $("#btnDemo").click(); });
