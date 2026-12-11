"""Precalcula el análisis de la demo con las mismas instrucciones que usa la app.

Uso:
    OPENROUTER_API_KEY=... python3 herramientas/precalcular.py bases.txt [modelo]

Genera demo/demo.js (resultado) y demo/fuente.js (texto de las bases),
para que la demo funcione sin llave y sin internet.
"""
import json
import pathlib
import re
import sys
import time
import urllib.request

RAIZ = pathlib.Path(__file__).resolve().parent.parent
prompt_js = (RAIZ / "src" / "prompt.js").read_text(encoding="utf-8")
PROMPT = re.search(r"PROMPT_SISTEMA = `(.*?)`;", prompt_js, re.S).group(1)

fuente = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
modelo = sys.argv[2] if len(sys.argv) > 2 else "anthropic/claude-sonnet-5.5"
llave = __import__("os").environ["OPENROUTER_API_KEY"]

cuerpo = {
    "model": modelo,
    "max_tokens": 24000,
    "reasoning": {"effort": "low"},
    "temperature": 0,
    "messages": [
        {"role": "system", "content": PROMPT},
        {"role": "user", "content": "=== CONVOCATORIA ===\n" + fuente},
    ],
}
req = urllib.request.Request(
    "https://openrouter.ai/api/v1/chat/completions",
    data=json.dumps(cuerpo).encode(),
    headers={
        "Authorization": f"Bearer {llave}",
        "Content-Type": "application/json",
        "X-Title": "Bases Claras",
    },
)
t0 = time.time()
with urllib.request.urlopen(req, timeout=900) as r:
    resp = json.load(r)
(RAIZ / "herramientas" / "_ultima_respuesta.json").write_text(json.dumps(resp, ensure_ascii=False, indent=1), encoding="utf-8")
eleccion = resp["choices"][0]
texto = eleccion["message"].get("content")
if not texto:
    sys.exit(f"Respuesta vacía. finish_reason={eleccion.get('finish_reason')} error={resp.get('error') or eleccion.get('error')}")
m = re.search(r"\{.*\}", texto, re.S)
datos = json.loads(m.group(0))
datos["_meta"] = {
    "modelo": modelo,
    "segundos": round(time.time() - t0),
    "uso": resp.get("usage"),
    "documento": "Convocatoria LA-51-GYN-051GYN905-N-176-2026 (FOVISSSTE), documento público",
}
(RAIZ / "demo").mkdir(exist_ok=True)
(RAIZ / "demo" / "demo.js").write_text(
    "window.DEMO = " + json.dumps(datos, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8"
)
(RAIZ / "demo" / "fuente.js").write_text(
    "window.DEMO_FUENTE = " + json.dumps(fuente, ensure_ascii=False) + ";\n", encoding="utf-8"
)
print("listo", modelo, datos["_meta"]["segundos"], "s", resp.get("usage"))
print({k: len(v) for k, v in datos.items() if isinstance(v, list)})
