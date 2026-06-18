CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS calificaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id UUID NOT NULL,
    contenido_id VARCHAR(64) NOT NULL,
    tipo_calificacion VARCHAR(20) NOT NULL DEFAULT 'ESTRELLAS',
    estrellas INTEGER NULL,
    recomendado BOOLEAN NULL,
    create_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    update_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_calificaciones_tipo CHECK (tipo_calificacion IN ('ESTRELLAS', 'RECOMENDACION', 'MIXTA')),
    CONSTRAINT chk_calificaciones_estrellas CHECK (estrellas IS NULL OR estrellas BETWEEN 1 AND 5),
    CONSTRAINT chk_calificaciones_payload CHECK (estrellas IS NOT NULL OR recomendado IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS auditoria_transaccional_calificaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tabla_afectada VARCHAR(100) NOT NULL,
    usuario_responsable_id UUID NULL,
    accion VARCHAR(10) NOT NULL CHECK (accion IN ('INSERT', 'UPDATE')),
    estado_anterior JSONB NULL,
    estado_nuevo JSONB NULL,
    auditado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'uq_calificaciones_perfil_contenido'
    ) AND NOT EXISTS (
        SELECT 1
        FROM pg_class
        WHERE relname = 'uq_calificaciones_perfil_contenido'
    ) THEN
        ALTER TABLE calificaciones
            ADD CONSTRAINT uq_calificaciones_perfil_contenido UNIQUE (perfil_id, contenido_id);
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_calificaciones_contenido_id
    ON calificaciones (contenido_id);

CREATE INDEX IF NOT EXISTS idx_calificaciones_perfil_id
    ON calificaciones (perfil_id);

CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_calificaciones_tabla
    ON auditoria_transaccional_calificaciones (tabla_afectada, auditado_en DESC);

CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_calificaciones_usuario
    ON auditoria_transaccional_calificaciones (usuario_responsable_id, auditado_en DESC);

CREATE OR REPLACE FUNCTION resolver_tipo_calificacion(
    p_estrellas INTEGER,
    p_recomendado BOOLEAN
) RETURNS VARCHAR(20)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_estrellas IS NOT NULL AND p_recomendado IS NOT NULL THEN
        RETURN 'MIXTA';
    ELSIF p_estrellas IS NOT NULL THEN
        RETURN 'ESTRELLAS';
    ELSIF p_recomendado IS NOT NULL THEN
        RETURN 'RECOMENDACION';
    END IF;

    RAISE EXCEPTION 'Se requiere al menos estrellas o recomendado';
END;
$$;

CREATE OR REPLACE FUNCTION trg_calificaciones_set_metadata()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.tipo_calificacion = resolver_tipo_calificacion(NEW.estrellas, NEW.recomendado);

    IF TG_OP = 'INSERT' THEN
        NEW.create_at = NOW();
    END IF;

    NEW.update_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION trg_calificaciones_registrar_auditoria_transaccional()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_usuario_responsable_text TEXT;
    v_estado_anterior JSONB;
    v_estado_nuevo JSONB;
