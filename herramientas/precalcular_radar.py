"""Precalcula la etapa 1 (Radar) de la demo con el mismo prompt y perfil de la app.

Uso:
    OPENROUTER_API_KEY=... python3 herramientas/precalcular_radar.py radar/salida/ComprasMX_vigentes_AAAA-MM-DD.json

Genera demo/radar.js con el resultado, el listado (para verificar números) y la liga de cada oportunidad.
"""
import json
import os
import pathlib
import re
import sys
import time
import urllib.request

RAIZ = pathlib.Path(__file__).resolve().parent.parent
js = (RAIZ / "src" / "prompt.js").read_text(encoding="utf-8")
app = (RAIZ / "src" / "app.js").read_text(encoding="utf-8")
PROMPT = re.search(r"PROMPT_RADAR = `(.*?)`;", js, re.S).group(1)
# Perfil de ejemplo de la app (PERFIL_EJEMPLO en src/app.js).
_ej = re.search(r"const PERFIL_EJEMPLO = \{(.*?)\n\};", app, re.S).group(1)
_campo = lambda k: re.search(k + r': "(.*?)",', _ej).group(1)
GIRO = _campo("giro") + ". " + _campo("capacidad")
PREF = "Materias de interés: " + _campo("materias")

datos = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
filas = datos["filas"]
cols = [c for c in filas[0] if c not in ("Liga", "Expediente")]
listado = "\n".join([" | ".join(cols)] + [" | ".join(str(f[c] or "") for c in cols) for f in filas])
hoy = datos["consultado"][:10]
usuario = (f"=== PERFIL ===\nGiro y capacidades: {GIRO}\nPreferencias y límites: {PREF}\nFecha de hoy: {hoy}\n\n"
           f"=== LISTADO COMPRASMX ===\n{listado}")

modelo = "anthropic/claude-sonnet-5.5"
cuerpo = {"model": modelo, "max_tokens": 16000, "temperature": 0, "reasoning": {"effort": "low"},
          "messages": [{"role": "system", "content": PROMPT}, {"role": "user", "content": usuario}]}
req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=json.dumps(cuerpo).encode(),
                             headers={"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}",
                                      "Content-Type": "application/json", "X-Title": "Bases Claras"})
t0 = time.time()
with urllib.request.urlopen(req, timeout=900) as r:
    resp = json.load(r)
texto = resp["choices"][0]["message"].get("content")
if not texto:
    sys.exit(f"Respuesta vacía: {resp['choices'][0].get('finish_reason')}")
radar = json.loads(texto[texto.index("{"): texto.rindex("}") + 1])
ligas = {f["Número de procedimiento"]: f["Liga"] for f in filas}
for o in radar.get("oportunidades", []):
    o["liga"] = ligas.get(o["numero"], "")
radar["_meta"] = {"modelo": modelo, "segundos": round(time.time() - t0), "uso": resp.get("usage"),
                  "consultado": datos["consultado"], "procedimientos": len(filas)}
(RAIZ / "demo" / "radar.js").write_text(
    "window.DEMO_RADAR = " + json.dumps(radar, ensure_ascii=False, indent=1) + ";\n"
    + "window.DEMO_LISTADO = " + json.dumps(listado, ensure_ascii=False) + ";\n", encoding="utf-8")
print("listo", radar["_meta"]["segundos"], "s", resp.get("usage", {}).get("cost"))
for o in radar["oportunidades"]:
    print(o["afinidad"], o["decision"], o["numero"], "|", o["titulo"][:70], "|", o.get("fecha_clave"), "| liga" if o["liga"] else "| SIN LIGA")
