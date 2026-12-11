// Servidor local (localhost:5173) que imita a Vercel: sirve la página y la función api/ia.js.
// Lee la llave de .env.local (que NUNCA se sube a GitHub).
import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import ia from "./api/ia.js";

const RAIZ = fileURLToPath(new URL(".", import.meta.url));
const PUERTO = Number(process.env.PORT || 5173);

if (existsSync(join(RAIZ, ".env.local"))) {
  for (const linea of readFileSync(join(RAIZ, ".env.local"), "utf8").split("\n")) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/ia") {
    let datos = "";
    for await (const trozo of req) datos += trozo;
    try { req.body = JSON.parse(datos || "{}"); } catch { req.body = {}; }
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); };
    return ia(req, res);
  }
  const ruta = normalize(join(RAIZ, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)));
  if (!ruta.startsWith(RAIZ) || /node_modules|\.env|radar\/salida/.test(ruta)) { res.statusCode = 403; return res.end(); }
  try {
    const cuerpo = await readFile(ruta);
    res.setHeader("Content-Type", TIPOS[extname(ruta)] || "application/octet-stream");
    res.end(cuerpo);
  } catch { res.statusCode = 404; res.end("No encontrado"); }
}).listen(PUERTO, () => {
  console.log(`Bases Claras en http://localhost:${PUERTO}`);
  console.log(process.env.OPENROUTER_API_KEY ? "Llave de OpenRouter: cargada desde .env.local" : "⚠ Sin OPENROUTER_API_KEY: crea .env.local (ver .env.example)");
});
