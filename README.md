# § Bases Claras

**De ComprasMX a la propuesta lista para presentar. Cada dato, con su cita localizada en el documento.**

Proyecto para el *Legal AI Hackathon by Lawgic* (11 de diciembre de 2026), construido desde cero ese día.

## El problema

En ComprasMX hay más de mil procedimientos vigentes al mismo tiempo. Encontrar los que le convienen a
tu empresa es leer listados enormes a mano. Después, cada convocatoria tiene más de 200 páginas: un
documento que falte o un requisito mal leído **desecha la propuesta**, aunque sea la mejor técnica y la
más barata.

Pedírselo "tal cual" a una IA es riesgoso: **puede inventar requisitos, fechas o citas**, y en una
licitación eso cuesta el contrato.

## Qué hace

**Objetivo:** detectar licitaciones en ComprasMX, decidir cuáles son viables para mi empresa y preparar
todo lo necesario para participar, hasta presentar la propuesta.

### Configuración · Mi empresa
1. **Materias** de mi interés.
2. **Perfil** de mi empresa: tipo, giro, capacidad y experiencia.
3. **Aliados** y lo que cada uno puede aportar.

### Flujo de trabajo

| Paso | Qué hace la app | Mi visto bueno |
|---|---|---|
| **1 · Licitaciones del día** | Cada día un robot entra al sitio público de ComprasMX, baja el listado vigente y marca las **nuevas**. La app muestra las de mis materias; la IA puede calificarlas contra mi perfil. | ✅ Elijo cuáles me interesan |
| **2 · Resumen y viabilidad** | De cada convocatoria: qué se licita, quién convoca, fechas clave, requisitos y documentos. Luego dictamina si es **viable para mí con mis aliados**, por qué sí, por qué no y qué me falta. | Decido si participo |
| **3 · Junta de aclaraciones** | Redacta las preguntas, editables, y genera el escrito en Word. | ✅ Apruebo las preguntas |
| **4 · Propuesta técnica y económica** | Borrador técnico que sigue el anexo de la convocatoria, formato económico con las partidas que se piden (los precios los capturo yo) y los escritos legales. | Reviso y capturo precios |
| **5 · Presentación en ComprasMX** | Expediente de la proposición, verificación final y paquete de documentos. | ✅ Autorizo la propuesta final |

### Regla de la app: nada sale sin mi visto bueno
La app no sube ni presenta nada por su cuenta. Hay tres vistos buenos (selección, preguntas y propuesta final).
- Sin el visto bueno de las preguntas no se descarga el escrito de la junta ni se puede aprobar la propuesta final.
- **Cada visto bueno queda ligado a lo que se aprobó.** Si después cambian las preguntas, un precio, una cantidad,
  el IVA, el perfil, los aliados o los datos del licitante, la aprobación deja de valer y hay que darla otra vez.
- **Borrador o aprobado.** Mientras falten precios, cantidades o datos entre corchetes, el paquete se descarga
  marcado como `BORRADOR — NO PRESENTAR` y el botón de ComprasMX queda deshabilitado y sin enlace. Las descargas sueltas de la propuesta (Word y CSV) también salen como `BORRADOR_`. La matriz de cumplimiento (hoja de trabajo interna) y el escrito de preguntas (solo descargable con su visto bueno) no llevan sello. Solo con todo completo y aprobado
  el paquete se llama "aprobado" y se habilita el enlace al portal.
- **Un expediente por licitación.** Cambiar de licitación, de bases o de actas borra el análisis, las preguntas,
  la propuesta, los precios y las aprobaciones anteriores; la app avisa si el folio del documento no coincide
  con la licitación elegida.
- **El envío y la firma con la e.firma los hace la persona dentro del portal:** la app no guarda la e.firma ni credenciales.

## Cómo evita que la IA invente

- **Citas literales.** Cada requisito, fecha, garantía, partida y escrito trae una cita textual. La app la
  busca en el documento original **sin IA**: ✔ cita localizada · ≈ parcial · ✖ no localizada. Un clic muestra
  el pasaje resaltado. **Alcance:** esto prueba que el texto existe en el documento, no que la conclusión de
  la IA sea correcta; por eso la cita queda a un clic para leerla. El resultado de esa comprobación también
  se le pasa a la IA al dictaminar la viabilidad, para que no se apoye en datos sin respaldo.
- **Actas de la junta.** Las actas se analizan junto con las bases y también se usan al redactar la propuesta;
  prevalecen sobre las bases en lo que las modifiquen.
- **Respuestas validadas.** Además de pedir JSON, la app exige la estructura y los tipos de cada respuesta;
  si viene incompleta se rechaza con un mensaje claro. El texto de la IA y de los documentos se escapa antes de mostrarse. Es una validación de estructura, no una garantía de que el contenido sea correcto.
- **Propuesta económica sin supuestos.** Si la convocatoria no trae la cantidad de una partida, queda pendiente
  hasta que la persona la confirme: no entra al total y el total se marca como parcial. La tasa de IVA es editable (0 a 100) y los precios se aceptan mayores que cero, con centavos.
  Importes redondeados a centavos por partida.
- **Referencias comprobadas.** La viabilidad y las preguntas señalan el requisito en que se apoyan
  (R07, R21…); la app comprueba que exista en la matriz. Los aliados que mencione la IA deben estar en mi lista.
