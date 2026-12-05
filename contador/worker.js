// Contador de visitas de Kalma (Cloudflare Worker + base D1). Gratis y fuera de Netlify,
// así contar visitas no gasta créditos.
//   POST /v      la web manda lo que pasó en una página (anónimo: sin nombres, IP ni cookies)
//   POST /log    el panel /editar anota entradas y cambios        (con la contraseña del panel)
//   POST /stats  el panel pide las estadísticas                     (con la contraseña del panel)
// No guarda ninguna clave: para /log y /stats le pregunta al propio panel de Netlify si la contraseña es correcta.

const ORIGEN_OK = /^https:\/\/([a-z0-9-]+--)?kalma-artesanias\.netlify\.app$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|monitor/i;
const DIA = 24 * 3600 * 1000;
const dia = (ts) => new Date(ts - 3 * 3600 * 1000).toISOString().slice(0, 10); // Uruguay: UTC-3 todo el año

const txt = (x, max = 60) => (typeof x === "string" ? x.slice(0, max) : "");
const num = (x, max) => (Number.isFinite(x) ? Math.max(0, Math.min(Math.round(x), max)) : 0);

function cors(origen) {
  return ORIGEN_OK.test(origen || "") ? { "access-control-allow-origin": origen, vary: "origin" } : {};
}
const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...extra } });

function origenDe(ref, utm) {
  const u = (utm || "").toLowerCase();
  const r = (ref || "").toLowerCase();
  if (/instagram/.test(u + r)) return "Instagram";
  if (/facebook|fb\./.test(u + r)) return "Facebook";
  if (/whatsapp|wa\.me/.test(u + r)) return "WhatsApp";
  if (/google\./.test(r)) return "Google";
  if (/bing\.|duckduckgo|yahoo\./.test(r)) return "Otros buscadores";
  if (!r) return "Directo o WhatsApp";
  return "Otras páginas";
}

async function visita(req, env) {
  const origen = req.headers.get("origin");
  const h = cors(origen);
  if (!h["access-control-allow-origin"]) return new Response(null, { status: 403 });
  if (BOT.test(req.headers.get("user-agent") || "")) return new Response(null, { status: 204, headers: h });
  const cuerpo = await req.text();
  if (cuerpo.length > 8000) return new Response(null, { status: 413, headers: h });
  let d;
  try { d = JSON.parse(cuerpo); } catch { return new Response(null, { status: 400, headers: h }); }
  if (!d || typeof d !== "object" || d.prueba || d.admin) return new Response(null, { status: 204, headers: h });

  const ts = Date.now(), dd = dia(ts);
  const vista = txt(d.vista, 20), sesion = txt(d.s, 20), visitante = txt(d.v, 20);
  if (!vista || !sesion || !visitante) return new Response(null, { status: 400, headers: h });
  const n = num(d.n, 1000), pagina = txt(d.p, 40) || "?", producto = txt(d.pr, 60) || null;
  const secs = {};
  if (d.secs && typeof d.secs === "object") {
    for (const [k, v] of Object.entries(d.secs).slice(0, 20)) { const ms = num(v, 2 * 3600 * 1000); if (ms) secs[txt(k, 30)] = ms; }
  }
  const st = [env.DB.prepare(
    "INSERT INTO vistas (ts,dia,vista,n,visitante,sesion,pagina,producto,origen,disp,ms,scroll,secciones) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)"
  ).bind(ts, dd, vista, n, visitante, sesion, pagina, producto,
    n === 0 && d.nueva ? origenDe(txt(d.ref, 200), txt(d.utm, 60)) : null,
    d.cel ? "Celular" : "Computadora", num(d.ms, 2 * 3600 * 1000), num(d.scroll, 100),
    Object.keys(secs).length ? JSON.stringify(secs) : null)];
  for (const e of (Array.isArray(d.ev) ? d.ev : []).slice(0, 30)) {
    if (!Array.isArray(e) || !txt(e[0], 30)) continue;
    st.push(env.DB.prepare("INSERT INTO eventos (ts,dia,sesion,pagina,producto,tipo,detalle) VALUES (?,?,?,?,?,?,?)")
      .bind(ts, dd, sesion, pagina, producto, txt(e[0], 30), txt(e[1], 100) || null));
  }
  await env.DB.batch(st);
  return new Response(null, { status: 204, headers: h });
}

