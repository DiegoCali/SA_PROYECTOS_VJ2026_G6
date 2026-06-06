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

CREATE OR REPLACE FUNCTION fn_normalizar_uuid_notificacion(p_usuario_id TEXT)
RETURNS UUID AS $$
BEGIN
  IF p_usuario_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
    RETURN p_usuario_id::UUID;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION fn_registrar_notificacion_correo(
  p_usuario_id TEXT,
  p_tipo_notificacion VARCHAR,
  p_correo_destino VARCHAR,
  p_asunto VARCHAR,
  p_estado VARCHAR,
  p_error_mensaje TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO notificaciones_correo
    (usuario_id, tipo_notificacion, correo_destino, asunto, estado, error_mensaje)
  VALUES
    (
      fn_normalizar_uuid_notificacion(p_usuario_id),
      p_tipo_notificacion,
      p_correo_destino,
      p_asunto,
      p_estado,
      p_error_mensaje
    )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION fn_set_enviado_en_notificacion_correo()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.estado = 'ENVIADO' AND (OLD.estado IS DISTINCT FROM NEW.estado OR NEW.enviado_en IS NULL) THEN
    NEW.enviado_en = NOW();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_enviado_en_notificacion_correo ON notificaciones_correo;

CREATE TRIGGER trg_set_enviado_en_notificacion_correo
BEFORE UPDATE OF estado ON notificaciones_correo
FOR EACH ROW
EXECUTE FUNCTION fn_set_enviado_en_notificacion_correo();

CREATE OR REPLACE FUNCTION fn_actualizar_estado_notificacion_correo(
  p_id UUID,
  p_estado VARCHAR,
  p_error_mensaje TEXT DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
  UPDATE notificaciones_correo
  SET estado = p_estado,
      error_mensaje = p_error_mensaje
  WHERE id = p_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE VIEW vw_notificaciones_correo_resumen AS
SELECT
  tipo_notificacion,
  estado,
  COUNT(*)::INTEGER AS total,
  MAX(create_at) AS ultimo_intento
FROM notificaciones_correo
GROUP BY tipo_notificacion, estado;
