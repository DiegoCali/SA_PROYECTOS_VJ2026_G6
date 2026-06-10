CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- usuario_id es referencia lógica al auth-service (sin FK real de base de datos)
CREATE TABLE
  IF NOT EXISTS planes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    nombre VARCHAR(50) NOT NULL,
    descripcion TEXT,
    precio_monto NUMERIC(10, 2) NOT NULL,
    codigo_moneda CHAR(3) NOT NULL DEFAULT 'USD',
    max_perfiles INTEGER NOT NULL,
    calidad_video VARCHAR(20) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE
  );

CREATE TABLE
  IF NOT EXISTS suscripciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    usuario_id UUID NOT NULL,
    plan_id UUID NOT NULL REFERENCES planes (id),
    estado VARCHAR(30) NOT NULL DEFAULT 'activa' CHECK (
      estado IN (
        'activa',
        'cancelada',
        'vencida',
        'pendiente_cancelacion'
      )
    ),
    iniciado_en TIMESTAMPTZ NOT NULL DEFAULT NOW (),
    finalizado_en TIMESTAMPTZ,
    proximo_cobro_en TIMESTAMPTZ,
    plan_pendiente_id UUID REFERENCES planes (id)
  );

ALTER TABLE suscripciones
ADD COLUMN IF NOT EXISTS plan_pendiente_id UUID REFERENCES planes (id);

CREATE TABLE
  IF NOT EXISTS pagos_suscripcion (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    suscripcion_id UUID NOT NULL REFERENCES suscripciones (id),
    monto NUMERIC(10, 2) NOT NULL,
    codigo_moneda CHAR(3) NOT NULL,
    tipo_cambio NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
    tarjeta_ultimos_4 CHAR(4),
    titular_tarjeta VARCHAR(100),
    pagado_en TIMESTAMPTZ NOT NULL DEFAULT NOW (),
    estado VARCHAR(20) NOT NULL DEFAULT 'exitoso' CHECK (estado IN ('exitoso', 'fallido', 'reembolsado'))
  );

INSERT INTO
  planes (
    nombre,
    descripcion,
    precio_monto,
    codigo_moneda,
    max_perfiles,
    calidad_video
  )
VALUES
  (
    'Basico',
    'Acceso a contenido en definicion estandar para 1 perfil.',
    59.99,
    'USD',
    1,
    'SD'
  ),
  (
    'Estandar',
    'Acceso a contenido en alta definicion para hasta 3 perfiles.',
    99.99,
    'USD',
    3,
    'HD'
  ),
  (
    'Premium',
    'Acceso a contenido en 4K para hasta 5 perfiles.',
    149.99,
    'USD',
    5,
    '4K'
  ) ON CONFLICT DO NOTHING;

-- ============================================================
-- TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION trg_validar_plan_activo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM planes WHERE id = NEW.plan_id AND activo = TRUE
    ) THEN
        RAISE EXCEPTION 'El plan seleccionado no está activo';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_plan_activo ON suscripciones;
CREATE TRIGGER trg_validar_plan_activo
BEFORE INSERT ON suscripciones
FOR EACH ROW
EXECUTE FUNCTION trg_validar_plan_activo();

CREATE OR REPLACE FUNCTION trg_calcular_proximo_cobro()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.estado = 'activa' AND NEW.proximo_cobro_en IS NULL THEN
            NEW.proximo_cobro_en = NEW.iniciado_en + INTERVAL '30 days';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_calcular_proximo_cobro ON suscripciones;
CREATE TRIGGER trg_calcular_proximo_cobro
BEFORE INSERT ON suscripciones
FOR EACH ROW
EXECUTE FUNCTION trg_calcular_proximo_cobro();

CREATE OR REPLACE FUNCTION trg_auditar_cambio_estado_suscripcion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.estado IS DISTINCT FROM NEW.estado THEN
        IF NEW.estado = 'cancelada' OR NEW.estado = 'vencida' THEN
            NEW.finalizado_en = NOW();
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auditar_cambio_estado_suscripcion ON suscripciones;
CREATE TRIGGER trg_auditar_cambio_estado_suscripcion
BEFORE UPDATE OF estado ON suscripciones
FOR EACH ROW
EXECUTE FUNCTION trg_auditar_cambio_estado_suscripcion();

-- ============================================================
-- PROCEDIMIENTOS
-- ============================================================

