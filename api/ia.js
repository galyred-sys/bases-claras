// Backend de Bases Claras (función de Vercel).
// La llave de OpenRouter vive SOLO en la variable de entorno OPENROUTER_API_KEY
// (en Vercel → Settings → Environment Variables, o en .env.local para pruebas locales).
// Nunca se sube al repositorio.
//
// Cascada de modelos: si uno falla (sin crédito, saturado, respuesta vacía o JSON roto),
// se intenta el siguiente. Los últimos son gratuitos, para que la app no se caiga.

export const config = { maxDuration: 300 };

const CASCADA_POR_DEFECTO = [
  "anthropic/claude-sonnet-5.5",          // el mejor para lectura jurídica
  "google/gemini-3.8-flash",              // rápido y barato
  "meta/muse-ember-1.1:free",             // gratuito, 1M de contexto
  "nvidia/nemotron-3-ultra-550b-a55b:free" // gratuito, último respaldo
];

const PERMITIDOS = new Set([
  ...CASCADA_POR_DEFECTO,
  "anthropic/claude-opus-5.5",
]);

function extraerJSON(texto) {
  const a = texto.indexOf("{"), b = texto.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("la respuesta no trae JSON");
  return JSON.parse(texto.slice(a, b + 1));
}

async function llamar(modelo, sistema, usuario, llave) {
  const cuerpo = {
    model: modelo, max_tokens: 24000, temperature: 0,
    messages: [{ role: "system", content: sistema }, { role: "user", content: usuario }],
  };
  if (!modelo.endsWith(":free")) cuerpo.reasoning = { effort: "low" };
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: "Bearer " + llave, "Content-Type": "application/json", "X-Title": "Bases Claras" },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(170000), // casi 3 minutos por modelo; si no responde, sigue el siguiente
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || "HTTP " + r.status);
  const texto = j.choices?.[0]?.message?.content;
  if (!texto) throw new Error("respuesta vacía (" + (j.choices?.[0]?.finish_reason || "sin detalle") + ")");
  const json = extraerJSON(texto);
  if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("la respuesta no es un objeto JSON");
  return { json, uso: j.usage };
}

// Límites del servicio. Son una primera barrera: el tope real de gasto es el límite de crédito
// y la fecha de expiración de la llave en OpenRouter.
const MAX_SISTEMA = 20000;      // las instrucciones de la app miden menos de 10 mil caracteres
const MAX_USUARIO = 900000;
const POR_VENTANA = 12;         // peticiones por IP…
const VENTANA_MS = 10 * 60000;  // …cada 10 minutos (por instancia del servidor)
const visitas = new Map();

function mismoSitio(req) {
  const origen = req.headers.origin || req.headers.referer || "";
  if (!origen) return false;
  try { return new URL(origen).host === req.headers.host; } catch { return false; }
}
function conCupo(ip) {
  const ahora = Date.now(), v = (visitas.get(ip) || []).filter((t) => ahora - t < VENTANA_MS);
  if (v.length >= POR_VENTANA) { visitas.set(ip, v); return false; }
  v.push(ahora); visitas.set(ip, v);
  if (visitas.size > 5000) visitas.clear();
  return true;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  if (!mismoSitio(req)) return res.status(403).json({ error: "Este servicio solo atiende a la propia app." });
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
  if (!conCupo(ip)) return res.status(429).json({ error: "Demasiadas peticiones seguidas. Espera unos minutos." });
  const llave = process.env.OPENROUTER_API_KEY;
  if (!llave) return res.status(500).json({ error: "El servidor no tiene configurada OPENROUTER_API_KEY." });

  const { sistema, usuario, modelo } = req.body || {};
  if (typeof sistema !== "string" || typeof usuario !== "string")
    return res.status(400).json({ error: "Faltan sistema/usuario." });
  if (sistema.length > MAX_SISTEMA) return res.status(413).json({ error: "Instrucciones demasiado largas." });
  if (usuario.length > MAX_USUARIO) return res.status(413).json({ error: "Documento demasiado grande (máx. 900 mil caracteres)." });

  const base = (process.env.MODELOS || "").split(",").map((s) => s.trim()).filter(Boolean);
  let cascada = base.length ? base : CASCADA_POR_DEFECTO;
  if (modelo && PERMITIDOS.has(modelo)) cascada = [modelo, ...cascada.filter((m) => m !== modelo)];

  const intentos = [];
  const t0 = Date.now();
  for (const m of cascada) {
    try {
      const { json, uso } = await llamar(m, sistema, usuario, llave);
      json._meta = { modelo: m, segundos: Math.round((Date.now() - t0) / 1000), uso, intentos };
      return res.status(200).json(json);
    } catch (e) {
      intentos.push({ modelo: m, error: String(e.message || e).slice(0, 200) });
    }
  }
  return res.status(502).json({ error: "Ningún modelo respondió.", intentos });
}
