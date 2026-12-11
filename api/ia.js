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
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || "HTTP " + r.status);
  const texto = j.choices?.[0]?.message?.content;
  if (!texto) throw new Error("respuesta vacía (" + (j.choices?.[0]?.finish_reason || "sin detalle") + ")");
  return { json: extraerJSON(texto), uso: j.usage };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Usa POST" });
  const llave = process.env.OPENROUTER_API_KEY;
  if (!llave) return res.status(500).json({ error: "El servidor no tiene configurada OPENROUTER_API_KEY." });

  const { sistema, usuario, modelo } = req.body || {};
  if (typeof sistema !== "string" || typeof usuario !== "string")
    return res.status(400).json({ error: "Faltan sistema/usuario." });
  if (usuario.length > 900000) return res.status(413).json({ error: "Documento demasiado grande (máx. 900 mil caracteres)." });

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