BEGIN
    v_estado_anterior := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END;
    v_estado_nuevo := to_jsonb(NEW);

    BEGIN
        v_usuario_responsable_text := NULLIF(current_setting('app.user_id', true), '');
    EXCEPTION WHEN others THEN
        v_usuario_responsable_text := NULL;
    END;

    IF v_usuario_responsable_text IS NULL THEN
        v_usuario_responsable_text := COALESCE(v_estado_nuevo ->> 'perfil_id', v_estado_anterior ->> 'perfil_id');
    END IF;

    INSERT INTO auditoria_transaccional_calificaciones (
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

DROP TRIGGER IF EXISTS trg_calificaciones_set_metadata ON calificaciones;
CREATE TRIGGER trg_calificaciones_set_metadata
BEFORE INSERT OR UPDATE ON calificaciones
FOR EACH ROW
EXECUTE FUNCTION trg_calificaciones_set_metadata();

DROP TRIGGER IF EXISTS trg_calificaciones_auditoria_transaccional ON calificaciones;
CREATE TRIGGER trg_calificaciones_auditoria_transaccional
AFTER INSERT OR UPDATE ON calificaciones
FOR EACH ROW
EXECUTE FUNCTION trg_calificaciones_registrar_auditoria_transaccional();

CREATE OR REPLACE FUNCTION calcular_promedio_estrellas(p_contenido_id VARCHAR)
RETURNS NUMERIC(5,2)
LANGUAGE sql
STABLE
AS $$
    SELECT COALESCE(ROUND(AVG(estrellas)::numeric, 2), 0)
    FROM calificaciones
    WHERE contenido_id = p_contenido_id
      AND estrellas IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION calcular_porcentaje_recomendacion(p_contenido_id VARCHAR)
RETURNS NUMERIC(5,2)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_thumb_total INTEGER;
    v_thumb_up INTEGER;
    v_average_stars NUMERIC(5,2);
BEGIN
    SELECT COUNT(*), COUNT(*) FILTER (WHERE recomendado = TRUE)
    INTO v_thumb_total, v_thumb_up
    FROM calificaciones
    WHERE contenido_id = p_contenido_id
      AND recomendado IS NOT NULL;

    IF v_thumb_total > 0 THEN
        RETURN ROUND((v_thumb_up::numeric / v_thumb_total::numeric) * 100, 2);
    END IF;

    v_average_stars := calcular_promedio_estrellas(p_contenido_id);
    IF v_average_stars > 0 THEN
        RETURN ROUND((v_average_stars / 5.0) * 100, 2);
    END IF;

    RETURN 0;
END;
$$;

CREATE OR REPLACE FUNCTION upsert_calificacion(
    p_perfil_id UUID,
    p_contenido_id VARCHAR,
    p_estrellas INTEGER DEFAULT NULL,
    p_recomendado BOOLEAN DEFAULT NULL
) RETURNS TABLE(
    id UUID,
    perfil_id UUID,
    contenido_id VARCHAR,
    tipo_calificacion VARCHAR,
    estrellas INTEGER,
    recomendado BOOLEAN,
    create_at TIMESTAMPTZ,
    update_at TIMESTAMPTZ
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_estrellas IS NULL AND p_recomendado IS NULL THEN
        RAISE EXCEPTION 'Se requiere al menos estrellas o recomendado';
    END IF;

    RETURN QUERY
    INSERT INTO calificaciones (
        perfil_id,
        contenido_id,
        tipo_calificacion,
        estrellas,
        recomendado
    ) VALUES (
        p_perfil_id,
        p_contenido_id,
        resolver_tipo_calificacion(p_estrellas, p_recomendado),
        p_estrellas,
        p_recomendado
    )
    ON CONFLICT ON CONSTRAINT uq_calificaciones_perfil_contenido
    DO UPDATE SET
        estrellas = EXCLUDED.estrellas,
        recomendado = EXCLUDED.recomendado,
        tipo_calificacion = resolver_tipo_calificacion(EXCLUDED.estrellas, EXCLUDED.recomendado),
        update_at = NOW()
    RETURNING
        calificaciones.id,
        calificaciones.perfil_id,
        calificaciones.contenido_id,
        calificaciones.tipo_calificacion,
        calificaciones.estrellas,
        calificaciones.recomendado,
        calificaciones.create_at,
        calificaciones.update_at;
END;
$$;

CREATE OR REPLACE VIEW vw_resumen_calificaciones AS
SELECT
    contenido_id,
    COUNT(*)::INTEGER AS total_calificaciones,
    COUNT(estrellas)::INTEGER AS total_calificaciones_estrellas,
    COUNT(recomendado)::INTEGER AS total_recomendaciones,
    COUNT(*) FILTER (WHERE recomendado = TRUE)::INTEGER AS total_recomendaciones_positivas,
    COUNT(*) FILTER (WHERE recomendado = FALSE)::INTEGER AS total_recomendaciones_negativas,
    calcular_promedio_estrellas(contenido_id) AS promedio_estrellas,
    calcular_porcentaje_recomendacion(contenido_id) AS porcentaje_recomendacion
FROM calificaciones
GROUP BY contenido_id;
