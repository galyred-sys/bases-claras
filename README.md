# § Bases Claras

**De ComprasMX a la propuesta lista para presentar. Cada dato, verificado contra el documento.**

Proyecto para el *Legal AI Hackathon by Lawgic* (11 de diciembre de 2026), construido desde cero ese día.

## El problema

En ComprasMX hay más de mil procedimientos vigentes al mismo tiempo. Encontrar los que le
convienen a tu empresa es leer listados enormes a mano. Después, cada convocatoria tiene más de
200 páginas: un documento que falte o un requisito mal leído **desecha la propuesta**, aunque sea la
mejor técnica y la más barata. Las actas de la junta de aclaraciones cambian los requisitos a pocos
días de la apertura.

Pedírselo "tal cual" a una IA es riesgoso: **puede inventar requisitos, fechas o citas**, y en una
licitación eso cuesta el contrato.

## La solución: tres etapas

### 1 · Radar ComprasMX
- `npm run radar` abre el sitio público de ComprasMX en un navegador real (Playwright), recorre todas
  las páginas del listado de procedimientos vigentes y lo guarda en Excel (CSV) y JSON, con la liga de
  cada expediente.
- En la app subes ese listado y describes el giro de tu empresa. La IA califica cada oportunidad
  (afinidad 0–100, **Va / Revisar / No va**, por qué y riesgos). La app comprueba, sin IA, que cada
  número de procedimiento que menciona la IA exista en el listado real.
- `npm run bases -- "<liga del expediente>"` abre el expediente y descarga las bases. **El CAPTCHA de
  ComprasMX lo resuelve una persona**: el robot nunca lo evade.

### 2 · Análisis de la convocatoria
Subes la convocatoria (PDF con texto, Word o TXT) y las actas. La IA devuelve:
- ficha del procedimiento; **matriz de requisitos** con las **causales de desechamiento**;
- calendario (junta, apertura, fallo, firma); garantías y penas convencionales;
- alertas de riesgo con la **pregunta sugerida para la junta de aclaraciones**.

**Cada dato trae una cita textual.** La app la busca en el documento original, **sin IA**:
✔ verificada (literal) · ≈ parcial · ✖ no localizada (posible alucinación). Un clic muestra el pasaje
resaltado. Exporta la matriz a Excel y el calendario a tu agenda (.ics).

### 3 · Presentación de la propuesta
Con los datos del licitante, la IA redacta los escritos que pide la convocatoria (manifiestos bajo
protesta, acreditación de personalidad, estratificación, etc.), un plan de trabajo con fechas hasta la
apertura y la lista de verificación de entrega. Lo que falta queda marcado como `[CORCHETES]`; nada se
inventa. Cada escrito se descarga en Word.

## Arquitectura

```
bases-claras/
├── index.html            ← frontend (lo que ves)
├── src/
│   ├── app.js            ← lógica de las tres etapas y verificación de citas
│   ├── prompt.js         ← instrucciones a la IA
│   └── estilos.css
├── api/ia.js             ← backend (función de Vercel): llama a OpenRouter con cascada de modelos
├── servidor-local.js     ← servidor de localhost que imita a Vercel
├── radar/                ← robots de ComprasMX (Playwright)
├── herramientas/         ← scripts para precalcular la demo
├── demo/                 ← datos de demostración (convocatoria pública FOVISSSTE N-176 y radar real)
├── .env.example          ← plantilla; la llave real va en .env.local, que NUNCA se sube
└── vercel.json
```

- **Frontend:** HTML, CSS y JavaScript sin framework. PDF con [pdf.js](https://mozilla.github.io/pdf.js/),
  Word con [mammoth](https://github.com/mwilliamson/mammoth.js), Excel con [SheetJS](https://sheetjs.com).
- **Backend:** `api/ia.js` corre en Vercel. La llave de OpenRouter vive en la **variable de entorno**
  `OPENROUTER_API_KEY`, nunca en el código.
- **Modelos por API (OpenRouter), en cascada:** Claude Sonnet 5.5 → Gemini 3.8 Flash → Muse (gratuito)
  → Nemotron (gratuito). Si uno falla o se acaba el crédito, responde el siguiente.
- **Datos:** el avance de la matriz y los datos del licitante se guardan en el navegador (localStorage);
  no se envían a ningún servidor propio.

## Cómo usarla

- **En línea:** abre la URL de Vercel y pulsa **Ver demo**, o sube tus archivos.
- **En tu computadora:**
  ```bash
  npm install
  cp .env.example .env.local      # y pon tu llave de OpenRouter
  npm start                       # http://localhost:5173
  npm run radar                   # listado vigente de ComprasMX
  npm run bases -- "<liga>"       # descarga de bases (tú resuelves el CAPTCHA)
  ```
- **Con tu propia llave:** en ⚙ *Modelo de IA* puedes pegar tu llave; se guarda solo en tu navegador.

## Uso de IA

- **En el producto:** la IA califica oportunidades, extrae la matriz de la convocatoria y redacta los escritos.
- **Contra la alucinación:** la verificación de citas y de números de procedimiento **no usa IA**; compara
  contra el documento y el listado originales.
- **En la construcción:** programada en el día con Claude Code, a partir de la experiencia real de la autora
  preparando propuestas para licitaciones públicas.

## Límites y ética

- Solo se consulta información pública de ComprasMX, al ritmo de una persona. El CAPTCHA no se evade.
- Herramienta de apoyo: no sustituye la lectura íntegra de la convocatoria, sus anexos y actas, ni la
  revisión de un profesional.

## Autora

Jenifer Gutiérrez Rojas · Abogada · Empresarial y Gobierno

Licencia MIT.
