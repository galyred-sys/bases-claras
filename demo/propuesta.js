window.DEMO_PROP = {
 "propuesta_tecnica": {
  "titulo": "Propuesta técnica – Licitación Pública Nacional Electrónica LA-51-GYN-051GYN905-N-176-2026: Servicio de Implementación del Nuevo Centro de Datos Institucional y DRP del FOVISSSTE como Medida de Contingencia Operativa",
  "secciones": [
   {
    "titulo": "1. Objeto, alcance y plazos de ejecución (Objetivos 1, 2 y 3)",
    "texto": "[RAZÓN SOCIAL DEL LICITANTE] ofertamos la totalidad del servicio, sin proposiciones parciales, bajo un modelo llave en mano.\n\nObjetivo 1 (meses 1 a 3): entrega e instalación de la infraestructura del Centro de Datos Primario (productivo) y del DRP, dentro de los primeros noventa días naturales de la vigencia.\n\nObjetivo 2 (meses 4 a 6): migración, pruebas funcionales, validaciones de rendimiento, aseguramiento de continuidad operativa y puesta a punto de ambos sitios.\n\nObjetivo 3 (mes 7 al término de la vigencia): operación, administración y mantenimiento de ambos sitios durante 30 meses.\n\nLa vigencia que aceptamos es de 36 meses, contados a partir del día siguiente al fallo y hasta el 31 de julio de 2029. Presentaremos el plan integral de trabajo con entregas quincenales y el diagrama de red y topología dentro de los 10 días hábiles posteriores a la notificación de adjudicación. Los componentes, marcas y modelos que se ofertan se detallan en las secciones siguientes y en las fichas del fabricante: [MARCA Y MODELO POR COMPONENTE].",
    "cita": "Entrega e instalación de la infraestructura del Centro de Datos Primario (productivo) y Centro de recuperación en caso de desastres (DRP)."
   },
   {
    "titulo": "2. Alojamiento, instalaciones, certificaciones y normas",
    "texto": "Alojaremos el Centro de Datos Primario y el DRP en instalaciones externas al perímetro de FOVISSSTE, dentro del territorio nacional, en zonas de bajo riesgo conforme al atlas de riesgos y en zonas geográficas distintas entre sí: [UBICACIÓN Y PROVEEDOR DEL SITIO PRIMARIO] y [UBICACIÓN Y PROVEEDOR DEL SITIO DRP].\n\nLas instalaciones contarán con jaulas dedicadas con control biométrico, racks cerrados de alta densidad, energía A+B con UPS N+1 y generador, climatización de precisión redundante, CCTV con evidencias por 90 días naturales, detección y supresión de incendios con agentes limpios, conectividad redundante y SOC/NOC 24x7.\n\nAcreditaremos en esta propuesta, con la documentación que emitan los operadores de los sitios, las normas ISO 9001, ISO/IEC 27001:2022, ISO/IEC 22301, ISO/IEC 20000-1 y TIER III o ICREA IV: [CERTIFICADOS Y VIGENCIAS]. CEEDA Gold se presenta como adicional, si aplica: [CERTIFICADO CEEDA]. Notificaremos por escrito al Administrador del Contrato, en un máximo de cinco días hábiles, cualquier modificación, suspensión o pérdida de vigencia de una certificación.",
    "cita": "deberá presentar en su propuesta técnica la documentación que compruebe que las instalaciones utilizadas para el alojamiento del Centro de Datos Primario (productivo) y del centro de recuperación en caso de desastres (DRP)"
   },
   {
    "titulo": "3. Componentes del Centro de Datos Primario (productivo)",
    "texto": "Ofertamos todos los componentes nuevos y de última generación, conforme a las capacidades mínimas del Anexo Técnico:\n\n- Ambiente virtual: clúster HCI de al menos 9 nodos, 576 cores, 12 TB de RAM y 590 TB NVMe usables. Marca y modelo: [MARCA Y MODELO HCI].\n- Clúster Oracle: 3 nodos de procesamiento (48 cores y 4,608 GB de RAM) y 5 servidores de almacenamiento (218 TB NVMe usables y 300,000 IOPS). Marca y modelo: [MARCA Y MODELO].\n- Ambiente WebLogic: 2 servidores y 1 almacenamiento. Marca y modelo: [MARCA Y MODELO].\n- Herramienta de monitoreo con acceso al dashboard para el personal de FOVISSSTE: [MARCA Y MODELO].\n- NAS de al menos 440 TB usables: [MARCA Y MODELO].\n- Respaldos con almacenamiento inmutable y deduplicación de al menos 756 TB utilizables, y servidor de consola: [MARCA Y MODELO].\n- Switches tipos 1, 2 y 3 y seguridad perimetral: 2 NGFW en HA y 2 WAF: [MARCA Y MODELO].\n\nIncluiremos licencias, soporte y garantía por 36 meses. Presentaremos las cartas de fabricante y de distribuidor autorizado exigidas, haciendo referencia a este procedimiento: [CARTAS DE FABRICANTE]. Asumiremos el licenciamiento Oracle adicional si el diseño expone más de 32 cores físicos.",
    "cita": "“EL PROVEEDOR”, deberá entregar todos los componentes, nuevos y de última generación, mismos que se enlistan a continuación:"
   },
   {
    "titulo": "4. Componentes del Centro de Recuperación en caso de Desastres (DRP)",
    "texto": "El DRP operará en configuración activo-pasivo, en sincronización constante con el sitio primario mediante replicación continua, con RPO máximo de 12 horas y RTO máximo de 24 horas. Ofertamos:\n\n- Ambiente virtual: clúster de al menos 4 nodos, de la misma marca que el sitio productivo, con 4 TB de RAM y al menos 160 TB SSD: [MARCA Y MODELO].\n- Clúster de base de datos DRP: 2 nodos de procesamiento (32 cores y 3,072 GB de RAM) y servidores de almacenamiento con al menos 150 TB útiles: [MARCA Y MODELO].\n- Switches DRP tipos 1, 2 y 3: [MARCA Y MODELO].\n- 2 firewalls NGFW y 1 WAF: [MARCA Y MODELO].\n- Servidor físico para virtualización de DHCP, AD y NTP: 2 CPU, 512 GB de RAM y 4 TB en RAID: [MARCA Y MODELO].\n\nRealizaremos pruebas de conmutación (failover) y retorno (failback), así como los ejercicios de contingencia que FOVISSSTE requiera, al menos dos veces al año. Aceptamos que FOVISSSTE use hasta el 70% de la infraestructura del DRP para análisis de datos y pruebas de continuidad.",
    "cita": "El Centro de Recuperación en caso de Desastres (DRP) deberá operar en configuración ACTIVO-PASIVO"
   },
   {
    "titulo": "5. Redes, enlaces y comunicaciones",
    "texto": "Entregaremos 2 enlaces LAN to LAN de al menos 1 Gbps con latencia menor a 40 ms, con trayectorias de anillo diferentes. Uno conectará el edificio anexo de FOVISSSTE con el Centro de Datos Primario y otro el Primario con el DRP. Soportarán jumbo frames y extensión de red en capa 2, con disponibilidad de 99.98%.\n\nProporcionaremos 2 enlaces de acceso a internet simétricos de 1 Gbps por sitio, hacia centrales distintas, con IPv4 e IPv6, al menos 150 IP públicas para el sitio productivo y 100 para el DRP, y servicio clean pipes con protección anti-DDoS y reportes de ataques. Los equipos CPE soportarán SNMPv2/v3 y SSH.\n\nLa red contará con un mínimo de 4 racks, conectividad A/B redundante, segmentación por VLAN/VRF, cableado CAT 7A y fibra con pruebas de certificación. Operador de telecomunicaciones: [OPERADOR DE ENLACES].",
    "cita": "“EL PROVEEDOR” deberá considerar la entrega de 2 enlaces L2L con diferente anillo de trayectoria"
   },
   {
    "titulo": "6. Migración, pruebas, PAM y transferencia de conocimiento",
    "texto": "Incluimos como parte de esta propuesta el plan de migración con los rubros que exige el Anexo Técnico: alcance, interdependencias, entorno destino, estrategia, fases, validaciones, plan de rollback, riesgos y ventanas de mantenimiento (Anexo [PLAN DE MIGRACIÓN]). Migraremos el clúster Oracle RAC y sus copias, con tuning, pruebas de integridad y 30 días de acompañamiento post-migración.\n\nEntregaremos la herramienta PAM con capacidad para monitorear hasta 50 usuarios privilegiados y 5 accesos de auditor, con MFA, rotación de credenciales y grabación de sesiones: [MARCA Y MODELO PAM].\n\nImpartiremos transferencia de conocimiento al inicio y al término del contrato: HCI para al menos 10 personas y respaldos para al menos 5, con constancias de participación. Instructores: [NOMBRES Y CERTIFICACIONES DE INSTRUCTORES]. Entregaremos el health check dentro de los 5 días hábiles posteriores a la puesta a punto.",
    "cita": "Plan de trabajo para la transición y migración que contemple ventanas autorizadas por “EL FOVISSSTE”, criterios de reversión, pruebas de desempeño, mitigación de riesgos y continuidad de servicios durante todo el proceso."
   },
   {
    "titulo": "7. Personal y esquema de organización",
    "texto": "Asignaremos el siguiente personal, con currículum, título o cédula, certificaciones vigentes y cartas de referencia laboral conforme al Anexo Técnico:\n\n- Gerente de proyecto (1): [NOMBRE DEL GERENTE DE PROYECTO], con PMP, ITIL V4 y CSM.\n- Administrador de infraestructura virtual (1): [NOMBRE], con certificación del fabricante HCI.\n- Administrador de almacenamiento y respaldos (1): [NOMBRE], con certificación del fabricante.\n- Administrador Linux (1): [NOMBRE], con RHCSA o LPIC-1.\n- Administrador Windows (1): [NOMBRE], con certificación Windows Server Hybrid Administrator.\n- Administradores de base de datos (2): [NOMBRES], con Oracle Database Administration y PostgreSQL CPSDBA.\n- Administrador de redes y seguridad perimetral (1): [NOMBRE].\n- Agentes de mesa de servicio (3): [NOMBRES].\n\nPersonal con certificación IAPP o equivalente para las actividades de privacidad: [NOMBRE Y CERTIFICACIÓN]. Presentaremos el organigrama y notificaremos cualquier cambio de perfil con 5 días hábiles de anticipación, acompañado del currículum correspondiente. El socio de servicios aportará ingenieros certificados: [NOMBRE DEL SOCIO DE SERVICIOS].",
    "cita": "Para la correcta ejecución del servicio materia de esta contratación los licitantes deberán considerar dentro de su propuesta, el siguiente personal:"
   },
   {
    "titulo": "8. Mesa de servicio, niveles de servicio y mantenimiento",
    "texto": "Habilitaremos un punto único de contacto 24x7x365: número telefónico de 10 dígitos sin costo para FOVISSSTE ([NÚMERO TELEFÓNICO]), correo electrónico ([CORREO DE MESA DE SERVICIO]) y portal web propio con acceso para FOVISSSTE ([HERRAMIENTA DE HELP-DESK]). Registraremos cada solicitud o incidente como ticket, intentaremos su cierre en primera atención, escalaremos al ingeniero o al fabricante cuando sea necesario, cerraremos con aprobación de FOVISSSTE y aplicaremos encuesta de satisfacción por ticket cerrado.\n\nNos obligamos a los tiempos de solución del Anexo Técnico: disponibilidad crítica 1 hora, alta 2, media 3 y baja 4; respaldos crítica 1 hora, alta 2, media 3 y baja 4; replicación crítica 4 horas.\n\nRealizaremos mantenimiento preventivo al menos una vez al año por sitio, conforme al plan anual que se anexa ([PLAN DE MANTENIMIENTO]), y correctivo con refacciones a nuestro cargo. Formalizaremos los OLA con terceros cuando se requiera.",
    "cita": "“EL PROVEEDOR” deberá poner a disposición de “EL FOVISSSTE”, un punto único de contacto para la atención de solicitud e incidentes relacionados al servicio"
   },
   {
    "titulo": "9. Seguridad, auditorías, entregables y cierre del servicio",
    "texto": "Implementaremos y mantendremos políticas de seguridad lógica, identidad y observabilidad: segmentación y microsegmentación, zero trust, MFA obligatorio, cuentas individuales, integración con IAM de FOVISSSTE, envío de registros al SIEM institucional con retención mínima de 12 meses, y alertas proactivas. Daremos las facilidades técnicas para la integración del SIEM que proporcionará FOVISSSTE.\n\nPermitiremos auditorías, inspecciones en sitio y pruebas de contingencia. Actuaremos como encargados del tratamiento de datos personales. Entregaremos herramientas de análisis de vulnerabilidades (SAST y DAST) operadas por FOVISSSTE y realizaremos análisis periódicos de riesgo y brecha en el alcance contratado.\n\nEntregaremos en físico y digital todos los documentos de los Objetivos 1, 2 y 3 en los plazos establecidos, incluidos los reportes mensuales dentro de los primeros 5 días hábiles de cada mes.\n\nAl término de la vigencia ejecutaremos el borrado seguro conforme a NIST SP 800-88 y DoD 5220.22-M, con certificado. Participaremos en la transición de hasta 120 días naturales sin costo. Transferiremos a título gratuito el hardware, el software y las licencias, con cartas del fabricante que acrediten que no hay anuncio de fin de vida.",
    "cita": "“EL PROVEEDOR” deberá implementar, documentar y mantener vigentes políticas de seguridad lógica, identidad y observabilidad aplicables al Centro de Datos Primario (productivo)"
   },
   {
    "titulo": "10. Evaluación por puntos y porcentajes: capacidad, experiencia, propuesta de trabajo y cumplimiento",
    "texto": "Para acreditar los rubros de evaluación presentamos:\n\nRubro I, capacidad: currículum y documentos del personal propuesto; declaración anual 2025 y la última mensual; fichas técnicas del fabricante que referencien el cumplimiento de las especificaciones mínimas; y documentos de estratificación MIPYME conforme al Formato 8. Estratificación: [ESTRATIFICACIÓN DEL LICITANTE].\n\nRubro II, experiencia y especialidad: [AÑOS DE EXPERIENCIA ACREDITABLES] años y los contratos [CONTRATO DE EXPERIENCIA 1], [CONTRATO DE EXPERIENCIA 2] y [CONTRATO DE EXPERIENCIA 3]. El perfil de la empresa no registra experiencia; solo se acreditará con documentos reales que aporte la empresa.\n\nRubro III, propuesta de trabajo: metodología de prestación y monitoreo, incluida la comunicación segura con el personal de FOVISSSTE y la atención de incidentes (Anexo [METODOLOGÍA]); plan de trabajo con fechas e hitos (Anexo [PLAN DE TRABAJO]); y esquema de organización de recursos humanos (Anexo [ORGANIGRAMA]).\n\nRubro IV, cumplimiento de contratos: documentos de cancelación de garantía o manifestación de cumplimiento de [CONTRATO DE EXPERIENCIA 1], [CONTRATO DE EXPERIENCIA 2] y [CONTRATO DE EXPERIENCIA 3].",
    "cita": "La puntuación o unidades porcentuales a obtenerse en la propuesta técnica para ser considerada solvente y, por tanto, no ser desechada y ser susceptible de evaluación económica, será de cuando menos 45 de los 60 máximos"
   }
  ]
 },
 "propuesta_economica": {
  "moneda": "Peso mexicano (MXN)",
  "instrucciones": "Capturar los precios unitarios mensuales y los importes en el modelo del Anexo Técnico. La oferta es por el 100% del servicio, a 36 meses, en mensualidades fijas, con dos decimales, con número y letra, e I.V.A. desglosado. Debe indicarse el costo total por hardware, software y servicio administrado. Debe estar firmada por el apoderado legal y fechada. No se incluyen precios en este borrador.",
  "partidas": [
   {
    "partida": "Objetivo 1",
    "descripcion": "Entrega e instalación de la infraestructura del Centro de Datos Primario (productivo) y Centro de recuperación en caso de desastres (DRP). Periodicidad: un único pago en el cuarto mes de iniciado el servicio.",
    "unidad": "Mes",
    "cantidad": 3,
    "cita": "Entrega e instalación de la infraestructura del Centro de Datos Primario (productivo) y Centro de recuperación en caso de desastres (DRP). | Un único pago en el cuarto mes de iniciado el servicio | El equivalente a 3 meses"
   },
   {
    "partida": "Objetivo 2",
    "descripcion": "Migración, pruebas funcionales, validaciones de rendimiento, aseguramiento de continuidad operativa de aplicaciones y sistemas actuales, así como puesta a punto del Centro de Datos Primario (productivo) y Centro de recuperación en caso de desastres (DRP). Periodicidad: un único pago en el séptimo mes de iniciado el servicio.",
    "unidad": "Mes",
    "cantidad": 3,
    "cita": "Un único pago en el séptimo mes de iniciado el servicio | El equivalente a 3 meses"
   },
   {
    "partida": "Objetivo 3",
    "descripcion": "Operación, administración y mantenimiento del Centro de Datos Primario (productivo) y Centro de recuperación en caso de desastres (DRP). Periodicidad: mensualidades vencidas a partir del séptimo mes y hasta el término del contrato.",
    "unidad": "Mes",
    "cantidad": 30,
    "cita": "Mensualidades vencidas a partir del séptimo mes y hasta el término del contrato | 30 meses"
   }
  ],
  "condiciones": [
   {
    "texto": "La oferta se presenta por la totalidad del servicio, con precio unitario del servicio, en moneda nacional con dos decimales e I.V.A. desglosado.",
    "cita": "La oferta económica deberá presentarse por la totalidad del servicio, indicando el precio unitario del servicio, en moneda nacional (peso mexicano), con dos decimales, desglosando el Impuesto al Valor Agregado (I.V.A.)."
   },
   {
    "texto": "La oferta debe mantenerse vigente un mínimo de 180 días naturales contados desde el fallo.",
    "cita": "La oferta deberá mantenerse vigente por un periodo mínimo de 180 días naturales contados a partir del acto de fallo."
   },
   {
    "texto": "La cotización se elabora para 36 meses y los conceptos de pago se cotizan en mensualidades fijas.",
    "cita": "La cotización se contemplará para la prestación del servicio por un plazo de 36 meses."
   },
   {
    "texto": "Los dos conceptos de pago deben cotizarse en mensualidades fijas.",
    "cita": "Los dos conceptos de pago anteriormente señalados deberán cotizarse en mensualidades fijas."
   },
   {
    "texto": "Debe manifestarse el cumplimiento de las especificaciones técnicas del anexo técnico.",
    "cita": "Manifestar que cumple con las especificaciones técnicas establecidas en el anexo técnico."
   },
   {
    "texto": "Debe señalarse la cantidad con letra antes de I.V.A.",
    "cita": "Deberá señalar la cantidad con letra antes de IVA."
   },
   {
    "texto": "Debe desglosarse el costo total por hardware, software y servicio administrado.",
    "cita": "Deberá desglosarse el costo total por concepto de Hardware, Software y Servicio Administrado."
   },
   {
    "texto": "La propuesta debe estar firmada por el apoderado o representante legal y fechada.",
    "cita": "Deberá estar firmada por el apoderado y/o representante legal y con fecha de elaboración."
   },
   {
    "texto": "No se otorgan anticipos.",
    "cita": "Para la presente contratación no se otorgarán anticipos."
   },
   {
    "texto": "Forma de pago: pago por servicios efectivamente prestados, un pago en el cuarto mes y 33 mensualidades vencidas, dentro de los diecisiete días hábiles posteriores a la factura.",
    "cita": "sin exceder de los diecisiete días hábiles posteriores a la presentación de la factura a través de la Plataforma Digital de Contrataciones Públicas (COMPRAS MX)"
   },
   {
    "texto": "Los impuestos y derechos generados por el servicio son a cargo del proveedor; FOVISSSTE solo cubre el I.V.A.",
    "cita": "Los impuestos, derechos y demás gastos que se generen con motivo de la prestación del servicio objeto del presente procedimiento de contratación serán a cargo de “EL PROVEEDOR”"
   }
  ]
 },
 "_meta": {
  "modelo": "anthropic/claude-sonnet-5.5",
  "segundos": 47,
  "uso": {
   "prompt_tokens": 214442,
   "completion_tokens": 8204,
   "total_tokens": 222646,
   "cost": 0.510924,
   "is_byok": false,
   "prompt_tokens_details": {
    "cached_tokens": 0,
    "cache_write_tokens": 0,
    "audio_tokens": 0,
    "video_tokens": 0
   },
   "cost_details": {
    "upstream_inference_cost": 0.510924,
    "upstream_inference_prompt_cost": 0.428884,
    "upstream_inference_completions_cost": 0.08204
   },
   "completion_tokens_details": {
    "reasoning_tokens": 0,
    "image_tokens": 0,
    "audio_tokens": 0
   }
  }
 }
};