// ---------- Bloqueo por intentos fallidos (anti fuerza bruta) ----------
// Guarda, por IP, cuántos intentos fallidos seguidos hubo y hasta cuándo queda bloqueada.
// A partir de 10 fallos, espera de 10 s que se duplica cada vez (20, 40, 80…, tope 24 h).
// Se guarda una huella de la IP (no la IP en claro), así el bloqueo aguanta aunque limpien el caché.
const LIMITE = 10;          // intentos fallidos antes del primer bloqueo
const ESPERA0 = 10_000;     // primera espera (ms)
const TOPE = 24 * 3600_000; // espera máxima (ms)
const OLVIDO = 24 * 3600_000; // si no hubo fallos en este tiempo, se perdona y vuelve a cero
async function ipHash(ip) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kalma-ip:" + ip));
  return [...new Uint8Array(b)].slice(0, 16).map((x) => x.toString(16).padStart(2, "0")).join("");
}
const esperaDe = (fallos) => Math.min(ESPERA0 * 2 ** (fallos - LIMITE), TOPE);
async function estadoIp(d, env) {
  const ip = txt(d.ip, 100);
  if (!ip) return json({ bloqueado: false, espera: 0 });
  const h = await ipHash(ip), ahora = Date.now();
  const r = await env.DB.prepare("SELECT fallos, hasta, visto FROM bloqueos WHERE ip=?").bind(h).first();
  if (!r || ahora - r.visto > OLVIDO) return json({ bloqueado: false, espera: 0, fallos: 0 });
  const espera = r.hasta > ahora ? Math.ceil((r.hasta - ahora) / 1000) : 0;
  return json({ bloqueado: espera > 0, espera, fallos: r.fallos });
}
async function anotarFallo(d, env) {
  const ip = txt(d.ip, 100);
  if (!ip) return json({ bloqueado: false, espera: 0 });
  const h = await ipHash(ip), ahora = Date.now();
  const r = await env.DB.prepare("SELECT fallos, visto FROM bloqueos WHERE ip=?").bind(h).first();
  const fallos = (r && ahora - r.visto <= OLVIDO ? r.fallos : 0) + 1;
  const hasta = fallos >= LIMITE ? ahora + esperaDe(fallos) : 0;
  await env.DB.prepare("INSERT INTO bloqueos (ip, fallos, hasta, visto) VALUES (?,?,?,?) ON CONFLICT(ip) DO UPDATE SET fallos=excluded.fallos, hasta=excluded.hasta, visto=excluded.visto")
    .bind(h, fallos, hasta, ahora).run();
  return json({ bloqueado: hasta > ahora, espera: hasta > ahora ? Math.ceil((hasta - ahora) / 1000) : 0, fallos, faltan: Math.max(0, LIMITE - fallos) });
}
async function limpiarIp(d, env) {
  const ip = txt(d.ip, 100);
  if (ip) await env.DB.prepare("DELETE FROM bloqueos WHERE ip=?").bind(await ipHash(ip)).run();
  return json({ ok: true });
}

async function anotar(d, env) {
  const regs = Array.isArray(d.regs) ? d.regs.slice(0, 100) : [];
  const ts = Date.now(), dd = dia(ts);
  if (!regs.length) return json({ ok: true });
  await env.DB.batch(regs.map((r) => env.DB.prepare("INSERT INTO actividad (ts,dia,tipo,objeto,detalle) VALUES (?,?,?,?,?)")
    .bind(ts, dd, txt(r.tipo, 40) || "?", txt(r.objeto, 120) || null, txt(r.detalle, 300) || null)));
  return json({ ok: true });
}