- **Números reales.** Al calificar el listado, solo se aceptan procedimientos que existen en el listado de ComprasMX.
- **Instrucción de no inventar.** A la IA se le indica no poner precios, marcas, contratos ni experiencia (es una instrucción, no una garantía: por eso todo se revisa): lo que falta queda
  como `[MARCADOR]` y la app cuenta cuántos hay por completar.

## Arquitectura

```
bases-claras/
├── index.html                 ← frontend (lo que ves)
├── src/
│   ├── app.js                 ← lógica de los 5 pasos, vistos buenos y verificación de citas
│   ├── prompt.js              ← instrucciones a la IA
│   └── estilos.css
├── api/ia.js                  ← backend (función de Vercel): OpenRouter con cascada de modelos
├── servidor-local.js          ← servidor de localhost que imita a Vercel
├── radar/                     ← robots de ComprasMX (Playwright)
│   ├── buscar-comprasmx.js    ←   monitoreo diario: listado vigente y licitaciones nuevas
│   └── descargar-bases.js     ←   baja las bases de un expediente (el CAPTCHA lo resuelve una persona)
├── datos/licitaciones-hoy.json ← resultado del monitoreo del día
├── .github/workflows/         ← monitoreo diario programado (GitHub Actions)
├── herramientas/              ← scripts para precalcular la demo
├── demo/                      ← caso de demostración (convocatoria pública FOVISSSTE N-176)
├── .env.example               ← plantilla; la llave real va en .env.local, que NUNCA se sube
└── vercel.json
```

- **Frontend:** HTML, CSS y JavaScript sin framework. PDF con [pdf.js](https://mozilla.github.io/pdf.js/),
  Word con [mammoth](https://github.com/mwilliamson/mammoth.js), Excel con [SheetJS](https://sheetjs.com).
- **Backend:** `api/ia.js` corre en Vercel. La llave de OpenRouter vive en la **variable de entorno**
  `OPENROUTER_API_KEY`, nunca en el código.
- **Modelos por API (OpenRouter), en cascada:** Claude Sonnet 5.5 → Gemini 3.8 Flash → Muse (gratuito)
  → Nemotron (gratuito). Si uno falla o se acaba el crédito, responde el siguiente.
- **Datos y privacidad:** perfil, aliados, selección, avance, precios y vistos buenos se guardan en el navegador
  (localStorage). **Al usar la IA, el texto de la convocatoria, el perfil y los datos del licitante viajan al
  backend de la app, a OpenRouter y al proveedor del modelo elegido.** No subas información que no puedas compartir con ellos.
- **Límites del backend:** solo atiende a la propia app (mismo origen), 12 peticiones por IP cada 10 minutos por
  instancia, tamaño máximo de instrucciones y de documento, y tiempo máximo por modelo. Son una primera barrera,
  no autenticación: el tope real de gasto es el límite de crédito y la expiración de la llave en OpenRouter.

## Cómo usarla

- **En línea:** abre la URL de Vercel y pulsa **Ver demo**, o configura tu empresa y sube tus bases.
- **En tu computadora:**
  ```bash
  npm install
  cp .env.example .env.local      # y pon tu llave de OpenRouter
  npm start                       # http://localhost:5173
  npm run radar                   # monitoreo de ComprasMX (listado vigente y nuevas)
  npm run bases -- "<liga>"       # descarga de bases (tú resuelves el CAPTCHA)
  ```
- **Monitoreo diario:** ver [radar/programar-diario.md](radar/programar-diario.md).

## Uso de IA

- **En el producto:** califica oportunidades, extrae la matriz de la convocatoria, dictamina la viabilidad,
  redacta preguntas, propuesta técnica y escritos.
- **En la construcción:** programada en el día con Claude Code, a partir de la experiencia real de la autora
  preparando propuestas para licitaciones públicas.

## Lo que NO está comprobado

- **El monitoreo programado en GitHub Actions no ha corrido todavía**; el robot sí se ejecutó hoy desde una computadora.
  "Nueva" significa "no estaba en la corrida anterior del robot": el listado de ComprasMX no trae fecha de publicación.
- **La demo usa resultados precalculados** con IA (convocatoria pública FOVISSSTE N-176 y un perfil de empresa de
  ejemplo, con aliados de ejemplo). Lo que el perfil declara no está acreditado.
- **Los documentos se descargan como HTML con extensión `.doc`**, que Word abre y permite guardar como .docx o PDF.
  El paquete no incluye anexos, fichas técnicas ni documentos de terceros: esos los reúne la empresa.
- El filtro por materias es por palabras del título, con exclusiones básicas ("servidores públicos" no cuenta como
  servidores); puede dejar fuera o colar procedimientos.

## Límites y ética

- Solo se consulta información pública de ComprasMX, al ritmo de una persona. **El CAPTCHA no se evade:**
  si el portal lo pide, lo resuelve la persona.
- La app **no presenta la proposición por ti**: prepara el paquete y te lleva al portal. La presentación
  requiere tu e.firma y es un acto tuyo.
- Herramienta de apoyo: no sustituye la lectura íntegra de la convocatoria, sus anexos y actas, ni la
  revisión de un profesional.

## Autora

Jenifer Gutiérrez Rojas · Abogada · Empresarial y Gobierno

Licencia MIT.
