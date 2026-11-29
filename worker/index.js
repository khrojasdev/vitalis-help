/* Vitalis Help · Worker de Cloudflare (versión en línea de servidor.py)

   Publica la app completa en internet CON la CIE-11 (y, si se quiere, la IA del dictado completo):
   - Sirve los archivos de la app (index.html, ficha.html, …) desde la carpeta del proyecto.
   - Responde las mismas rutas que servidor.py:
       GET  /api/cie11/estado · /api/cie11/codificar?texto= · /api/cie11/buscar?q=
       GET  /api/ia/estado    · POST /api/ia/repartir
   - Las claves quedan como «secretos» de Cloudflare (ICD_CLIENT_ID, ICD_CLIENT_SECRET y,
     opcional, ANTHROPIC_API_KEY): nunca llegan al navegador.
   A la OMS solo se envía el nombre del diagnóstico; a la IA, solo el texto dictado.
   Pasos para publicarlo: ver README.md, sección «CIE-11 en línea». */

const TOKEN_URL = "https://icdaccessmanagement.who.int/connect/token";
let token = { valor: null, vence: 0 }; // se reutiliza mientras el Worker siga activo (~1 hora)

function json(datos, estado = 200, extra = {}) {
  return new Response(JSON.stringify(datos), { status: estado, headers: { "content-type": "application/json; charset=utf-8", ...extra } });
}
class Error503 extends Error { constructor(m, s = 502) { super(m); this.estado = s; } }

function conf(env) {
  return {
    id: (env.ICD_CLIENT_ID || "").trim(), secreto: (env.ICD_CLIENT_SECRET || "").trim(),
    version: (env.ICD_RELEASE || "2026-01").trim(), idioma: (env.ICD_IDIOMA || "es").trim(),
    base: (env.ICD_API_BASE || "https://id.who.int").replace(/\/+$/, ""),
  };
}

async function obtenerToken(c) {
  if (token.valor && Date.now() < token.vence) return token.valor;
  if (!c.id || !c.secreto) throw new Error503("Falta configurar ICD_CLIENT_ID e ICD_CLIENT_SECRET en Cloudflare", 503);
  const r = await fetch(TOKEN_URL, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secreto, scope: "icdapi_access", grant_type: "client_credentials" }),
  }).catch(() => { throw new Error503("No se pudo conectar con el servidor de acceso de la OMS"); });
  if (!r.ok) throw new Error503("La OMS rechazó el cliente o la clave (revise los secretos en Cloudflare)");
  const d = await r.json();
  token = { valor: d.access_token, vence: Date.now() + (Number(d.expires_in || 3600) - 60) * 1000 };
  return token.valor;
}

async function consultarOms(c, ruta, params) {
  const url = `${c.base}/icd/release/11/${c.version}/mms/${ruta}?${new URLSearchParams(params)}`;
  const pedir = async () => fetch(url, { headers: { Accept: "application/json", "Accept-Language": c.idioma, "API-Version": "v2", Authorization: "Bearer " + (await obtenerToken(c)) } })
    .catch(() => { throw new Error503("No se pudo conectar con la API CIE-11 de la OMS"); });
  let r = await pedir();
  if (r.status === 401) { token.valor = null; r = await pedir(); } // token vencido: se pide otro una vez
  if (!r.ok) throw new Error503(`La API CIE-11 respondió con error ${r.status}`);
  return r.json();
}

const limpiar = (t) => String((t && typeof t === "object" ? t["@value"] : t) || "").replace(/<[^>]+>/g, "").trim();

async function buscarEnOms(c, q, maximo) {
  const d = await consultarOms(c, "search", { q, useFlexisearch: "true", flatResults: "true", highlightingEnabled: "false" });
  const out = [];
  for (const e of d.destinationEntities || []) {
    if (!e.theCode) continue; // capítulos y bloques no tienen código
    out.push({ codigo: e.theCode, titulo: limpiar(e.title), uri: e.id || "", puntaje: Math.round(Number(e.score || 0) * 1000) / 1000 });
    if (out.length >= maximo) break;
  }
  return out;
}