async function estadisticas(d, env) {
  const dias = [1, 7, 30, 90, 365].includes(d.dias) ? d.dias : 0;
  // "hoy" = desde la medianoche de Uruguay; si no, los últimos N días
  const hoy0 = Date.parse(dia(Date.now()) + "T03:00:00Z");
  const desde = dias === 1 ? hoy0 : dias ? Date.now() - dias * DIA : 0;
  const q = (sql, ...b) => env.DB.prepare(sql).bind(desde, ...b);
  const [res, porDia, paginas, productos, secciones, origen, disp, eventos, busquedas, scroll, act, actTipo, actObj, ultimos] = await env.DB.batch([
    q(`SELECT COUNT(DISTINCT sesion) visitas, COUNT(DISTINCT visitante) personas, SUM(n=0) vistas, SUM(ms) ms FROM vistas WHERE ts>=?`),
    q(`SELECT dia, COUNT(DISTINCT sesion) visitas, COUNT(DISTINCT visitante) personas FROM vistas WHERE ts>=? GROUP BY dia ORDER BY dia DESC LIMIT 60`),
    q(`SELECT pagina, SUM(n=0) vistas, SUM(ms) ms FROM vistas WHERE ts>=? GROUP BY pagina ORDER BY vistas DESC`),
    q(`SELECT producto, SUM(n=0) vistas, SUM(ms) ms FROM vistas WHERE ts>=? AND producto IS NOT NULL GROUP BY producto ORDER BY vistas DESC LIMIT 50`),
    q(`SELECT vistas.pagina pagina, j.key seccion, COUNT(DISTINCT vistas.vista) vistas, SUM(j.value) ms FROM vistas, json_each(vistas.secciones) j WHERE ts>=? GROUP BY 1,2 ORDER BY 1, ms DESC`),
    q(`SELECT origen, COUNT(*) visitas FROM vistas WHERE ts>=? AND origen IS NOT NULL GROUP BY origen ORDER BY visitas DESC`),
    q(`SELECT disp, COUNT(DISTINCT sesion) visitas FROM vistas WHERE ts>=? GROUP BY disp ORDER BY visitas DESC`),
    q(`SELECT tipo, COALESCE(producto, pagina) donde, COUNT(*) veces FROM eventos WHERE ts>=? AND tipo<>'busqueda' GROUP BY 1,2 ORDER BY veces DESC LIMIT 40`),
    q(`SELECT lower(detalle) texto, COUNT(*) veces FROM eventos WHERE ts>=? AND tipo='busqueda' GROUP BY 1 ORDER BY veces DESC LIMIT 20`),
    q(`SELECT pagina, ROUND(AVG(m)) scroll FROM (SELECT pagina, MAX(scroll) m FROM vistas WHERE ts>=? GROUP BY vista) GROUP BY pagina`),
    q(`SELECT tipo, COUNT(*) veces FROM actividad WHERE ts>=? AND tipo IN ('entrada','fallo','guardado','foto','video') GROUP BY tipo`),
    q(`SELECT tipo, COUNT(*) veces FROM actividad WHERE ts>=? AND tipo NOT IN ('entrada','fallo','guardado','foto','video') GROUP BY tipo ORDER BY veces DESC`),
    q(`SELECT objeto, COUNT(*) veces FROM actividad WHERE ts>=? AND objeto IS NOT NULL AND tipo NOT IN ('entrada','fallo','guardado') GROUP BY objeto ORDER BY veces DESC LIMIT 20`),
    q(`SELECT ts, tipo, objeto, detalle FROM actividad WHERE ts>=? AND tipo NOT IN ('entrada','fallo') ORDER BY ts DESC LIMIT 60`),
  ]);
  return json({
    dias, desde, resumen: res.results[0], porDia: porDia.results, paginas: paginas.results, productos: productos.results,
    secciones: secciones.results, origen: origen.results, disp: disp.results, eventos: eventos.results, busquedas: busquedas.results,
    scroll: scroll.results, panel: { totales: act.results, porTipo: actTipo.results, masCambiado: actObj.results, ultimos: ultimos.results },
  });
}

