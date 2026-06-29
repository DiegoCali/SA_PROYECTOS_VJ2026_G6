CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- usuario_id es referencia lógica al auth-service (sin FK real de base de datos)
CREATE TABLE
  IF NOT EXISTS planes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    nombre VARCHAR(50) NOT NULL UNIQUE,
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

CREATE TABLE
  IF NOT EXISTS auditoria_suscripciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    suscripcion_id UUID NOT NULL REFERENCES suscripciones (id) ON DELETE CASCADE,
    usuario_id UUID NOT NULL,
    usuario_admin_id UUID NULL,
    accion VARCHAR(30) NOT NULL CHECK (
      accion IN ('CREATE', 'CHANGE_PLAN', 'CANCEL', 'EXPIRE', 'REACTIVATE')
    ),
    estado_anterior VARCHAR(30) NULL,
    estado_nuevo VARCHAR(30) NULL,
    detalle JSONB NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW ()
  );

CREATE TABLE
  IF NOT EXISTS auditoria_transaccional_suscripciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid (),
    tabla_afectada VARCHAR(100) NOT NULL,
    usuario_responsable_id UUID NULL,
    accion VARCHAR(10) NOT NULL CHECK (accion IN ('INSERT', 'UPDATE')),
    estado_anterior JSONB NULL,
    estado_nuevo JSONB NULL,
    auditado_en TIMESTAMPTZ NOT NULL DEFAULT NOW ()
  );

CREATE INDEX IF NOT EXISTS idx_auditoria_suscripciones_suscripcion_id
  ON auditoria_suscripciones (suscripcion_id);

CREATE INDEX IF NOT EXISTS idx_auditoria_suscripciones_usuario_id
  ON auditoria_suscripciones (usuario_id);

CREATE INDEX IF NOT EXISTS idx_auditoria_suscripciones_creado_en
  ON auditoria_suscripciones (creado_en DESC);

CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_suscripciones_tabla
  ON auditoria_transaccional_suscripciones (tabla_afectada, auditado_en DESC);

CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_suscripciones_usuario
  ON auditoria_transaccional_suscripciones (usuario_responsable_id, auditado_en DESC);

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
  ) ON CONFLICT (nombre) DO NOTHING;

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

CREATE OR REPLACE FUNCTION trg_registrar_auditoria_suscripcion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_usuario_admin_id UUID;
    v_accion VARCHAR(30);
BEGIN
    BEGIN
        v_usuario_admin_id := NULLIF(current_setting('app.user_id', true), '')::UUID;
    EXCEPTION WHEN others THEN
        v_usuario_admin_id := NULL;
    END;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO auditoria_suscripciones (
            suscripcion_id,
            usuario_id,
            usuario_admin_id,
            accion,
            estado_anterior,
            estado_nuevo,
            detalle
        ) VALUES (
            NEW.id,
            NEW.usuario_id,
            v_usuario_admin_id,
            'CREATE',
            NULL,
            NEW.estado,
            jsonb_build_object(
                'plan_id', NEW.plan_id,
                'plan_nombre', (SELECT nombre FROM planes WHERE id = NEW.plan_id),
                'plan_pendiente_id', NEW.plan_pendiente_id,
                'plan_pendiente_nombre', (SELECT nombre FROM planes WHERE id = NEW.plan_pendiente_id),
                'proximo_cobro_en', NEW.proximo_cobro_en
            )
        );

        RETURN NEW;
    END IF;

    v_accion := CASE
        WHEN OLD.plan_id IS DISTINCT FROM NEW.plan_id OR OLD.plan_pendiente_id IS DISTINCT FROM NEW.plan_pendiente_id THEN 'CHANGE_PLAN'
        WHEN OLD.estado IS DISTINCT FROM NEW.estado AND NEW.estado = 'cancelada' THEN 'CANCEL'
        WHEN OLD.estado IS DISTINCT FROM NEW.estado AND NEW.estado = 'vencida' THEN 'EXPIRE'
        WHEN OLD.estado IS DISTINCT FROM NEW.estado AND NEW.estado = 'activa' AND OLD.estado <> 'activa' THEN 'REACTIVATE'
        ELSE NULL
    END;

    IF v_accion IS NOT NULL THEN
        INSERT INTO auditoria_suscripciones (
            suscripcion_id,
            usuario_id,
            usuario_admin_id,
            accion,
            estado_anterior,
            estado_nuevo,
            detalle
        ) VALUES (
            NEW.id,
            NEW.usuario_id,
            v_usuario_admin_id,
            v_accion,
            OLD.estado,
            NEW.estado,
            jsonb_build_object(
                'plan_id_anterior', OLD.plan_id,
                'plan_nombre_anterior', (SELECT nombre FROM planes WHERE id = OLD.plan_id),
                'plan_id_nuevo', NEW.plan_id,
                'plan_nombre_nuevo', (SELECT nombre FROM planes WHERE id = NEW.plan_id),
                'plan_pendiente_id_anterior', OLD.plan_pendiente_id,
                'plan_pendiente_id_nuevo', NEW.plan_pendiente_id,
                'proximo_cobro_en', NEW.proximo_cobro_en,
                'finalizado_en', NEW.finalizado_en
            )
        );
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION trg_registrar_auditoria_transaccional_suscripciones()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_usuario_responsable_text TEXT;
    v_estado_anterior JSONB;
    v_estado_nuevo JSONB;
    v_suscripcion_id UUID;
