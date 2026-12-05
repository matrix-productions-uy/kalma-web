-- Base de datos del contador de visitas de Kalma (Cloudflare D1)
CREATE TABLE IF NOT EXISTS vistas (
  id INTEGER PRIMARY KEY,
  ts INTEGER NOT NULL,          -- hora (ms)
  dia TEXT NOT NULL,            -- día en hora de Uruguay, AAAA-MM-DD
  vista TEXT NOT NULL,          -- una página abierta (si la persona vuelve a la pestaña llegan más filas con la misma vista)
  n INTEGER NOT NULL,           -- 0 = primera fila de esa vista
  visitante TEXT NOT NULL,      -- número al azar guardado en el navegador (anónimo)
  sesion TEXT NOT NULL,         -- una visita = una sesión del navegador
  pagina TEXT NOT NULL,
  producto TEXT,
  origen TEXT,
  disp TEXT,                    -- celular / compu
  ms INTEGER NOT NULL DEFAULT 0,
  scroll INTEGER NOT NULL DEFAULT 0,
  secciones TEXT                -- {"carrusel": ms, ...}
);
CREATE INDEX IF NOT EXISTS vistas_ts ON vistas(ts);
CREATE TABLE IF NOT EXISTS eventos (
  id INTEGER PRIMARY KEY,
  ts INTEGER NOT NULL,
  dia TEXT NOT NULL,
  sesion TEXT NOT NULL,
  pagina TEXT NOT NULL,
  producto TEXT,
  tipo TEXT NOT NULL,
  detalle TEXT
);
CREATE INDEX IF NOT EXISTS eventos_ts ON eventos(ts);
CREATE TABLE IF NOT EXISTS actividad (
  id INTEGER PRIMARY KEY,
  ts INTEGER NOT NULL,
  dia TEXT NOT NULL,
  tipo TEXT NOT NULL,           -- entrada, fallo, guardado, foto, video, o el tipo de cambio
  objeto TEXT,
  detalle TEXT
);
CREATE INDEX IF NOT EXISTS actividad_ts ON actividad(ts);
CREATE TABLE IF NOT EXISTS bloqueos (
  ip TEXT PRIMARY KEY,          -- huella de la IP (SHA-256, no la IP en claro)
  fallos INTEGER NOT NULL DEFAULT 0,  -- intentos fallidos seguidos
  hasta INTEGER NOT NULL DEFAULT 0,   -- bloqueada hasta esta hora (ms); 0 = sin bloqueo
  visto INTEGER NOT NULL        -- último fallo (ms); tras 24 h sin fallos se perdona
);
