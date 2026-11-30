# Vitalis Help · prototipo

**Vitalis Help es un asistente de voz que ayuda a llenar la ficha clínica**: el médico dicta y Vitalis Help llena los recuadros, reconoce los diagnósticos y los estandariza con SNOMED CT y CIE-11 para que el médico los valide y firme. Usa solo pacientes y datos ficticios.

En el prototipo hay dos cosas que se ven distintas a propósito:

| | Qué es | Cómo se ve |
|---|---|---|
| **Ficha clínica** (ingreso, *Mis pacientes*, atención SOAP) | El sistema de la clínica, que Vitalis Help no reemplaza. Aquí se simula con «Clínica Demo». | Color verde azulado, logo de la clínica (cruz) |
| **Vitalis Help** | El producto de este proyecto: la capa de voz sobre la ficha | Color fucsia y logo «V» con ondas de voz |

**El botón de Vitalis Help** (abajo a la derecha, en todas las vistas) enciende el asistente y abre su panel:
- **Apagado:** la ficha se usa a mano, sin micrófonos.
- **Encendido:** aparecen el **dictado de la atención completa**, los **comandos de voz** (también con la tecla L), el **micrófono de cada recuadro**, el **diagnóstico asistido** (SNOMED CT y CIE-11) y la **prueba de micrófono**. En *Mis pacientes* permite **buscar y atender pacientes por voz** («atender a María González»).
- Todo lo que Vitalis Help llena queda marcado **«Vitalis Help · revise»** hasta que el médico lo edita. «Analizar con Vitalis Help» o la tecla L lo encienden solos.

## Cómo abrirlo
**En línea (celular u otro computador):** **https://vitalis-help.khrvae.workers.dev** (Cloudflare, con la CIE-11) o la copia en https://khrojasdev.github.io/vitalis-help/ (que usa la CIE-11 de Cloudflare). Use Chrome o Edge y permita el micrófono. Los códigos CIE-11 aparecen cuando se cargan las claves de la OMS en Cloudflare (ver «CIE-11 en línea»).

