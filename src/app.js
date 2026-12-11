/* Bases Claras — app de una sola página, sin servidor.
   Etapa 1 · Radar: califica el listado exportado de ComprasMX contra el perfil de la empresa.
   Etapa 2 · Análisis: matriz de cumplimiento, calendario, garantías, penas y alertas.
   Etapa 3 · Presentación: plan de trabajo, borradores de escritos y checklist de entrega.
   Todo lo que dice la IA trae una cita, y la app la busca en el documento original SIN IA. */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const st = {
  listadoTexto: "", listadoN: "", radar: null, elegida: null,
  textoBases: "", textoActas: "", datos: null, pres: null, estados: {}, checks: {},
};
let fuenteN = "", fuenteL = "", fuentePal = "", mapaPal = [];

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

/* ================= Navegación ================= */
function irA(paso) {
  $$(".pasos button").forEach((b) => b.classList.toggle("activo", b.dataset.paso === paso));
  $$(".paso").forEach((s) => (s.hidden = s.id !== "paso-" + paso));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
$$(".pasos button").forEach((b) => b.addEventListener("click", () => irA(b.dataset.paso)));
document.addEventListener("click", (e) => { const b = e.target.closest("[data-ir]"); if (b) irA(b.dataset.ir); });
function marcarHecho(paso) { $(`.pasos button[data-paso="${paso}"]`).classList.add("hecho"); }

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

/* ================= 1. RADAR ================= */
const PERFIL_GIRO = "Integrador de tecnologías de la información: venta e instalación de equipo de cómputo (laptops, escritorio, servidores), almacenamiento, centros de datos, redes, ciberseguridad, UPS, pantallas LED e interactivas, licenciamiento de software y pólizas de soporte y mantenimiento.";
const PERFIL_PREF = "Licitaciones públicas e invitaciones de dependencias federales. Cobertura nacional con base en CDMX. Preferimos montos medianos y grandes; evitamos obra civil y suministro de consumibles. Contamos con alianzas de fabricantes (Dell, Lenovo, HP).";
$("#perfilGiro").value = localStorage.getItem("bc_giro") || PERFIL_GIRO;
$("#perfilPref").value = localStorage.getItem("bc_pref") || PERFIL_PREF;
$("#perfilGiro").addEventListener("input", (e) => localStorage.setItem("bc_giro", e.target.value));
$("#perfilPref").addEventListener("input", (e) => localStorage.setItem("bc_pref", e.target.value));

$("#archListado").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const libro = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
    const hoja = libro.Sheets[libro.SheetNames[0]];
    const filas = XLSX.utils.sheet_to_json(hoja, { header: 1, raw: false, defval: "" }).filter((r) => r.some((c) => String(c).trim()));
    // Algunos exportes traen títulos arriba: busca el renglón de encabezados (el primero con 4+ celdas llenas).
    const ini = Math.max(0, filas.findIndex((r) => r.filter((c) => String(c).trim()).length >= 4));
    const enc = filas[ini].map((c) => String(c).trim());
    st.filas = filas.slice(ini + 1, ini + 1501);
    st.colLiga = enc.findIndex((c) => /liga|url|enlace/i.test(c));
    // A la IA solo le mandamos las columnas útiles (sin ligas ni claves internas) para ahorrar tokens.
    const omitir = enc.map((c) => /liga|url|enlace|expediente|uuid/i.test(c));
    const limpia = (r) => r.filter((_, i) => !omitir[i]).map((c) => String(c).replace(/\s+/g, " ").trim()).join(" | ");
    st.listadoTexto = [limpia(enc), ...st.filas.map(limpia)].join("\n");
    st.listadoN = normalizar(st.listadoTexto).toLowerCase();
    const usar = [enc, ...st.filas];
    $("#nomListado").textContent = `${f.name} · ${usar.length - 1} procedimientos`;
    $("#zonaListado").classList.add("lista");
    $("#btnRadar").disabled = false;
    aviso(`Listado leído: ${usar.length - 1} procedimientos${filas.length - ini > 1501 ? " (se usan los primeros 1,500)" : ""}.`);
  } catch (err) { aviso("No pude leer el listado: " + err.message, true); }
});

