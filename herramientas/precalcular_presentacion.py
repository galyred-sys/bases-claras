"""Precalcula la etapa 3 (hasta la presentación) de la demo con el mismo prompt de la app.

Uso:
    OPENROUTER_API_KEY=... python3 herramientas/precalcular_presentacion.py [fecha_de_referencia]

Lee demo/demo.js y demo/fuente.js y genera demo/presentacion.js.
La fecha de referencia simula "hoy" (por defecto, el día de publicación de la convocatoria).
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
PROMPT = re.search(r"PROMPT_PRESENTACION = `(.*?)`;", js, re.S).group(1).replace("\\\\n", "\\n")


def cargar(nombre, var):
    t = (RAIZ / "demo" / nombre).read_text(encoding="utf-8")
    return json.loads(t[len(f"window.{var} = "):].rstrip().rstrip(";"))


datos = cargar("demo.js", "DEMO")
fuente = cargar("fuente.js", "DEMO_FUENTE")
hoy = sys.argv[1] if len(sys.argv) > 1 else "2026-09-03"

CAMPOS = ["Razón social", "RFC", "Domicilio fiscal", "Representante legal", "Cargo del representante",
          "Escritura del poder (número, fecha, notario)", "Acta constitutiva (número, fecha, notario)",
          "Correo para notificaciones", "Teléfono", "Estratificación (micro, pequeña, mediana)",
          "Ciudad para firmar", "Objeto social (resumen)"]
lic = "\n".join(f"{c}: [sin dato]" for c in CAMPOS[:-2]) + "\nCiudad para firmar: Ciudad de México\nObjeto social (resumen): [sin dato]"
reqs = [{k: r.get(k) for k in ("id", "categoria", "documento", "que_pide", "numeral", "desecha")} for r in datos["requisitos"]]
usuario = (f"=== DATOS DEL LICITANTE ===\n{lic}\nFecha de hoy: {hoy}\n\n=== CALENDARIO ===\n"
           f"{json.dumps(datos['calendario'], ensure_ascii=False)}\n\n=== MATRIZ DE REQUISITOS ===\n"
           f"{json.dumps(reqs, ensure_ascii=False)}\n\n=== CONVOCATORIA ===\n{fuente}")

modelo = "anthropic/claude-sonnet-5.5"
cuerpo = {"model": modelo, "max_tokens": 24000, "temperature": 0, "reasoning": {"effort": "low"},
          "messages": [{"role": "system", "content": PROMPT}, {"role": "user", "content": usuario}]}
req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=json.dumps(cuerpo).encode(),
                             headers={"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}",
                                      "Content-Type": "application/json", "X-Title": "Bases Claras"})
t0 = time.time()
with urllib.request.urlopen(req, timeout=900) as r:
    resp = json.load(r)
(RAIZ / "herramientas" / "_ultima_respuesta.json").write_text(json.dumps(resp, ensure_ascii=False, indent=1), encoding="utf-8")
texto = resp["choices"][0]["message"].get("content")
if not texto:
    sys.exit(f"Respuesta vacía: {resp['choices'][0].get('finish_reason')}")
pres = json.loads(texto[texto.index("{"): texto.rindex("}") + 1])
pres["_meta"] = {"modelo": modelo, "segundos": round(time.time() - t0), "uso": resp.get("usage"), "hoy_simulado": hoy}
(RAIZ / "demo" / "presentacion.js").write_text("window.DEMO_PRES = " + json.dumps(pres, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
print("listo", pres["_meta"]["segundos"], "s", resp.get("usage", {}).get("cost"))
print({k: len(v) for k, v in pres.items() if isinstance(v, list)})