/* ---------------- IA: repartir el dictado de la atención completa ---------------- */
const DERIVACIONES = ["Sin derivación", "Cardiología", "Nefrología", "Endocrinología", "Gastroenterología", "Traumatología", "Psiquiatría", "Broncopulmonar"];
const CONTROLES = ["Sin control", "En 1 semana", "En 2 semanas", "En 1 mes", "En 3 meses"];
const TABACO = ["No fuma", "Fuma", "Exfumador"];
const ALCOHOL = ["No consume", "Ocasional", "Frecuente"];
const L = (a) => JSON.stringify(a);
const INSTRUCCIONES_IA = `Eres un asistente de registro clínico ambulatorio en Chile. Recibes el dictado de un médico sobre una atención
y lo repartes en los campos de una ficha clínica con esquema SOAP. Reglas:
- Usa solo lo que se dijo. No inventes, no interpretes y no agregues diagnósticos, dosis ni datos que no estén en el dictado.
- Conserva las palabras del médico; solo corrige puntuación, mayúsculas y errores evidentes del reconocimiento de voz.
- Lo que cuenta el paciente (síntomas, lo que refiere o niega, antecedentes y medicamentos que usa) va en los campos del relato.
  Lo que observa o decide el médico va en examen, diagnóstico e indicaciones.
- Las negaciones («se descarta ACV», «niega fiebre») se mantienen tal cual en el texto del campo que corresponda.
- Los medicamentos que el paciente ya usa van en "medicamentos"; los que el médico indica hoy van en "recetas".
- Si algo no se dijo, deja el texto vacío "" o el número en null.
Responde SOLO con un objeto JSON, sin texto antes ni después, con estas claves:
{"motivo": "", "enfermedad_actual": "", "antecedentes": "", "medicamentos": "",
 "tabaco": una de ${L(TABACO)} o null, "alcohol": una de ${L(ALCOHOL)} o null,
 "signos_vitales": {"pas": null, "pad": null, "fc": null, "fr": null, "temp": null, "sat": null, "peso": null, "talla": null},
 "examen_fisico": "", "diagnostico": "", "indicaciones": "", "examenes": "",
 "derivacion": una de ${L(DERIVACIONES.slice(1))} o null, "control": una de ${L(CONTROLES.slice(1))} o null,
 "reposo": false, "licencia": false, "dias": null,
 "recetas": [{"medicamento": "", "dosis": "", "frecuencia": "", "duracion": ""}]}
En signos_vitales usa números (temperatura y talla con decimales, talla en metros). El diagnóstico va como lo dijo el médico.`;

const txt = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const num = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return v !== null && v !== "" && n > 0 ? String(v).replace(".", ",") : null; };
const indice = (v, lista) => { const i = lista.findIndex((o) => o.toLowerCase() === String(v || "").trim().toLowerCase()); return i >= 0 ? i : null; };

