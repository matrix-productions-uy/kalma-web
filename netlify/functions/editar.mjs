// Panel /editar de Kalma: revisa la contraseña y guarda los cambios en GitHub.
// Variables en Netlify: KALMA_PASSWORD (contraseña de las hermanas) y GITHUB_TOKEN (permiso de escritura en el repo).
import { timingSafeEqual, createHash } from "node:crypto";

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

async function gh(path, opts = {}) {
  const r = await fetch(API + path + (opts.method ? "" : "?ref=" + BRANCH), {
    ...opts,
    headers: {
      authorization: "Bearer " + process.env.GITHUB_TOKEN,
      accept: "application/vnd.github+json",
      "user-agent": "kalma-panel",
      ...(opts.body ? { "content-type": "application/json" } : {}),
    },
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error("La llave de GitHub guardada en Netlify (GITHUB_TOKEN) no es válida o venció.");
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
  return gh(path, {
    method: "PUT",
    body: JSON.stringify({ message: mensaje, content: base64, branch: BRANCH, ...(actual ? { sha: actual.sha } : {}) }),
  });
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
      if (!listaTxt(p.fotos) || !listaTxt(p.eventos) || !esTxt(p.precio) || !esTxt(p.texto) || !esTxt(p.promo)) return "Hay datos raros en «" + p.nombre + "»";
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

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Pedido inválido" }, 400); }
  if (!esObj(b)) return json({ error: "Pedido inválido" }, 400);

  if (!claveOk(b.clave)) {
    await new Promise((r) => setTimeout(r, 1200)); // frena intentos al azar
    return json({ error: "Contraseña incorrecta" }, 401);
  }
  if (!process.env.GITHUB_TOKEN) return json({ error: "Falta configurar el permiso de GitHub en Netlify" }, 500);

  try {
    if (b.accion === "entrar") return json({ ok: true });

    if (b.accion === "leer") {
      const out = { _sha: {} };
      for (const f of ARCHIVOS) {
        const d = await gh(f);
        if (!d) throw new Error("No se encontró " + f + " en GitHub.");
        out[f] = JSON.parse(Buffer.from(d.content, "base64").toString("utf8"));
        out._sha[f] = d.sha;
      }
      return json(out);
    }

    if (b.accion === "guardar") {
      if (!ARCHIVOS.has(b.archivo)) return json({ error: "Archivo no permitido" }, 400);
      const datos = b.datos;
      const malo = revisar(b.archivo, datos);
      if (malo) return json({ error: malo }, 400);
      const texto = JSON.stringify(datos, null, 1) + "\n";
      const res = await guardar(b.archivo, Buffer.from(texto, "utf8").toString("base64"), "Panel: cambios en " + b.archivo + " [skip netlify]", typeof b.base === "string" ? b.base : null);
      return json({ ok: true, sha: res?.content?.sha || null });
    }

    if (b.accion === "foto") {
      const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(b.imagen || "");
      if (!m) return json({ error: "La foto tiene que ser JPG, PNG o WEBP" }, 400);
      if (m[2].length > 4_000_000) return json({ error: "La foto es muy pesada" }, 400);
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const nombre = "img/p/panel_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + "." + ext;
      const res = await guardar(nombre, m[2], "Panel: foto nueva [skip netlify]");
      return json({ ok: true, ruta: cdn(res, nombre) });
    }

    if (b.accion === "video") {
      const m = /^data:video\/(mp4|webm|quicktime);base64,(.+)$/.exec(b.video || "");
      if (!m) return json({ error: "El video tiene que ser MP4 (o WEBM/MOV)" }, 400);
      if (m[2].length > 5_600_000) return json({ error: "El video pesa más de 4 MB. Probá con uno más corto o comprimido." }, 400);
      const ext = m[1] === "quicktime" ? "mov" : m[1];
      const nombre = "video/panel_" + Date.now() + "." + ext;
      const res = await guardar(nombre, m[2], "Panel: video nuevo [skip netlify]");
      return json({ ok: true, ruta: cdn(res, nombre) });
    }

    return json({ error: "Acción desconocida" }, 400);
  } catch (e) {
    if (e instanceof Choque) return json({ error: e.message }, 409);
    return json({ error: (b.accion === "leer" ? "No se pudieron leer los datos. " : "No se pudo guardar. ") + e.message }, 502);
  }
};

export const config = { path: "/api/editar" };
