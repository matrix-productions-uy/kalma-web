// Panel /editar de Kalma: revisa la contraseña y guarda los cambios en GitHub.
// Variables en Netlify: KALMA_PASSWORD (contraseña de las hermanas) y la GitHub App que escribe en el repo:
// GITHUB_APP_ID y GITHUB_APP_KEY (clave privada .pem, no vence). Si faltan, usa el GITHUB_TOKEN de antes.
// Contador de visitas: un Worker de Cloudflare (STATS_URL lo puede cambiar; si no, usa el de abajo).
import { timingSafeEqual, createHash, createPrivateKey, sign } from "node:crypto";

const REPO = "matrix-productions-uy/kalma-web";
const BRANCH = "main";
const ARCHIVOS = new Set(["productos.json", "precios.json", "pagina.json"]);
const API = "https://api.github.com/repos/" + REPO + "/contents/";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function claveOk(dada) {
  const real = process.env.KALMA_PASSWORD || "";
  if (!real || typeof dada !== "string") return false;
  const a = createHash("sha256").update(dada).digest();
  const b = createHash("sha256").update(real).digest();
  return timingSafeEqual(a, b);
}

// ---------- Permiso de GitHub ----------
// La clave de la app no vence: con ella se pide a GitHub un permiso que dura una hora y se renueva solo.
const GH = { accept: "application/vnd.github+json", "user-agent": "kalma-panel" };
const conApp = () => Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_KEY);
const LLAVE_MAL = "GitHub no aceptó la llave del panel guardada en Netlify (no es válida o venció).";
let permiso = { token: null, hasta: 0 };

function claveApp() {
  // Netlify puede guardar el .pem en una sola línea: se rearma igual
  const pem = process.env.GITHUB_APP_KEY.replace(/\\n/g, "\n");
  const m = /-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/.exec(pem);
  if (!m) throw new Error("La clave GITHUB_APP_KEY de Netlify está incompleta: hay que pegar todo el archivo .pem.");
  const cuerpo = m[2].replace(/\s+/g, "").match(/.{1,64}/g).join("\n");
  return createPrivateKey(`-----BEGIN ${m[1]}-----\n${cuerpo}\n-----END ${m[1]}-----\n`);
}

async function tokenGitHub() {
  if (!conApp()) return process.env.GITHUB_TOKEN;
  if (permiso.hasta > Date.now()) return permiso.token;
  const ahora = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const datos = b64({ alg: "RS256", typ: "JWT" }) + "." + b64({ iat: ahora - 60, exp: ahora + 540, iss: process.env.GITHUB_APP_ID.trim() });
  const jwt = datos + "." + sign("sha256", Buffer.from(datos), claveApp()).toString("base64url");
  const pedir = async (ruta, method) => {
    const r = await fetch("https://api.github.com/" + ruta, { method, headers: { ...GH, authorization: "Bearer " + jwt } });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) throw new Error(LLAVE_MAL);
    if (r.status === 404) throw new Error("La app de GitHub del panel no está instalada en el repositorio.");
    if (!r.ok) throw new Error("GitHub " + r.status + ": " + (d.message || ""));
    return d;
  };
  const inst = await pedir("repos/" + REPO + "/installation", "GET");
  const t = await pedir("app/installations/" + inst.id + "/access_tokens", "POST");
  permiso = { token: t.token, hasta: Date.parse(t.expires_at) - 5 * 60 * 1000 };
  return permiso.token;
}

