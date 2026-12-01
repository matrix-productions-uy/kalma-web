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
El panel `/editar` necesita dos variables de entorno en Netlify (Keys and secrets), marcadas como secretas:
- `KALMA_PASSWORD`: contraseña de las dueñas para entrar al panel.
- `GITHUB_TOKEN`: token fine-grained de GitHub con permiso *Contents: Read and write* sobre este repositorio (vence cada año y hay que renovarlo).

Después de cambiar cualquiera de las dos, hay que volver a publicar el sitio.