CREATE OR REPLACE FUNCTION activar_suscripcion(
    p_usuario_id UUID,
    p_plan_id UUID,
    p_tarjeta_ultimos_4 CHAR DEFAULT NULL,
    p_titular_tarjeta VARCHAR DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_suscripcion_id UUID;
    v_monto NUMERIC(10, 2);
    v_codigo_moneda CHAR(3);
BEGIN
    INSERT INTO suscripciones (usuario_id, plan_id, estado, iniciado_en)
    VALUES (p_usuario_id, p_plan_id, 'activa', NOW())
    RETURNING id INTO v_suscripcion_id;

    SELECT precio_monto, codigo_moneda INTO v_monto, v_codigo_moneda
    FROM planes WHERE id = p_plan_id;

    INSERT INTO pagos_suscripcion (
        suscripcion_id, monto, codigo_moneda,
        tarjeta_ultimos_4, titular_tarjeta, estado
    ) VALUES (
        v_suscripcion_id, v_monto, v_codigo_moneda,
        p_tarjeta_ultimos_4, p_titular_tarjeta, 'exitoso'
    );

    RETURN v_suscripcion_id;
END;
$$;

CREATE OR REPLACE FUNCTION cancelar_suscripcion(
    p_suscripcion_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE suscripciones
    SET estado = 'cancelada',
        plan_pendiente_id = NULL
    WHERE id = p_suscripcion_id
      AND estado IN ('activa', 'pendiente_cancelacion');
END;
$$;

CREATE OR REPLACE FUNCTION registrar_pago_suscripcion(
    p_suscripcion_id UUID,
    p_monto NUMERIC,
    p_codigo_moneda CHAR DEFAULT 'USD',
    p_tipo_cambio NUMERIC DEFAULT 1.000000,
    p_tarjeta_ultimos_4 CHAR DEFAULT NULL,
    p_titular_tarjeta VARCHAR DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_pago_id UUID;
BEGIN
    INSERT INTO pagos_suscripcion (
        suscripcion_id, monto, codigo_moneda, tipo_cambio,
        tarjeta_ultimos_4, titular_tarjeta, estado
    ) VALUES (
        p_suscripcion_id, p_monto, p_codigo_moneda, p_tipo_cambio,
        p_tarjeta_ultimos_4, p_titular_tarjeta, 'exitoso'
    )
    RETURNING id INTO v_pago_id;

    UPDATE suscripciones
    SET proximo_cobro_en = NOW() + INTERVAL '30 days'
    WHERE id = p_suscripcion_id;

    RETURN v_pago_id;
END;
$$;

CREATE OR REPLACE FUNCTION obtener_suscripcion_activa_usuario(
    p_usuario_id UUID
)
RETURNS TABLE(
    id UUID,
    plan_nombre VARCHAR,
    precio_monto NUMERIC,
    codigo_moneda CHAR,
    max_perfiles INTEGER,
    calidad_video VARCHAR,
    iniciado_en TIMESTAMPTZ,
    proximo_cobro_en TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        s.id, p.nombre, p.precio_monto, p.codigo_moneda,
        p.max_perfiles, p.calidad_video,
        s.iniciado_en, s.proximo_cobro_en
    FROM suscripciones s
    JOIN planes p ON p.id = s.plan_id
    WHERE s.usuario_id = p_usuario_id
      AND s.estado = 'activa'
    ORDER BY s.iniciado_en DESC
    LIMIT 1;
END;
$$;

-- ============================================================
-- VIEWS
-- ============================================================

CREATE OR REPLACE VIEW vw_suscripciones_activas AS
SELECT
    s.id AS suscripcion_id,
    s.usuario_id,
    p.nombre AS plan_nombre,
    p.descripcion AS plan_descripcion,
    p.precio_monto,
    p.codigo_moneda,
    p.max_perfiles,
    p.calidad_video,
    s.iniciado_en,
    s.proximo_cobro_en,
    s.estado
FROM suscripciones s
JOIN planes p ON p.id = s.plan_id
WHERE s.estado = 'activa';

CREATE OR REPLACE VIEW vw_resumen_pagos AS
SELECT
    s.usuario_id,
    s.id AS suscripcion_id,
    p.nombre AS plan_nombre,
    COUNT(ps.id) AS total_pagos,
    SUM(ps.monto) AS total_pagado,
    ps.codigo_moneda,
    MAX(ps.pagado_en) AS ultimo_pago
FROM pagos_suscripcion ps
JOIN suscripciones s ON s.id = ps.suscripcion_id
JOIN planes p ON p.id = s.plan_id
WHERE ps.estado = 'exitoso'
GROUP BY s.usuario_id, s.id, p.nombre, ps.codigo_moneda;

CREATE OR REPLACE VIEW vw_planes_estadisticas AS
SELECT
    p.id AS plan_id,
    p.nombre,
    p.precio_monto,
    p.max_perfiles,
    p.calidad_video,
    p.activo,
    COUNT(DISTINCT s.id) AS total_suscripciones,
    COUNT(DISTINCT s.id) FILTER (WHERE s.estado = 'activa') AS suscripciones_activas,
    COALESCE(SUM(ps.monto) FILTER (WHERE ps.estado = 'exitoso'), 0) AS ingresos_totales
FROM planes p
LEFT JOIN suscripciones s ON s.plan_id = p.id
LEFT JOIN pagos_suscripcion ps ON ps.suscripcion_id = s.id
GROUP BY p.id, p.nombre, p.precio_monto, p.max_perfiles, p.calidad_video, p.activo;
