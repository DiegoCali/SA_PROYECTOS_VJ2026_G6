CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS notificaciones_correo (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NULL,
  tipo_notificacion VARCHAR(50) NOT NULL,
  correo_destino VARCHAR(255) NOT NULL,
  asunto VARCHAR(255) NOT NULL,
  estado VARCHAR(20) NOT NULL CHECK (estado IN ('PENDIENTE', 'ENVIADO', 'FALLIDO')),
  error_mensaje TEXT NULL,
  enviado_en TIMESTAMP NULL,
  create_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notificaciones_correo_usuario
  ON notificaciones_correo (usuario_id);

CREATE INDEX IF NOT EXISTS idx_notificaciones_correo_estado
  ON notificaciones_correo (estado);

CREATE OR REPLACE VIEW vw_notificaciones_correo_resumen AS
SELECT
  tipo_notificacion,
  estado,
  COUNT(*)::INTEGER AS total,
  MAX(create_at) AS ultimo_intento
FROM notificaciones_correo
GROUP BY tipo_notificacion, estado;