$("#btnRadar").addEventListener("click", async () => {
  $("#btnRadar").disabled = true;
  try {
    const r = await preguntarIA(PROMPT_RADAR,
      `=== PERFIL ===\nGiro y capacidades: ${$("#perfilGiro").value}\nPreferencias y límites: ${$("#perfilPref").value}\nFecha de hoy: ${new Date().toISOString().slice(0, 10)}\n\n=== LISTADO COMPRASMX ===\n${st.listadoTexto}`,
      "Buscando oportunidades");
    mostrarRadar(r);
    aviso("");
  } catch (err) { aviso("No se pudo: " + err.message, true); }
  $("#btnRadar").disabled = false;
});

function mostrarRadar(r) {
  st.radar = r;
  $("#radarResumen").textContent = r.resumen || "";
  const clase = { "Va": "va", "Revisar": "revisar", "No va": "nova" };
  $("#listaOpor").innerHTML = (r.oportunidades || []).map((o, i) => {
    const enListado = st.listadoN && st.listadoN.includes(normalizar(o.numero).toLowerCase());
    const fila = (st.filas || []).find((r) => r.some((c) => normalizar(String(c)) === normalizar(o.numero)));
    const liga = o.liga || (fila && st.colLiga >= 0 ? fila[st.colLiga] : "");
    return `<div class="op">
      <div class="af"><b style="color:${o.afinidad >= 70 ? "var(--ok)" : o.afinidad >= 45 ? "var(--med)" : "var(--suave)"}">${o.afinidad}</b><span>afinidad</span></div>
      <div><div class="num">${esc(o.numero)} ${enListado ? '<span class="ver ok">✔ en el listado</span>' : '<span class="ver mal">✖ no está en el listado</span>'}</div>
        <h4>${esc(o.titulo)}</h4>
        <p class="nota" style="margin:0">${esc([o.dependencia, o.tipo, o.fecha_clave].filter(Boolean).join(" · "))}</p>
        <p>${esc(o.por_que)}</p>${o.riesgos ? `<p class="rie">⚠ ${esc(o.riesgos)}</p>` : ""}</div>
      <div class="lado"><span class="dec ${clase[o.decision] || "nova"}">${esc(o.decision)}</span>
        ${liga ? `<a class="secundario boton" href="${esc(liga)}" target="_blank" rel="noopener">Ver en ComprasMX ↗</a>` : ""}
        ${o.decision !== "No va" ? `<button class="primario" data-elegir="${i}">Analizar esta →</button>` : ""}</div></div>`;
  }).join("");
  $("#resRadar").hidden = false;
  marcarHecho("radar");
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-elegir]"); if (!b) return;
  st.elegida = st.radar.oportunidades[b.dataset.elegir];
  $("#elegida").textContent = "· " + st.elegida.numero;
  aviso(`Elegiste ${st.elegida.numero}. Descarga sus bases desde ComprasMX y súbelas aquí.`);
  irA("analisis");
});

/* ================= 2. ANÁLISIS ================= */
$("#archBases").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    aviso(`Leyendo ${f.name}…`);
    st.textoBases = await leerArchivo(f);
    st.nombreBases = f.name;
    $("#nomBases").textContent = `${f.name} · ${miles(st.textoBases.length)} caracteres`;
    $("#zonaBases").classList.add("lista");
    $("#btnAnalizar").disabled = false;
    aviso(`Listo: ${miles(st.textoBases.length)} caracteres leídos.`);
  } catch (err) { aviso(err.message, true); }
});
$("#archActas").addEventListener("change", async (e) => {
  st.textoActas = ""; const nombres = [];
  try {
    for (const f of e.target.files) { st.textoActas += `\n=== ACTA: ${f.name} ===\n` + (await leerArchivo(f)); nombres.push(f.name); }
    $("#nomActas").textContent = nombres.join(", ");
    $("#zonaActas").classList.toggle("lista", nombres.length > 0);
  } catch (err) { aviso(err.message, true); st.textoActas = ""; }
});