**En el computador, con CIE-11:** doble clic en `iniciar.bat` (instala los paquetes de Python la primera vez y abre http://localhost:8000).

**En el computador, sin CIE-11:** abra la carpeta en Visual Studio Code, instale **Live Server** y haga clic derecho en `index.html` → **Open with Live Server**.

## La ficha: esquema SOAP
La atención se registra en **cuatro vistas**, separando lo que **cuenta el paciente** (color ámbar) de lo que **registra el médico** (color azul):

| Vista | Quién aporta la información | Contenido |
|---|---|---|
| **S · Relato del paciente** | El paciente | Motivo de consulta (en sus palabras), enfermedad actual, antecedentes que refiere, medicamentos habituales y hábitos |
| **O · Examen físico** | El médico | Signos vitales (con alertas e IMC) y examen físico |
| **A · Diagnóstico** | El médico | Asistente en 3 pasos: **Dictar o escribir** (el dictado se escribe en un cuadro que se puede corregir directamente) → **Validar diagnósticos** → **Firmar** |
| **P · Plan y cierre** | El médico | Indicaciones, recetas y el resumen de toda la atención con el botón **Firmar y cerrar atención** |

Al analizar el diagnóstico también se revisan el relato del paciente y el examen físico. Lo que viene del relato del paciente aparece con la etiqueta **«Lo relató el paciente»**: es información que el médico decide si convierte en diagnóstico. Lo negado («se descarta ACV», «niega fiebre») aparece **tachado** en el texto y en la lista **«No se registrarán»**.

### Dictado de la atención completa
En el panel de Vitalis Help, pestaña **Dictado**, el médico dicta la atención de corrido, sin ir campo por campo. Al pulsar **Repartir en la ficha**, el texto se reparte solo en el relato del paciente (motivo, enfermedad actual, antecedentes, medicamentos, hábitos), los signos vitales y el examen físico, el cuadro del diagnóstico y el plan (indicaciones, exámenes, derivación, control, reposo, licencia y recetas). Cada campo llenado queda marcado **«Vitalis Help · revise»** hasta que el médico lo edite, se puede **deshacer el reparto** completo y el diagnóstico igual hay que analizarlo, validarlo y firmarlo: nada se firma solo.

- **Sin IA (siempre disponible, también en línea):** reglas en `dictado.js`. Funcionan mejor si el médico nombra las secciones («motivo de consulta…», «el paciente refiere…», «antecedentes…», «usa…», «al examen…», «diagnóstico…», «indicaciones…», «exámenes…», «receta…», «control en un mes») y dice «punto» entre frases; también entienden dictados sin puntuación.
- **Con IA (opcional):** si `servidor.py` está iniciado y el `.env` tiene `ANTHROPIC_API_KEY`, aparece la casilla **Repartir con IA** (modelo `IA_MODELO`, por defecto `claude-haiku-5-5`). Solo se envía el texto dictado; si la IA falla, se usan las reglas. Es para el prototipo con datos ficticios: en la clínica se usaría un modelo instalado en sus servidores.
- **Usar un dictado de ejemplo** carga tres dictados de prueba (el tercero sin puntuación) para probarlo sin micrófono.

Es una herramienta de **dictado del médico** (micrófono de solapa o cintillo), no de escucha de la conversación con el paciente, que el proyecto dejó fuera del alcance por privacidad.

La pestaña **Micrófono** del panel de Vitalis Help permite elegir el micrófono de solapa o cintillo y probarlo durante 5 segundos: indica si la voz se capta bien, baja o saturada, y avisa si parece el micrófono del computador. El reconocimiento de voz del navegador usa el micrófono predeterminado; la elección queda guardada para cuando Whisper reemplace al navegador.

## Archivos
| Archivo | Qué contiene |
|---|---|
| `index.html` + `login.js` | Ingreso de médicos con correo institucional |
| `auth.js` | Médicos habilitados, sesión, control de acceso y almacenamiento |
| `pacientes.html` + `pacientes.js` | Mis pacientes de hoy: elegir a quién atender y registrar pacientes nuevos |
| `datos.js` | Agenda de cada médico, pacientes nuevos y estado de cada atención |
| `ficha.html` + `app.js` | Ficha clínica SOAP y las funciones de voz de Vitalis Help: dictado por campo, diagnóstico asistido y grabación con comandos de voz (tecla L o botón del micrófono de dictado) |
| `microfono.js` | Panel «Micrófono»: elegir el micrófono y probar su nivel durante 5 segundos |
| `dictado.js` | Dictado de la atención completa: reparte el texto en los campos (reglas y, opcionalmente, IA vía `servidor.py`) |
| `vitalis.js` | Botón y panel de Vitalis Help (todas las vistas): encender/apagar, pestañas y búsqueda de pacientes por voz |
| `config.js` | Direcciones del servidor (CIE-11 e IA) si la página y el servidor se publican en sitios distintos |
| `snomed.js` | Catálogo de 343 conceptos SNOMED CT con sus frases en español |
| `sinonimos.js` | Otras formas de decir cada enfermedad o síntoma (siglas, nombres coloquiales), para estandarizarlas en un solo concepto |
| `styles.css` | Todos los estilos |

## Cuentas de demostración (contraseña `Demo2026`)
- `camila.rojas@clinica-demo.cl` → Dra. Camila Rojas
- `andres.soto@clinica-demo.cl` → Dr. Andrés Soto

Para cambiar el dominio institucional, edite `DOMINIO` al inicio de `auth.js`.
Al ingresar, el médico ve **Mis pacientes de hoy**: elige a quién atender (**Atender**) o registra un **Paciente nuevo** (con RUT validado). La ficha se abre con los datos de ese paciente. Al cerrar la atención, el paciente queda como **Atendido** y su resumen se puede ver desde la lista. **Reiniciar demostración**, al pie de la lista, borra los pacientes nuevos y los estados.

Si alguien abre `ficha.html` o `pacientes.html` sin haber ingresado, vuelve a la pantalla de ingreso.

**Importante:** las contraseñas en `auth.js` son solo para la demostración. En la clínica el ingreso se haría con la cuenta institucional (SSO) y los médicos habilitados vendrían del directorio de usuarios o de MasterKey, validados en el servidor.

## Conexión con la API CIE-11 de la OMS
Cada **enfermedad** muestra su código **SNOMED CT** y su código **CIE-11**. Los **síntomas y hallazgos** (cefalea, mareo, tos…) se registran solo con SNOMED CT. La app ya no usa CIE-10. El código lo sugiere la OMS y queda **«por revisar»** hasta que el médico lo **confirma** o elige otro con **Cambiar** (paso 3 del diagnóstico, «Firmar»).

La clave de la OMS **nunca va en `app.js`**: la guarda `servidor.py`, que es el único que habla con la OMS. A la OMS solo se envía el nombre del diagnóstico, nunca datos del paciente.

1. Instale Python 3.10 o superior.
2. En la terminal de VS Code (dentro de esta carpeta):
   `pip install -r requirements.txt`
3. Copie `.env.ejemplo` con el nombre `.env` y pegue ahí su `ICD_CLIENT_ID` e `ICD_CLIENT_SECRET`. No comparta ni suba este archivo (ya está en `.gitignore`).
   El `.env` va en esta misma carpeta, junto a `servidor.py`. El .zip de la app nunca incluye el `.env`: si extrae un .zip nuevo, copie su `.env` a la carpeta nueva.
4. Inicie el servidor con doble clic en **`iniciar.bat`** (abre la app sola en http://localhost:8000; deje la ventana negra abierta mientras la usa).
   También puede iniciarlo desde la terminal: `python -m uvicorn servidor:app --reload`
5. Si no se abrió sola, abra **http://localhost:8000** en Chrome o Edge.

Si abre la app con Live Server sin iniciar `servidor.py`, todo funciona igual, pero el código CIE-11 aparece como «sin conexión».

### CIE-11 en línea (Cloudflare Workers, gratis)
GitHub Pages solo publica archivos: no puede guardar la clave de la OMS. Para tener la CIE-11 en línea, la app se publica en **Cloudflare Workers** con `worker/index.js`, que hace lo mismo que `servidor.py`: guarda la clave como secreto, pide el token a la OMS y entrega los códigos. La página y la CIE-11 quedan en la misma dirección, sin configurar nada más.

La app ya está publicada en **https://vitalis-help.khrvae.workers.dev**. Para activar la CIE-11 ahí (y en GitHub Pages):

1. **Clave de la OMS (gratis):** regístrese en https://icd.who.int/icdapi → *Register* → inicie sesión → *View API access key(s)*. Copie el **ClientId** y el **ClientSecret**.
2. Copie `.env.ejemplo` con el nombre **`.env`** y pegue ahí `ICD_CLIENT_ID` e `ICD_CLIENT_SECRET` (opcional: `ANTHROPIC_API_KEY` para «Repartir con IA»). El mismo `.env` sirve para `iniciar.bat`.
3. Doble clic en **`configurar_claves_cloudflare.bat`**: sube las claves del `.env` a Cloudflare como secretos, sin mostrarlas. Se aplican de inmediato.

**Volver a publicar** después de cambiar el código: doble clic en **`publicar_cloudflare.bat`** (si hay `.env`, también actualiza las claves). La primera vez en otro computador abre el navegador para iniciar sesión en Cloudflare. El detalle queda en `publicar_log.txt`.

Lo mismo a mano, con Node.js: `npx wrangler deploy` y `npx wrangler secret put ICD_CLIENT_ID` / `ICD_CLIENT_SECRET`.

`.assetsignore` impide que se publiquen `.env`, `servidor.py`, `iniciar.bat` y la configuración. Para probarlo en el computador antes de publicar: `npx wrangler dev` (usa las claves del archivo `.env`).

| Archivo | Qué contiene |
|---|---|
| `worker/index.js` | Versión en línea de `servidor.py` (Cloudflare Workers): sirve la app y las rutas `/api/cie11` e `/api/ia` |
| `wrangler.toml` + `.assetsignore` | Configuración de la publicación en Cloudflare y archivos que no se publican |
| `publicar_cloudflare.bat` | Doble clic: publica la app en Cloudflare (y sube las claves si hay `.env`) |
| `configurar_claves_cloudflare.bat` | Doble clic: sube las claves del `.env` a Cloudflare como secretos |

| Archivo | Qué contiene |
|---|---|
| `iniciar.bat` | Doble clic: inicia `servidor.py` y abre la app |
| `servidor.py` | Servidor local: guarda la clave, pide el token a la OMS y entrega los códigos CIE-11 |
| `.env.ejemplo` | Plantilla para su cliente y clave (cópiela como `.env`) |
| `requirements.txt` | Paquetes de Python necesarios |

## Catálogo SNOMED CT (`snomed.js`)
El prototipo reconoce **343 conceptos SNOMED CT** (hallazgos clínicos y trastornos frecuentes en la atención ambulatoria), con **624 frases en español** y **37 siglas** (por ejemplo HTA, DM2, FA, TEP, ERC, EPOC, SAHOS, NAC, TEC).
Cada fila de `snomed.js` tiene: SCTID, término en español, nombre en inglés (FSN) y frases en español sin tildes. Si el FSN termina en `(disorder)` el concepto es una **enfermedad** (SNOMED CT + CIE-11); si termina en `(finding)` es un **síntoma o hallazgo** (solo SNOMED CT). Algunos signos que SNOMED CT clasifica como `(disorder)` (vómitos, disfagia, síncope, melena, exantema, adenopatías, retención urinaria) se tratan como síntomas: la lista está en `SINTOMA_IDS`, al inicio de `app.js`.

### Estandarización
Cada enfermedad es **un solo concepto**, sin importar cómo se diga. «DM2», «DM tipo 2», «diabetes mellitus 2», «diabetes tipo II», «diabetes mellitus tipo dos», «diabético tipo 2» y «diabetes no insulinodependiente» quedan todas como **Diabetes mellitus tipo 2 · SNOMED CT 44054006**. Lo mismo con «HTA», «hipertensa», «presión alta» → Hipertensión arterial, o «ERC estadio III» → Enfermedad renal crónica etapa 3. Si se dicen varias formas en la misma atención, aparece una sola vez.

Esto funciona en dos capas:
1. **Normalización automática** (`app.js`): iguala números y romanos («tipo 2» = «tipo II» = «tipo dos»; «etapa 3» = «estadio III»), ignora palabras de relleno («de», «la», «tipo», «mellitus»…), plurales («cálculos renales» = «cálculo renal») y expande siglas que forman frases (DM, DM1, DM2, DBT, HTA, ERC, IRC, EPOC).
2. **Sinónimos** (`sinonimos.js`): términos que no se parecen entre sí («ataque al corazón» = infarto agudo de miocardio, «pulmonía» = neumonía, «almorranas» = hemorroides). Para agregar uno, súmelo a la lista del código SNOMED CT correspondiente, en minúsculas y sin tildes.

Al pulsar **Analizar** en el diagnóstico se revisa el dictado del diagnóstico y también el **motivo de consulta, la enfermedad actual, los antecedentes y el examen físico**. Cada sugerencia indica de qué sección viene; si un diagnóstico aparece en varias, se muestra una vez. Los antecedentes quedan como diagnóstico «Secundario». Lo negado («niega fiebre, vómitos y diarrea», «sin edema») no se sugiere.

Además de las frases exactas, `app.js` reconoce hallazgos del examen dictados con otras palabras: une «dolor», «molestias» o «sensibilidad» con la zona del cuerpo más cercana (por ejemplo «molestias a la palpación en región lumbar» → Lumbago, «abdomen sensible en epigastrio» → Dolor de estómago) y sugiere «mucosas secas» → Deshidratación. Estas sugerencias aparecen como «Deducido del examen · Revisar» y solo se registran si el médico las acepta. También corrige errores frecuentes del dictado por voz («como cosas secas» → «mucosas secas», «ruedos cardíacos» → «ruidos cardíacos», «toraximétrico» → «tórax simétrico»).

Para agregar un concepto, copie una fila y cambie sus datos. Las frases van en minúsculas y sin tildes (por ejemplo `"insuficiencia cardiaca"`).

Todos los SCTID pasan el dígito verificador oficial de SNOMED CT. Antes del piloto, cuando Snowstorm esté instalado, verifique el catálogo completo:

`python verificar_snomed.py http://localhost:8080/fhir`

El script revisa que cada concepto exista, esté activo y que su nombre coincida. El resultado queda en `verificacion_snomed.csv`.