BEGIN
    v_estado_anterior := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END;
    v_estado_nuevo := to_jsonb(NEW);

    BEGIN
        v_usuario_responsable_text := NULLIF(current_setting('app.user_id', true), '');
    EXCEPTION WHEN others THEN
        v_usuario_responsable_text := NULL;
    END;

    IF v_usuario_responsable_text IS NULL THEN
        v_usuario_responsable_text := COALESCE(
            v_estado_nuevo ->> 'usuario_id',
            v_estado_anterior ->> 'usuario_id'
        );
    END IF;

    IF v_usuario_responsable_text IS NULL THEN
        BEGIN
            v_suscripcion_id := COALESCE(
                NULLIF(v_estado_nuevo ->> 'suscripcion_id', '')::UUID,
                NULLIF(v_estado_anterior ->> 'suscripcion_id', '')::UUID
            );
        EXCEPTION WHEN others THEN
            v_suscripcion_id := NULL;
        END;

        IF v_suscripcion_id IS NOT NULL THEN
            SELECT usuario_id::TEXT
            INTO v_usuario_responsable_text
            FROM suscripciones
            WHERE id = v_suscripcion_id;
        END IF;
    END IF;

    INSERT INTO auditoria_transaccional_suscripciones (
        tabla_afectada,
        usuario_responsable_id,
        accion,
        estado_anterior,
        estado_nuevo
    ) VALUES (
        TG_TABLE_NAME,
        CASE
            WHEN v_usuario_responsable_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
                THEN v_usuario_responsable_text::UUID
            ELSE NULL
        END,
        TG_OP,
        v_estado_anterior,
        v_estado_nuevo
    );

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auditar_cambio_estado_suscripcion ON suscripciones;
CREATE TRIGGER trg_auditar_cambio_estado_suscripcion
BEFORE UPDATE OF estado ON suscripciones
FOR EACH ROW
EXECUTE FUNCTION trg_auditar_cambio_estado_suscripcion();

DROP TRIGGER IF EXISTS trg_registrar_auditoria_suscripcion ON suscripciones;
CREATE TRIGGER trg_registrar_auditoria_suscripcion
AFTER INSERT OR UPDATE OF estado, plan_id, plan_pendiente_id ON suscripciones
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_suscripcion();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_planes ON planes;
CREATE TRIGGER trg_auditoria_transaccional_planes
AFTER INSERT OR UPDATE ON planes
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_suscripciones();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_suscripciones ON suscripciones;
CREATE TRIGGER trg_auditoria_transaccional_suscripciones
AFTER INSERT OR UPDATE ON suscripciones
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_suscripciones();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_pagos_suscripcion ON pagos_suscripcion;
CREATE TRIGGER trg_auditoria_transaccional_pagos_suscripcion
AFTER INSERT OR UPDATE ON pagos_suscripcion
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_suscripciones();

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