async function repartirConIA(env, cuerpo) {
  const clave = (env.ANTHROPIC_API_KEY || "").trim(), modelo = (env.IA_MODELO || "claude-haiku-5-5").trim();
  const texto = txt(cuerpo && cuerpo.texto);
  if (texto.length < 10) throw new Error503("El dictado está vacío o es muy corto", 400);
  if (texto.length > 12000) throw new Error503("El dictado es demasiado largo (máximo 12.000 caracteres)", 400);
  if (!clave) throw new Error503("Falta configurar ANTHROPIC_API_KEY en Cloudflare", 503);
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": clave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: modelo, max_tokens: 3000, system: INSTRUCCIONES_IA, messages: [{ role: "user", content: "Dictado del médico:\n" + texto }] }),
  }).catch(() => { throw new Error503("No se pudo conectar con el servicio de IA"); });
  if (!r.ok) throw new Error503(`El servicio de IA respondió con error ${r.status}`);
  const salida = ((await r.json()).content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  let j = null; try { const m = salida.match(/\{[\s\S]*\}/); j = m ? JSON.parse(m[0]) : null; } catch (e) { j = null; }
  if (!j || typeof j !== "object") throw new Error503("La IA no devolvió un resultado válido");
  const sv = j.signos_vitales || {}, vit = {};
  for (const k of ["pas", "pad", "fc", "fr", "temp", "sat", "peso", "talla"]) if (num(sv[k])) vit[k] = num(sv[k]);
  const dias = num(j.dias);
  return {
    motivo: txt(j.motivo), ea: txt(j.enfermedad_actual), ant: txt(j.antecedentes), med: txt(j.medicamentos),
    tab: indice(j.tabaco, TABACO), alc: indice(j.alcohol, ALCOHOL), vit,
    ef: txt(j.examen_fisico), dx: txt(j.diagnostico), ind: txt(j.indicaciones), exa: txt(j.examenes),
    der: indice(j.derivacion, DERIVACIONES) || null, ctrl: indice(j.control, CONTROLES) || null,
    rep: !!j.reposo, lic: !!j.licencia, dias: dias ? dias.split(",")[0] : null,
    rx: (j.recetas || []).filter((x) => x && txt(x.medicamento)).map((x) => ({ med: txt(x.medicamento), dosis: txt(x.dosis), frec: txt(x.frecuencia), dur: txt(x.duracion) })),
    via: "ia", modelo,
  };
}

/* ---------------- Rutas ---------------- */
async function api(req, env, url) {
  const c = conf(env), p = url.pathname.replace(/\/+$/, ""), q = url.searchParams;
  if (p === "/api/cie11/estado" && req.method === "GET") return { configurado: !!(c.id && c.secreto), version: c.version, idioma: c.idioma };
  if (p === "/api/cie11/buscar" && req.method === "GET") {
    const texto = (q.get("q") || "").trim(), maximo = Math.min(20, Math.max(1, parseInt(q.get("maximo") || "8", 10) || 8));
    if (texto.length < 2 || texto.length > 120) throw new Error503("Parámetro q inválido", 422);
    return { version: c.version, resultados: await buscarEnOms(c, texto, maximo) };
  }
  if (p === "/api/cie11/codificar" && req.method === "GET") {
    const texto = (q.get("texto") || "").trim();
    if (texto.length < 2 || texto.length > 120) throw new Error503("Parámetro texto inválido", 422);
    const d = await consultarOms(c, "autocode", { searchText: texto, matchThreshold: "0.75" });
    if (d.theCode) return { version: c.version, codigo: d.theCode, titulo: limpiar(d.matchingText) || texto, uri: d.linearizationURI || "", puntaje: Math.round(Number(d.matchScore || 0) * 1000) / 1000, origen: "autocodificación OMS" };
    const lista = await buscarEnOms(c, texto, 1); // si la autocodificación no encuentra nada, el primer resultado de la búsqueda
    return lista.length ? { version: c.version, ...lista[0], origen: "búsqueda OMS" } : { version: c.version, codigo: null };
  }
  if (p === "/api/ia/estado" && req.method === "GET") { const ok = !!(env.ANTHROPIC_API_KEY || "").trim(); return { configurado: ok, modelo: ok ? (env.IA_MODELO || "claude-haiku-5-5") : "" }; }
  if (p === "/api/ia/repartir" && req.method === "POST") return repartirConIA(env, await req.json().catch(() => ({})));
  throw new Error503("Ruta no encontrada", 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) { // la app (html, css, js); la raíz abre el ingreso
      if (url.pathname === "/") { url.pathname = "/index.html"; return env.ASSETS.fetch(new Request(url, req)); }
      return env.ASSETS.fetch(req);
    }
    // Otras páginas que pueden usar esta API (por ejemplo GitHub Pages): CORS_ORIGINS="https://khrojasdev.github.io"
    const origen = req.headers.get("Origin") || "", permitidos = (env.CORS_ORIGINS || "").split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean);
    const cors = permitidos.includes(origen) ? { "Access-Control-Allow-Origin": origen, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "content-type", Vary: "Origin" } : {};
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try { return json(await api(req, env, url), 200, cors); }
    catch (e) { return json({ detail: e.message || "Error" }, e.estado || 500, cors); }
  },
};