async function gh(path, opts = {}) {
  const r = await fetch(API + path + (opts.method ? "" : "?ref=" + BRANCH), {
    ...opts,
    headers: {
      ...GH,
      authorization: "Bearer " + (await tokenGitHub()),
      ...(opts.body ? { "content-type": "application/json" } : {}),
    },
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error(LLAVE_MAL);
  if (r.status === 409 || r.status === 422) throw new Error("Otra persona guardó cambios al mismo tiempo. Recargá la página (tus cambios no se guardaron) y probá de nuevo.");
  if (r.status === 403) throw new Error("La llave de GitHub no tiene permiso para escribir en el repositorio.");
  if (!r.ok && r.status !== 404) throw new Error("GitHub " + r.status + ": " + (data.message || ""));
  return r.status === 404 ? null : data;
}

// Lo que se guarda desde el panel NO vuelve a publicar la web en Netlify ([skip netlify]),
// así no se gastan créditos. La web lee los datos directo de GitHub y las fotos/videos
// nuevos se sirven desde jsDelivr, fijados al commit donde se subieron.
const cdn = (res, ruta) => res?.commit?.sha ? "https://cdn.jsdelivr.net/gh/" + REPO + "@" + res.commit.sha + "/" + ruta : ruta;

class Choque extends Error {}
async function guardar(path, base64, mensaje, base) {
  const actual = await gh(path);
  // si otra persona guardó este archivo después de que lo abrimos, no lo pisamos
  if (base && actual && actual.sha !== base) throw new Choque("Otra persona guardó cambios en la web mientras editabas. Recargá la página para ver lo último (tus cambios de esta parte no se guardaron).");
  const res = await gh(path, {
    method: "PUT",
    body: JSON.stringify({ message: mensaje, content: base64, branch: BRANCH, ...(actual ? { sha: actual.sha } : {}) }),
  });
  if (res) res._antes = actual;
  return res;
}

// Sube varios archivos en un solo commit (la foto grande y la chica quedan juntas, con el mismo enlace de jsDelivr).
async function gitApi(path, body, method) {
  const r = await fetch("https://api.github.com/repos/" + REPO + "/git/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: { ...GH, authorization: "Bearer " + (await tokenGitHub()), ...(body ? { "content-type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error(LLAVE_MAL);
  if (!r.ok) throw Object.assign(new Error("GitHub " + r.status + ": " + (data.message || "")), { status: r.status });
  return data;
}
async function subirVarios(archivos, mensaje) {
  const blobs = await Promise.all(archivos.map((a) => gitApi("blobs", { content: a.base64, encoding: "base64" })));
  for (let intento = 0; intento < 3; intento++) {
    const ref = await gitApi("ref/heads/" + BRANCH);
    const padre = await gitApi("commits/" + ref.object.sha);
    const arbol = await gitApi("trees", { base_tree: padre.tree.sha, tree: archivos.map((a, i) => ({ path: a.ruta, mode: "100644", type: "blob", sha: blobs[i].sha })) });
    const commit = await gitApi("commits", { message: mensaje, tree: arbol.sha, parents: [ref.object.sha] });
    try { await gitApi("refs/heads/" + BRANCH, { sha: commit.sha, force: false }, "PATCH"); return commit.sha; }
    catch (e) { if (e.status !== 422) throw e; } // alguien guardó justo al mismo tiempo: se reintenta
  }
  throw new Error("Otra persona guardó cambios al mismo tiempo. Probá subir la foto de nuevo.");
}

// ---------- Registro para las estadísticas del panel (contador en Cloudflare) ----------
// Si el contador no está configurado o falla, el panel sigue funcionando igual.
// El contador no guarda claves: recibe la contraseña del panel y le pregunta a este mismo panel si es correcta.
const STATS_URL = process.env.STATS_URL || "https://kalma-contador.facusiendra.workers.dev";
async function contador(ruta, datos) {
  try {
    const r = await fetch(STATS_URL.replace(/\/$/, "") + ruta, {
      method: "POST", signal: AbortSignal.timeout(ruta === "/stats" ? 8000 : 3000),
      headers: { "content-type": "application/json" }, body: JSON.stringify(datos),
    });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
let claveActual = null; // la contraseña ya verificada de este pedido (para que el contador la confirme)
const anotar = (regs) => contador("/log", { regs, clave: claveActual });
// Bloqueo por fuerza bruta (lo lleva el contador por IP, así aguanta aunque limpien el caché).
const puerta = (ip) => contador("/puerta", { ip });        // ¿esta IP está bloqueada?
const fallo = (ip) => contador("/fallo", { ip });          // anota un intento fallido (puede bloquear)
const limpiarBloqueo = (ip) => contador("/limpiar", { ip, clave: claveActual }); // login correcto: perdona la IP
function esperaTexto(seg) {
  if (seg >= 3600) { const h = Math.ceil(seg / 3600); return h + (h === 1 ? " hora" : " horas"); }
  if (seg >= 60) { const m = Math.ceil(seg / 60); return m + (m === 1 ? " minuto" : " minutos"); }
  return seg + (seg === 1 ? " segundo" : " segundos");
}

// Compara lo que había con lo que se guarda y lo describe en palabras: «Precio · Ositos con corazón · $90 → $100».
const corto = (x) => { const t = Array.isArray(x) ? x.join(", ") : x == null ? "" : typeof x === "object" ? JSON.stringify(x) : String(x); return t.length > 70 ? t.slice(0, 67) + "…" : t || "(vacío)"; };
const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const DISP = (e) => ({ agotado: "Agotado", encargo: "Por encargo" }[e] || "Disponible");
function cambios(archivo, antes, despues) {
  const out = [], C = (tipo, objeto, detalle) => out.push({ tipo, objeto, detalle });
  if (!esObj(antes)) return [{ tipo: "Guardado", objeto: archivo }];
  if (archivo === "productos.json") {
    const A = new Map((antes.productos || []).map((p) => [p.id, p]));
    const B = new Map((despues.productos || []).map((p) => [p.id, p]));
    for (const [id, p] of B) if (!A.has(id)) C("Producto nuevo", p.nombre);
    for (const [id, p] of A) if (!B.has(id)) C("Producto borrado", p.nombre);
    const campos = [["nombre", "Nombre"], ["precio", "Precio del producto"], ["texto", "Descripción"], ["cat", "Sección del producto"], ["promo", "Promo"], ["mas", "Lo más pedido"], ["estado", "Disponibilidad"], ["eventos", "Eventos"], ["op", "Opciones del pedido"]];
    for (const [id, b] of B) {
      const a = A.get(id); if (!a) continue;
      for (const [k, t] of campos) if (!igual(a[k], b[k])) C(t, b.nombre, k === "op" ? "cambiaron" : k === "estado" ? DISP(a[k]) + " → " + DISP(b[k]) : corto(a[k]) + " → " + corto(b[k]));
      const fa = a.fotos || [], fb = b.fotos || [];
      if (!igual(fa, fb)) C("Fotos del producto", b.nombre, fa.length === fb.length ? "cambió el orden o una foto" : fa.length + " → " + fb.length + " fotos");
    }
    const ordenA = [...A.keys()].filter((id) => B.has(id)), ordenB = [...B.keys()].filter((id) => A.has(id));
    if (!igual(ordenA, ordenB)) C("Orden de productos", null, null);
  } else if (archivo === "precios.json") {
    (despues.grupos || []).forEach((g, i) => {
      const ga = (antes.grupos || [])[i];
      if (!ga) { C("Lista de precios nueva", g.titulo); return; }
      if (ga.titulo !== g.titulo) C("Título de lista de precios", g.titulo, corto(ga.titulo) + " → " + corto(g.titulo));
      const A = new Map((ga.items || []).map((it) => [it.nombre, it])), B = new Map((g.items || []).map((it) => [it.nombre, it]));
      for (const [nom, it] of B) {
        const a = A.get(nom);
        if (!a) C("Precio agregado", g.titulo + " · " + nom, [it.precio1, it.precio2].filter(Boolean).join(" / "));
        else for (const k of ["precio1", "precio2"]) if ((a[k] || "") !== (it[k] || "")) C("Precio en la lista", g.titulo + " · " + nom, corto(a[k]) + " → " + corto(it[k]));
      }
      for (const nom of A.keys()) if (!B.has(nom)) C("Precio quitado", g.titulo + " · " + nom);
    });
  } else {
    const A = new Map((antes.textos || []).map((t) => [t.id, t]));
    for (const t of despues.textos || []) {
      const a = A.get(t.id);
      if (a && !igual(a.valor, t.valor)) C(t.tipo === "imagen" ? "Foto de la página" : "Texto", (t.pagina ? t.pagina + " · " : "") + (t.etiqueta || t.id), t.tipo === "imagen" ? null : corto(a.valor) + " → " + corto(t.valor));
    }
    const ia = antes.inicio || {}, ib = despues.inicio || {};
    if (!igual((ia.carrusel || []).map((c) => c.foto), (ib.carrusel || []).map((c) => c.foto))) C("Carrusel", "Fotos del carrusel", (ia.carrusel || []).length + " → " + (ib.carrusel || []).length + " fotos");
    else if (!igual(ia.carrusel, ib.carrusel)) C("Carrusel", "Textos del carrusel");
    if (!igual(ia.pedidos, ib.pedidos)) C("Fotos de pedidos", null, (ia.pedidos || []).length + " → " + (ib.pedidos || []).length + " fotos");
    if (!igual(ia.orden, ib.orden)) C("Orden del inicio", null, null);
    if (!igual(ia.video, ib.video)) C("Video", null, null);
  }
  return out.length ? out : [{ tipo: "Guardado sin cambios", objeto: archivo }];
}

// Revisa que lo que llega del panel tenga la forma correcta, así un error no rompe la web.
const esObj = (x) => x && typeof x === "object" && !Array.isArray(x);
const esTxt = (x) => x == null || typeof x === "string";
const listaTxt = (x) => Array.isArray(x) && x.every((y) => typeof y === "string");
const CATS = ["Souvenirs", "Velas y aromas", "Jabones y yeso"];
function revisar(archivo, d) {
  if (!esObj(d)) return "Los datos no tienen la forma esperada";
  if (archivo === "productos.json") {
    if (!Array.isArray(d.productos)) return "Faltan los productos";
    const ids = new Set();
    for (const p of d.productos) {
      if (!esObj(p) || typeof p.id !== "string" || !p.id || typeof p.nombre !== "string") return "Hay un producto sin nombre";
      if (ids.has(p.id)) return "Hay dos productos con el mismo código: " + p.id;
      ids.add(p.id);
      if (!CATS.includes(p.cat)) return "El producto «" + p.nombre + "» no tiene una categoría válida";
      if (!listaTxt(p.fotos) || !listaTxt(p.eventos) || !esTxt(p.precio) || !esTxt(p.texto) || !esTxt(p.promo) || ![undefined, null, "", "encargo", "agotado"].includes(p.estado)) return "Hay datos raros en «" + p.nombre + "»";
      if (p.op != null && !esObj(p.op)) return "Hay datos raros en «" + p.nombre + "»";
    }
  } else if (archivo === "precios.json") {
    if (!Array.isArray(d.grupos)) return "Faltan las listas de precios";
    for (const g of d.grupos) {
      if (!esObj(g) || typeof g.titulo !== "string" || !Array.isArray(g.items)) return "Hay una lista de precios con datos raros";
      if (!g.items.every((it) => esObj(it) && esTxt(it.nombre) && esTxt(it.precio1) && esTxt(it.precio2))) return "Hay una fila de precios con datos raros en «" + g.titulo + "»";
    }
  } else {
    const ini = d.inicio;
    if (!Array.isArray(d.textos) || !esObj(ini) || !Array.isArray(ini.orden) || !Array.isArray(ini.carrusel) || !listaTxt(ini.pedidos) || !esObj(ini.video)) return "Los datos de la página no tienen la forma esperada";
    if (!d.textos.every((t) => esObj(t) && typeof t.id === "string")) return "Hay un texto con datos raros";
    if (!ini.carrusel.every((c) => esObj(c) && typeof c.foto === "string")) return "Hay una foto del carrusel con datos raros";
  }
  return null;
}

export default async (req, ctx) => {
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Pedido inválido" }, 400); }
  if (!esObj(b)) return json({ error: "Pedido inválido" }, 400);
  claveActual = null;
  const ip = (ctx && ctx.ip) || req.headers.get("x-nf-client-connection-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "";

  // Si esta IP hizo demasiados intentos fallidos, no se la deja probar hasta que pase la espera.
  const g = await puerta(ip);
  if (g && g.bloqueado) return json({ error: "Demasiados intentos fallidos. Esperá " + esperaTexto(g.espera) + " antes de volver a probar." }, 429);

  if (!claveOk(b.clave)) {
    const [, f] = await Promise.all([anotar([{ tipo: "fallo" }]), fallo(ip), new Promise((r) => setTimeout(r, 1200))]); // frena intentos al azar
    const extra = f && f.bloqueado ? " Demasiados intentos: esperá " + esperaTexto(f.espera) + "." : f && f.faltan > 0 && f.faltan <= 3 ? " Te quedan " + f.faltan + " intento(s) antes de que se bloquee por un rato." : "";
    return json({ error: "Contraseña incorrecta." + extra }, f && f.bloqueado ? 429 : 401);
  }
  claveActual = b.clave;
  if (ip) limpiarBloqueo(ip); // login correcto: borra los fallos acumulados de esta IP
  if (!conApp() && !process.env.GITHUB_TOKEN) return json({ error: "Falta configurar el permiso de GitHub en Netlify" }, 500);

  try {
    if (b.accion === "entrar") return json({ ok: true });

    if (b.accion === "estadisticas") {
      const d = await contador("/stats", { dias: b.dias, clave: b.clave });
      return d ? json(d) : json({ error: "No se pudo leer el contador de visitas. Probá de nuevo en un rato." }, 502);
    }

    if (b.accion === "leer") {
      const out = { _sha: {} };
      const entrada = anotar([{ tipo: "entrada" }]);
      for (const f of ARCHIVOS) {
        const d = await gh(f);
        if (!d) throw new Error("No se encontró " + f + " en GitHub.");
        out[f] = JSON.parse(Buffer.from(d.content, "base64").toString("utf8"));
        out._sha[f] = d.sha;
      }
      await entrada;
      return json(out);
    }

    if (b.accion === "guardar") {
      if (!ARCHIVOS.has(b.archivo)) return json({ error: "Archivo no permitido" }, 400);
      const datos = b.datos;
      const malo = revisar(b.archivo, datos);
      if (malo) return json({ error: malo }, 400);
      const texto = JSON.stringify(datos, null, 1) + "\n";
      const res = await guardar(b.archivo, Buffer.from(texto, "utf8").toString("base64"), "Panel: cambios en " + b.archivo + " [skip netlify]", typeof b.base === "string" ? b.base : null);
      let antes = null;
      try { antes = JSON.parse(Buffer.from(res._antes?.content || "", "base64").toString("utf8")); } catch {}
      await anotar([{ tipo: "guardado", objeto: b.archivo }, ...cambios(b.archivo, antes, datos).slice(0, 80)]);
      return json({ ok: true, sha: res?.content?.sha || null });
    }

    if (b.accion === "foto") {
      const re = /^data:image\/(jpeg|png|webp);base64,(.+)$/;
      const m = re.exec(b.imagen || "");
      if (!m) return json({ error: "La foto tiene que ser JPG, PNG o WEBP" }, 400);
      if (m[2].length > 4_000_000) return json({ error: "La foto es muy pesada" }, 400);
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const donde = typeof b.donde === "string" ? b.donde.slice(0, 100) : null;
      const mc = re.exec(b.chica || "");
      let ruta;
      if (mc && mc[1] === m[1] && mc[2].length < 1_500_000) {
        // panel nuevo: foto grande + versión chica, en un solo commit (img/p/k_….ext y img/p/k_….s.ext)
        const nombre = "img/p/k_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
        const sha = await subirVarios([{ ruta: nombre + "." + ext, base64: m[2] }, { ruta: nombre + ".s." + ext, base64: mc[2] }], "Panel: foto nueva [skip netlify]");
        ruta = "https://cdn.jsdelivr.net/gh/" + REPO + "@" + sha + "/" + nombre + "." + ext;
      } else {
        const nombre = "img/p/panel_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + "." + ext;
        ruta = cdn(await guardar(nombre, m[2], "Panel: foto nueva [skip netlify]"), nombre);
      }
      await anotar([{ tipo: "foto", objeto: donde }]);
      return json({ ok: true, ruta });
    }

    if (b.accion === "video") {
      const m = /^data:video\/(mp4|webm|quicktime);base64,(.+)$/.exec(b.video || "");
      if (!m) return json({ error: "El video tiene que ser MP4 (o WEBM/MOV)" }, 400);
      if (m[2].length > 5_600_000) return json({ error: "El video pesa más de 4 MB. Probá con uno más corto o comprimido." }, 400);
      const ext = m[1] === "quicktime" ? "mov" : m[1];
      const nombre = "video/panel_" + Date.now() + "." + ext;
      const res = await guardar(nombre, m[2], "Panel: video nuevo [skip netlify]");
      await anotar([{ tipo: "video" }]);
      return json({ ok: true, ruta: cdn(res, nombre) });
    }

    return json({ error: "Acción desconocida" }, 400);
  } catch (e) {
    if (e instanceof Choque) return json({ error: e.message }, 409);
    return json({ error: (b.accion === "leer" ? "No se pudieron leer los datos. " : "No se pudo guardar. ") + e.message }, 502);
  }
};

export const config = { path: "/api/editar" };
