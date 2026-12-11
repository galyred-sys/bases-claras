"""Precalcula para la demo el paso 2 (resumen y viabilidad + preguntas de la junta) y el
paso 4 (propuesta técnica y económica), con los mismos prompts de la app.

Uso:
    OPENROUTER_API_KEY=... python3 herramientas/precalcular_propuesta.py [viabilidad|propuesta]

Lee demo/demo.js y demo/fuente.js; genera demo/viabilidad.js y demo/propuesta.js.
El perfil es el de ejemplo de la app (src/app.js → PERFIL_EJEMPLO).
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


def prompt(nombre):
    return re.search(nombre + r" = `(.*?)`;", js, re.S).group(1).replace("\\\\n", "\\n")


def cargar(nombre, var):
    t = (RAIZ / "demo" / nombre).read_text(encoding="utf-8")
    return json.loads(t[len(f"window.{var} = "):].rstrip().rstrip(";"))


PERFIL = """Tipo de empresa: Persona moral · pequeña empresa (MIPYME)
Giro: Integradora de tecnologías de la información
Capacidad: Venta, instalación y soporte de equipo de cómputo, servidores, redes, ciberseguridad, UPS y pantallas. Cobertura nacional con base en CDMX.
Experiencia: [sin dato]
Materias de interés: cómputo, servidores, red lan, wlan, switches, ciberseguridad, centro de datos, ups, pantallas, licenciamiento, licencias, software, tecnologías de la información, telecomunicaciones, videovigilancia, soporte técnico
ALIADOS:
- Fabricantes (Dell, Lenovo, HP): Cartas de fabricante, equipo, garantías y soporte de marca
- Mayorista con línea de crédito: Financiamiento, inventario y logística de entrega
- Socio de servicios: Ingenieros certificados para instalación, mesa de ayuda y atención en sitio"""
CAMPOS = ["Razón social", "RFC", "Domicilio fiscal", "Representante legal", "Cargo del representante",
          "Escritura del poder (número, fecha, notario)", "Acta constitutiva (número, fecha, notario)",
          "Correo para notificaciones", "Teléfono", "Estratificación (micro, pequeña, mediana)"]
LIC = "\n".join(f"{c}: [sin dato]" for c in CAMPOS) + "\nCiudad para firmar: Ciudad de México\nObjeto social (resumen): [sin dato]"


def preguntar(sistema, usuario, modelo="anthropic/claude-sonnet-5.5"):
    cuerpo = {"model": modelo, "max_tokens": 24000, "temperature": 0, "reasoning": {"effort": "low"},
              "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": usuario}]}
    req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=json.dumps(cuerpo).encode(),
                                 headers={"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}",
                                          "Content-Type": "application/json", "X-Title": "Bases Claras"})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=900) as r:
        resp = json.load(r)
    texto = resp["choices"][0]["message"].get("content")
    if not texto:
        (RAIZ / "herramientas" / "_ultima_respuesta.json").write_text(json.dumps(resp, ensure_ascii=False, indent=1), encoding="utf-8")
        sys.exit(f"Respuesta vacía: {resp['choices'][0].get('finish_reason')}")
    j = json.loads(texto[texto.index("{"): texto.rindex("}") + 1])
    j["_meta"] = {"modelo": modelo, "segundos": round(time.time() - t0), "uso": resp.get("usage")}
    print("  listo en", j["_meta"]["segundos"], "s · costo", resp.get("usage", {}).get("cost"))
    return j


def guardar(nombre, var, datos):
    (RAIZ / "demo" / nombre).write_text(f"window.{var} = " + json.dumps(datos, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")


que = sys.argv[1] if len(sys.argv) > 1 else "todo"
datos = cargar("demo.js", "DEMO")

if que in ("viabilidad", "todo"):
    print("Viabilidad…")
    limpio = lambda x: {k: v for k, v in x.items() if k not in ("cita", "_v")}
    analisis = {"ficha": limpio(datos["ficha"]), **{g: [limpio(x) for x in datos.get(g, [])]
                for g in ("calendario", "requisitos", "garantias", "penas", "alertas")}}
    v = preguntar(prompt("PROMPT_VIABILIDAD"), f"=== PERFIL ===\n{PERFIL}\n\n=== ANÁLISIS DE LA CONVOCATORIA ===\n{json.dumps(analisis, ensure_ascii=False)}")
    guardar("viabilidad.js", "DEMO_VIAB", v)
    ids = {r["id"] for r in datos["requisitos"]}
    refs = [x.get("requisito_id") for g in (v["resumen"]["requisitos_principales"], v["resumen"]["documentos_que_piden"],
            v["viabilidad"]["a_favor"], v["viabilidad"]["en_contra"], v["viabilidad"]["que_falta"], v["preguntas_junta"]) for x in g if x.get("requisito_id")]
    print("  veredicto:", v["viabilidad"]["veredicto"], v["viabilidad"]["puntaje"], "· preguntas:", len(v["preguntas_junta"]),
          "· referencias válidas:", sum(r in ids for r in refs), "de", len(refs))

if que in ("propuesta", "todo"):
    print("Propuesta técnica y económica…")
    fuente = cargar("fuente.js", "DEMO_FUENTE")
    p = preguntar(prompt("PROMPT_PROPUESTA"), f"=== PERFIL DE LA EMPRESA ===\n{PERFIL}\n\n=== DATOS DEL LICITANTE ===\n{LIC}\n\n=== CONVOCATORIA ===\n{fuente}")
    guardar("propuesta.js", "DEMO_PROP", p)
    print("  secciones:", len(p["propuesta_tecnica"]["secciones"]), "· partidas:", len(p["propuesta_economica"]["partidas"]),
          "· condiciones:", len(p["propuesta_economica"].get("condiciones", [])))
