# Kalma Artesanías · sitio web

Sitio catálogo para **Kalma Artesanías**, un emprendimiento de velas, jabones, yeso y souvenirs hechos a mano en Las Piedras, Canelones (Uruguay).

**En vivo:** https://kalma-artesanias.netlify.app

## Qué hace
- Catálogo por secciones (souvenirs, velas y aromas, jabones y yeso) con filtro por evento.
- Ficha de producto con opciones (color, aroma, cantidad, texto de tarjeta) que arma el pedido y lo abre en **WhatsApp** listo para enviar.
- Lista de precios completa (118 productos) con enlace directo a WhatsApp por producto.
- Buscador sin acentos, carrusel automático, video promocional y diseño mobile-first con los colores de la marca.
- **Panel de edición propio** (`/editar`) con contraseña: las dueñas cambian productos, precios, fotos, textos de todas las páginas, el video de portada y el orden del inicio desde el celular, sin cuentas ni código. Una función de Netlify valida la contraseña y guarda los cambios en este repositorio, lo que publica la web sola.
- Datos estructurados (schema.org) para Google.

## Tecnología
HTML, CSS y JavaScript sin frameworks ni build, más una función serverless de Netlify para el panel. Los datos viven en `productos.json` y `precios.json`. Hosting en Netlify con deploy automático desde este repositorio.

## Estructura
```
index.html, souvenirs.html, velas.html, jabones-yeso.html, producto.html,
buscar.html, precios.html, como-comprar.html, sobre-kalma.html
app.js          lógica compartida (menú, catálogo, ficha, buscador, precios)
style.css       estilos
productos.json  catálogo
precios.json    lista de precios
pagina.json     textos, fotos, video y orden del inicio (editable desde el panel)
editar.html/.js panel de edición
netlify/functions/editar.mjs  guarda los cambios del panel en GitHub
img/, video/    fotos y video
```

## Créditos
Diseño y desarrollo: **Matrix Productions** (Uruguay). Fotos, marca y contenido: © Kalma Artesanías, usados con permiso.

## Guardar sin gastar créditos de Netlify

Lo que se guarda desde el panel no vuelve a publicar la web: esos cambios se suben a GitHub
marcados para que Netlify no los publique. La web lee `productos.json`, `precios.json` y
`pagina.json` directo de GitHub (raw.githubusercontent.com, tarda hasta ~5 minutos en verse),
y las fotos y videos nuevos se muestran desde jsDelivr. Netlify solo publica cuando se cambia
el diseño o el código.

## Configuración del panel
El panel `/editar` necesita estas variables de entorno en Netlify (Keys and secrets), marcadas como secretas:
- `KALMA_PASSWORD`: contraseña de las dueñas para entrar al panel.
- `GITHUB_APP_ID`: App ID de la GitHub App del panel, instalada solo en este repositorio con permiso *Contents: Read and write*.
- `GITHUB_APP_KEY`: contenido completo de la clave privada `.pem` de esa app. No vence.
- `GITHUB_TOKEN` (anterior): token personal que se usa solo si faltan las dos de arriba.

Después de cambiar cualquiera, hay que volver a publicar el sitio.

## Estilo y código desde jsDelivr
Para que Netlify entregue un solo archivo por página (el HTML), `style.css` y `app.js` se cargan
desde jsDelivr fijados a un commit (`@<sha>` en el `<head>` y al final de cada página). Si jsDelivr
falla, cada página vuelve sola a los archivos de Netlify. **Al cambiar `app.js` o `style.css`:**
primero se sube ese cambio, y después se actualiza el `@<sha>` en todas las páginas con el commit nuevo.

## Fotos livianas
Cada foto de `img/p/` tiene dos versiones WebP: `X.webp` (lado mayor 1200 px, para la ficha y el carrusel)
y `X.s.webp` (lado menor 600 px, para tarjetas y miniaturas), fijadas en `VAR` dentro de `app.js` y `editar.js`.
Las fotos que sube el panel se guardan ya en las dos versiones (`img/p/k_….webp` y `.s.webp`, en JPG si el
navegador no sabe crear WebP, como Safari). Si falta una versión, la web muestra la foto original.

## Contador de visitas
`contador/` es un Worker de Cloudflare (cuenta gratis) con una base D1: la web le manda, de forma anónima,
qué páginas y secciones se vieron, cuánto tiempo y qué botones se tocaron; el panel también le anota entradas y
cambios. El panel muestra todo en la pestaña **Estadísticas**. Nada de esto pasa por Netlify, salvo la consulta del panel.
Configuración: en Cloudflare, el Worker `kalma-contador` con la base enlazada como `DB` (crea sus tablas solo). No usa claves propias: para anotar y mostrar datos le pregunta al panel si la contraseña es correcta. La función del panel usa la dirección del Worker (se puede cambiar con `STATS_URL` en Netlify).
Las visitas desde un navegador donde se entró al panel no se cuentan.

### Bloqueo por fuerza bruta (panel)
Cada contraseña equivocada tarda 1,2 s a propósito. Además, el contador lleva por IP los fallos seguidos: a los **10 intentos fallidos** empieza una espera de **10 s que se duplica** cada vez (20, 40, 80…, tope 24 h). Durante la espera no se puede probar, ni con la contraseña correcta. Un login correcto borra los fallos de esa IP, y si no hubo fallos en 24 h se perdona sola. Se guarda una **huella** de la IP (SHA-256), no la IP en claro, así el bloqueo aguanta aunque limpien el caché. Endpoints del Worker: `/puerta` (¿bloqueada?), `/fallo` (anota, puede bloquear) y `/limpiar` (perdona, requiere contraseña). Si el Worker está caído, el panel no bloquea (sigue andando igual).

## Disponibilidad, enlaces compartidos y Google

- **Disponibilidad**: cada producto del panel tiene "Disponible / Por encargo / Agotado por ahora" (`estado` en productos.json: vacío, `encargo` o `agotado`). La web muestra la etiqueta en la tarjeta y la ficha, y si está agotado el botón pasa a "Consultar por WhatsApp".
- **Vista previa al compartir** (WhatsApp, Instagram, Facebook): imágenes 1200x630 en `img/og/`, servidas desde jsDelivr fijadas al commit que las agregó. Las fichas de producto comparten la imagen general (los robots de vista previa no ejecutan JavaScript).
- **Google**: `robots.txt` y `sitemap.xml` (estático: si se agregan muchos productos nuevos, regenerarlo). Cada ficha agrega sus datos de producto (schema.org Product) con precio cuando empieza con "$número".
- **Video**: el video original del inicio se reemplaza por `video/kalma-promo-liviano.mp4` (229 KB). Si suben otro video desde el panel, se usa ese.
