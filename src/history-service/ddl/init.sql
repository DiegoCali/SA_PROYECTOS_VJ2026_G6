CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS historial_reproduccion (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id       UUID NOT NULL,
    contenido_id    UUID NOT NULL,
    episodio_id     UUID,
    progreso_segundos INTEGER NOT NULL DEFAULT 0,
    duracion_total_segundos INTEGER NOT NULL DEFAULT 0,
    completado      BOOLEAN NOT NULL DEFAULT FALSE,
    ultima_reproduccion_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auditoria_transaccional_historial (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tabla_afectada VARCHAR(100) NOT NULL,
    usuario_responsable_id UUID NULL,
    accion VARCHAR(10) NOT NULL CHECK (accion IN ('INSERT', 'UPDATE')),
    estado_anterior JSONB NULL,
    estado_nuevo JSONB NULL,
    auditado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_historial_reproduccion_progreso
    ON historial_reproduccion (
        perfil_id,
        contenido_id,
        COALESCE(episodio_id, '00000000-0000-0000-0000-000000000000'::uuid)
    );

CREATE INDEX idx_historial_reproduccion_perfil_ultima
    ON historial_reproduccion (perfil_id, ultima_reproduccion_en DESC)
    WHERE completado = FALSE;

CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_historial_tabla
    ON auditoria_transaccional_historial (tabla_afectada, auditado_en DESC);

CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_historial_usuario
    ON auditoria_transaccional_historial (usuario_responsable_id, auditado_en DESC);

-- ============================================================
-- TRIGGERS: created_at / updated_at automáticos
-- ============================================================

CREATE OR REPLACE FUNCTION trg_historial_set_created_at()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.created_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION trg_historial_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION trg_historial_registrar_auditoria_transaccional()
RETURNS TRIGGER AS $$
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

    INSERT INTO auditoria_transaccional_historial (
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
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_historial_created_at ON historial_reproduccion;
CREATE TRIGGER trg_historial_created_at
    BEFORE INSERT ON historial_reproduccion
    FOR EACH ROW EXECUTE FUNCTION trg_historial_set_created_at();

DROP TRIGGER IF EXISTS trg_historial_updated_at ON historial_reproduccion;
CREATE TRIGGER trg_historial_updated_at
    BEFORE UPDATE ON historial_reproduccion
    FOR EACH ROW EXECUTE FUNCTION trg_historial_set_updated_at();

DROP TRIGGER IF EXISTS trg_historial_auditoria_transaccional ON historial_reproduccion;
CREATE TRIGGER trg_historial_auditoria_transaccional
    AFTER INSERT OR UPDATE ON historial_reproduccion
    FOR EACH ROW EXECUTE FUNCTION trg_historial_registrar_auditoria_transaccional();

-- ============================================================
-- PROCEDIMIENTOS: encapsulan la lógica UPSERT y consultas
-- ============================================================

CREATE OR REPLACE FUNCTION upsert_historial_reproduccion(
    p_perfil_id       UUID,
    p_contenido_id    UUID,
    p_episodio_id     UUID DEFAULT NULL,
    p_progreso_segundos INTEGER DEFAULT 0,
    p_completado      BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_id UUID;
BEGIN
    INSERT INTO historial_reproduccion (
        perfil_id, contenido_id, episodio_id,
        progreso_segundos, duracion_total_segundos, completado, ultima_reproduccion_en
    ) VALUES (
        p_perfil_id, p_contenido_id, p_episodio_id,
        p_progreso_segundos, p_progreso_segundos, p_completado, NOW()
    )
    ON CONFLICT (
        perfil_id,
        contenido_id,
        COALESCE(episodio_id, '00000000-0000-0000-0000-000000000000'::uuid)
    )
    DO UPDATE SET
        progreso_segundos        = EXCLUDED.progreso_segundos,
        duracion_total_segundos  = GREATEST(historial_reproduccion.duracion_total_segundos, EXCLUDED.duracion_total_segundos),
        completado               = EXCLUDED.completado,
        ultima_reproduccion_en   = EXCLUDED.ultima_reproduccion_en
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION consultar_progreso(
    p_perfil_id       UUID,
    p_contenido_id    UUID,
    p_episodio_id     UUID DEFAULT NULL
)
RETURNS TABLE(
    id                   UUID,
    progreso_segundos    INTEGER,
    duracion_total_segundos INTEGER,
    completado           BOOLEAN,
    ultima_reproduccion_en TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT h.id, h.progreso_segundos, h.duracion_total_segundos, h.completado, h.ultima_reproduccion_en
    FROM historial_reproduccion h
    WHERE h.perfil_id = p_perfil_id
      AND h.contenido_id = p_contenido_id
      AND COALESCE(h.episodio_id, '00000000-0000-0000-0000-000000000000'::uuid)
          = COALESCE(p_episodio_id, '00000000-0000-0000-0000-000000000000'::uuid);
END;
$$;

CREATE OR REPLACE FUNCTION listar_historial_reciente(
    p_perfil_id       UUID,
    p_limite          INTEGER DEFAULT 5
)
RETURNS TABLE(
    id                   UUID,
    contenido_id         UUID,
    episodio_id          UUID,
    progreso_segundos    INTEGER,
    duracion_total_segundos INTEGER,
    completado           BOOLEAN,
    ultima_reproduccion_en TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT h.id, h.contenido_id, h.episodio_id,
           h.progreso_segundos, h.duracion_total_segundos, h.completado, h.ultima_reproduccion_en
    FROM historial_reproduccion h
    WHERE h.perfil_id = p_perfil_id
    ORDER BY h.ultima_reproduccion_en DESC
    LIMIT p_limite;
END;
$$;

CREATE OR REPLACE FUNCTION marcar_como_completado(
    p_perfil_id       UUID,
    p_contenido_id    UUID,
    p_episodio_id     UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
    v_id UUID;
BEGIN
    SELECT upsert_historial_reproduccion(
        p_perfil_id, p_contenido_id, p_episodio_id, 0, TRUE
    ) INTO v_id;
    RETURN v_id;
END;
$$;

-- Migration: add duracion_total_segundos column if not exists
ALTER TABLE historial_reproduccion ADD COLUMN IF NOT EXISTS duracion_total_segundos INTEGER NOT NULL DEFAULT 0;

-- ============================================================
-- VIEWS
-- ============================================================

CREATE OR REPLACE VIEW vw_historial_por_perfil AS
SELECT
    perfil_id,
    COUNT(*) AS total_reproducciones,
    COUNT(*) FILTER (WHERE completado = TRUE) AS total_completados,
    COUNT(*) FILTER (WHERE completado = FALSE) AS total_en_curso,
    MAX(ultima_reproduccion_en) AS ultima_actividad
FROM historial_reproduccion
GROUP BY perfil_id;

CREATE OR REPLACE VIEW vw_contenido_mas_reproducido AS
SELECT
    contenido_id,
    episodio_id,
    COUNT(*) AS total_reproducciones,
    COUNT(*) FILTER (WHERE completado = TRUE) AS veces_completado,
    AVG(progreso_segundos) AS promedio_progreso,
    MAX(ultima_reproduccion_en) AS ultima_reproduccion
FROM historial_reproduccion
GROUP BY contenido_id, episodio_id
ORDER BY total_reproducciones DESC;

CREATE OR REPLACE VIEW vw_progreso_global_contenido AS
SELECT
    contenido_id,
    COUNT(DISTINCT perfil_id) AS total_perfiles_vieron,
    COUNT(*) FILTER (WHERE completado = TRUE) AS total_completados,
    ROUND(
        COUNT(*) FILTER (WHERE completado = TRUE)::numeric / NULLIF(COUNT(*), 0)::numeric * 100, 2
    ) AS porcentaje_completado
FROM historial_reproduccion
GROUP BY contenido_id;
