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
  if (r.status === 403) throw new Error("La llave de GitHub no tiene permiso para escribir en el repositorio.");
  if (!r.ok && r.status !== 404) throw new Error("GitHub " + r.status + ": " + (data.message || ""));
  return r.status === 404 ? null : data;
}

// Lo que se guarda desde el panel NO vuelve a publicar la web en Netlify ([skip netlify]),
// así no se gastan créditos. La web lee los datos directo de GitHub y las fotos/videos
// nuevos se sirven desde jsDelivr, fijados al commit donde se subieron.
const cdn = (res, ruta) => res?.commit?.sha ? "https://cdn.jsdelivr.net/gh/" + REPO + "@" + res.commit.sha + "/" + ruta : ruta;

async function guardar(path, base64, mensaje) {
  const actual = await gh(path);
  return gh(path, {
    method: "PUT",
    body: JSON.stringify({ message: mensaje, content: base64, branch: BRANCH, ...(actual ? { sha: actual.sha } : {}) }),
  });
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  let b;
  try { b = await req.json(); } catch { return json({ error: "Pedido inválido" }, 400); }

  if (!claveOk(b.clave)) {
    await new Promise((r) => setTimeout(r, 1200)); // frena intentos al azar
    return json({ error: "Contraseña incorrecta" }, 401);
  }
  if (!process.env.GITHUB_TOKEN) return json({ error: "Falta configurar el permiso de GitHub en Netlify" }, 500);

  try {
    if (b.accion === "entrar") return json({ ok: true });

    if (b.accion === "leer") {
      const out = {};
      for (const f of ARCHIVOS) {
        const d = await gh(f);
        out[f] = JSON.parse(Buffer.from(d.content, "base64").toString("utf8"));
      }
      return json(out);
    }

    if (b.accion === "guardar") {
      if (!ARCHIVOS.has(b.archivo)) return json({ error: "Archivo no permitido" }, 400);
      const datos = b.datos;
      const okForma = b.archivo === "productos.json" ? Array.isArray(datos?.productos)
        : b.archivo === "precios.json" ? Array.isArray(datos?.grupos)
        : Array.isArray(datos?.textos) && Array.isArray(datos?.inicio?.orden);
      if (!okForma) return json({ error: "Los datos no tienen la forma esperada" }, 400);
      const texto = JSON.stringify(datos, null, 1) + "\n";
      await guardar(b.archivo, Buffer.from(texto, "utf8").toString("base64"), "Panel: cambios en " + b.archivo + " [skip netlify]");
      return json({ ok: true });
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
    return json({ error: "No se pudo guardar. " + e.message }, 502);
  }
};

export const config = { path: "/api/editar" };