// crea las tablas la primera vez (así no hace falta configurar nada a mano en Cloudflare)
const TABLAS = [
  "CREATE TABLE IF NOT EXISTS vistas ( id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, dia TEXT NOT NULL, vista TEXT NOT NULL, n INTEGER NOT NULL, visitante TEXT NOT NULL, sesion TEXT NOT NULL, pagina TEXT NOT NULL, producto TEXT, origen TEXT, disp TEXT, ms INTEGER NOT NULL DEFAULT 0, scroll INTEGER NOT NULL DEFAULT 0, secciones TEXT )",
  "CREATE INDEX IF NOT EXISTS vistas_ts ON vistas(ts)",
  "CREATE TABLE IF NOT EXISTS eventos ( id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, dia TEXT NOT NULL, sesion TEXT NOT NULL, pagina TEXT NOT NULL, producto TEXT, tipo TEXT NOT NULL, detalle TEXT )",
  "CREATE INDEX IF NOT EXISTS eventos_ts ON eventos(ts)",
  "CREATE TABLE IF NOT EXISTS actividad ( id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, dia TEXT NOT NULL, tipo TEXT NOT NULL, objeto TEXT, detalle TEXT )",
  "CREATE INDEX IF NOT EXISTS actividad_ts ON actividad(ts)",
  "CREATE TABLE IF NOT EXISTS bloqueos ( ip TEXT PRIMARY KEY, fallos INTEGER NOT NULL DEFAULT 0, hasta INTEGER NOT NULL DEFAULT 0, visto INTEGER NOT NULL )",
];
let listo = null;
const preparar = (env) => (listo ||= env.DB.batch(TABLAS.map((t) => env.DB.prepare(t))).catch((e) => { listo = null; throw e; }));

// ---------- ¿la contraseña es la del panel? ----------
const PANEL = "https://kalma-artesanias.netlify.app/api/editar";
const buenas = new Map(); // huella de contraseñas ya verificadas → hasta cuándo valen
let intentos = [];        // freno: como mucho 10 consultas al panel por minuto
async function huella(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kalma:" + t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function claveOk(clave) {
  if (typeof clave !== "string" || !clave || clave.length > 200) return false;
  const h = await huella(clave), ahora = Date.now();
  if ((buenas.get(h) || 0) > ahora) return true;
  intentos = intentos.filter((t) => t > ahora - 60000);
  if (intentos.length >= 10) return false;
  intentos.push(ahora);
  const r = await fetch(PANEL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "entrar", clave }) }).catch(() => null);
  if (!r || !r.ok) return false;
  buenas.set(h, ahora + 10 * 60 * 1000);
  return true;
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors(req.headers.get("origin")), "access-control-allow-methods": "POST", "access-control-max-age": "86400" } });
    if (req.method !== "POST") return new Response("Kalma", { status: 200 });
    try {
      await preparar(env);
      if (pathname === "/v") return await visita(req, env);
      const d = await req.json().catch(() => ({}));
      // el panel pregunta si una IP está bloqueada y anota los fallos sin contraseña (no se puede dar el OK sin ella)
      if (pathname === "/puerta") return await estadoIp(d, env);
      if (pathname === "/fallo") return await anotarFallo(d, env);
      // un intento con contraseña equivocada se puede anotar sin contraseña (solo eso)
      const soloFallo = pathname === "/log" && Array.isArray(d.regs) && d.regs.length === 1 && d.regs[0] && d.regs[0].tipo === "fallo";
      if (!soloFallo && !(await claveOk(d.clave))) return json({ error: "No autorizado" }, 401);
      if (pathname === "/log") return await anotar(d, env);
      if (pathname === "/limpiar") return await limpiarIp(d, env); // borra el bloqueo de una IP (requiere contraseña)
      if (pathname === "/stats") return await estadisticas(d, env);
      return json({ error: "No existe" }, 404);
    } catch (e) {
      return json({ error: "Error del contador: " + e.message }, 500, cors(req.headers.get("origin")));
    }
  },
};