$("#btnAnalizar").addEventListener("click", async () => {
  $("#btnAnalizar").disabled = true;
  try {
    const json = await preguntarIA(PROMPT_SISTEMA,
      "=== CONVOCATORIA ===\n" + st.textoBases + (st.textoActas ? "\n\n" + st.textoActas : ""),
      "Analizando la convocatoria (1 a 3 minutos)");
    json._meta.documento = st.nombreBases;
    mostrarAnalisis(json, st.textoBases + "\n" + st.textoActas);
    aviso("");
  } catch (err) { aviso("No se pudo analizar: " + err.message, true); }
  $("#btnAnalizar").disabled = false;
});

function mostrarAnalisis(json, fuente) {
  st.datos = json;
  prepararFuente(fuente);
  st.clave = "bc_" + (json.ficha?.numero || "doc");
  st.estados = JSON.parse(localStorage.getItem(st.clave + "_estados") || "{}");
  for (const g of ["calendario", "requisitos", "garantias", "penas", "alertas"]) (json[g] || []).forEach((x) => (x._v = verificar(x.cita)));
  pintarFicha(); pintarKPIs(); pintarMatriz(); pintarCalendario(); pintarGarantias(); pintarAlertas();
  const cats = [...new Set(json.requisitos.map((r) => r.categoria))];
  $("#fCategoria").innerHTML = '<option value="">Todas las categorías</option>' + cats.map((c) => `<option>${esc(c)}</option>`).join("");
  const m = json._meta || {};
  $("#meta").textContent = `Documento: ${m.documento || "—"} · Modelo: ${m.modelo || "—"} · Tiempo: ${m.segundos ?? "—"} s` +
    (m.uso ? ` · Tokens: ${miles(m.uso.prompt_tokens)} de entrada, ${miles(m.uso.completion_tokens)} de salida` : "") +
    ". La verificación de citas se hace en tu navegador, sin IA.";
  $("#resultado").hidden = false;
  $("#btnPresentacion").disabled = false;
  $("#notaPres").textContent = `Convocatoria cargada: ${json.ficha?.numero || ""}.`;
  marcarHecho("analisis");
}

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
    <div class="kpi"><b style="color:var(--ok)">${ok}/${todas.length}</b><span>citas verificadas literal${par ? ` · ${par} parciales` : ""}${mal ? ` · <span style="color:var(--mal);font-weight:700">${mal} no localizadas</span>` : ""}</span></div>
    <div class="kpi"><b>${pct}%</b><span>avance de mi propuesta</span><div class="barra-av"><i style="width:${pct}%"></i></div></div>`;
}

function etiquetaVer(v, grupo, i) {
  if (!v) return "";
  const txt = { ok: "✔ Verificada", parcial: "≈ Parcial", mal: "✖ No localizada" }[v.nivel];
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
      <td><select data-id="${r.id}">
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
    pintarMatriz(); pintarKPIs();
  }
  if (e.target.matches("[data-check]")) {
    st.checks[e.target.dataset.check] = e.target.checked;
    localStorage.setItem(st.clave + "_checks", JSON.stringify(st.checks));
    pintarKPIsPres();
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
function pintarAlertas() {
  $("#lAlertas").innerHTML = (st.datos.alertas || []).map((a, i) => `<div class="item ${a.nivel}">
    <h4>${a.nivel === "alta" ? "🔴" : "🟠"} ${esc(a.tema)}</h4><p>${esc(a.por_que)}</p>
    <p class="preg"><b>Pregunta sugerida para la junta:</b> ${esc(a.pregunta_sugerida)}</p>${etiquetaVer(a._v, "alertas", i)}</div>`).join("");
}

/* ================= 3. PRESENTACIÓN ================= */
const CAMPOS_LIC = [
  ["razon", "Razón social"], ["rfc", "RFC"], ["domicilio", "Domicilio fiscal"],
  ["rep", "Representante legal"], ["cargo", "Cargo del representante"], ["poder", "Escritura del poder (número, fecha, notario)"],
  ["acta", "Acta constitutiva (número, fecha, notario)"], ["correo", "Correo para notificaciones"], ["tel", "Teléfono"],
  ["estrato", "Estratificación (micro, pequeña, mediana)"], ["ciudad", "Ciudad para firmar"], ["objeto", "Objeto social (resumen)"],
];
const lic = JSON.parse(localStorage.getItem("bc_licitante") || "{}");
$("#formLicitante").innerHTML = CAMPOS_LIC.map(([k, t]) => `<label class="campo">${t}<input data-lic="${k}" value="${esc(lic[k] || "")}"></label>`).join("");
$("#formLicitante").addEventListener("input", (e) => {
  lic[e.target.dataset.lic] = e.target.value; localStorage.setItem("bc_licitante", JSON.stringify(lic));
});

$("#btnPresentacion").addEventListener("click", async () => {
  $("#btnPresentacion").disabled = true;
  try {
    const reqs = st.datos.requisitos.map(({ id, categoria, documento, que_pide, numeral, desecha }) => ({ id, categoria, documento, que_pide, numeral, desecha }));
    const datosLic = CAMPOS_LIC.map(([k, t]) => `${t}: ${lic[k] || "[sin dato]"}`).join("\n");
    const r = await preguntarIA(PROMPT_PRESENTACION,
      `=== DATOS DEL LICITANTE ===\n${datosLic}\nFecha de hoy: ${new Date().toISOString().slice(0, 10)}\n\n=== CALENDARIO ===\n${JSON.stringify(st.datos.calendario)}\n\n=== MATRIZ DE REQUISITOS ===\n${JSON.stringify(reqs)}\n\n=== CONVOCATORIA ===\n${st.textoBases || window.DEMO_FUENTE || ""}`,
      "Preparando escritos, plan y checklist (1 a 3 minutos)");
    mostrarPresentacion(r);
    aviso("");
  } catch (err) { aviso("No se pudo: " + err.message, true); }
  $("#btnPresentacion").disabled = false;
});

function mostrarPresentacion(p) {
  st.pres = p;
  st.checks = JSON.parse(localStorage.getItem(st.clave + "_checks") || "{}");
  (p.escritos || []).forEach((x) => (x._v = verificar(x.cita)));
  (p.checklist_entrega || []).forEach((x) => (x._v = x.cita ? verificar(x.cita) : null));
  const hoy = new Date().toISOString().slice(0, 10);
  $("#lPlan").innerHTML = (p.plan || []).map((t) => `<div class="hito ${t.fecha && t.fecha < hoy ? "pasado" : ""}">
    <div class="f">${t.fecha ? fechaLarga(t.fecha) : "Sin fecha"}</div><div>${esc(t.tarea)}</div><div class="d">${esc(t.detalle || "")}</div></div>`).join("");
  $("#lEscritos").innerHTML = (p.escritos || []).map((x, i) => `<details class="escrito">
    <summary>${esc(x.id)} · ${esc(x.titulo)}<span class="espacio"></span>${etiquetaVer(x._v, "escritos", i)}</summary>
    <div class="cuerpo"><pre>${marcar(esc(x.texto))}</pre><button class="secundario" data-word="${i}">Descargar en Word</button></div></details>`).join("");
  $("#lEntrega").innerHTML = (p.checklist_entrega || []).map((c, i) => `<div class="item entrega"><label>
    <input type="checkbox" data-check="c${i}" ${st.checks["c" + i] ? "checked" : ""}> <span>${esc(c.punto)}</span></label>
    ${c._v ? etiquetaVer(c._v, "checklist_entrega", i) : ""}</div>`).join("");
  pintarKPIsPres();
  $("#resPres").hidden = false;
  marcarHecho("presentacion");
}
function pintarKPIsPres() {
  const p = st.pres; if (!p) return;
  const marc = (p.escritos || []).reduce((n, x) => n + (x.texto.match(/\[[^\]]+\]/g) || []).length, 0);
  const ok = (p.escritos || []).filter((x) => x._v.nivel === "ok").length;
  const ch = (p.checklist_entrega || []).length, hechos = Object.values(st.checks).filter(Boolean).length;
  const apertura = (st.datos.calendario || []).find((e) => /apertura|presentaci/i.test(e.evento) && e.fecha);
  const dias = apertura ? Math.ceil((new Date(apertura.fecha) - new Date(new Date().toISOString().slice(0, 10))) / 864e5) : null;
  $("#kpisPres").innerHTML = `
    <div class="kpi"><b>${(p.escritos || []).length}</b><span>escritos redactados · ${ok} con fundamento verificado</span></div>
    <div class="kpi"><b style="color:var(--med)">${marc}</b><span>datos por completar [entre corchetes]</span></div>
    <div class="kpi"><b>${hechos}/${ch}</b><span>checklist de entrega</span><div class="barra-av"><i style="width:${ch ? (hechos / ch) * 100 : 0}%"></i></div></div>
    <div class="kpi"><b style="color:${dias !== null && dias < 5 ? "var(--mal)" : "var(--tinta)"}">${dias === null ? "—" : dias < 0 ? "Pasó" : dias}</b><span>${dias !== null && dias >= 0 ? "días para la presentación y apertura" : "presentación y apertura"}</span></div>`;
}
function marcar(t) { return t.replace(/\[[^\]]+\]/g, (m) => `<span class="marc">${m}</span>`); }

function docWord(escritos) {
  const cuerpo = escritos.map((x) => `<h3 style="font-family:Arial">${esc(x.titulo)}</h3>` +
    esc(x.texto).split("\n").map((l) => `<p style="font-family:Arial;font-size:11pt;text-align:justify">${l || "&nbsp;"}</p>`).join("")).join('<br style="page-break-before:always">');
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"></head><body>${cuerpo}</body></html>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-word]"); if (!b) return;
  const x = st.pres.escritos[b.dataset.word];
  descargar(docWord([x]), `${x.id}_${x.titulo.replace(/[^\p{L}\p{N}]+/gu, "_").slice(0, 50)}.doc`, "application/msword");
});
$("#btnWordTodos").addEventListener("click", () => descargar(docWord(st.pres.escritos), `Escritos_${(st.datos.ficha?.numero || "licitacion").replace(/\W+/g, "_")}.doc`, "application/msword"));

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
  const fuente = b.dataset.g === "escritos" || b.dataset.g === "checklist_entrega" ? st.pres : st.datos;
  const x = fuente[b.dataset.g][b.dataset.i], v = x._v;
  $("#mTitulo").textContent = x.documento || x.evento || x.tipo || x.concepto || x.tema || x.titulo || x.punto;
  $("#mEstado").innerHTML = {
    ok: '<span class="ver ok">✔ La cita aparece literalmente en el documento.</span>',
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
    { ok: "Verificada", parcial: "Parcial", mal: "No localizada" }[r._v.nivel], r.cita]));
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
$("#btnDemo").addEventListener("click", async () => {
  try {
    aviso("Cargando la demo…");
    for (const s of ["demo/fuente.js", "demo/demo.js", "demo/presentacion.js", "demo/radar.js"]) await cargarScript(s).catch(() => {});
    if (window.DEMO_RADAR) { st.listadoN = normalizar(window.DEMO_LISTADO || "").toLowerCase(); mostrarRadar(window.DEMO_RADAR); }
    if (window.DEMO) { st.nombreBases = window.DEMO._meta?.documento; mostrarAnalisis(window.DEMO, window.DEMO_FUENTE); }
    if (window.DEMO_PRES) mostrarPresentacion(window.DEMO_PRES);
    aviso(""); irA(window.DEMO_RADAR ? "radar" : "analisis");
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
function esc(s) { return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function miles(n) { return Number(n || 0).toLocaleString("es-MX"); }
function fechaLarga(f) {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

// Liga directa a la demo: index.html#demo
if (location.hash === "#demo") $("#btnDemo").click();
