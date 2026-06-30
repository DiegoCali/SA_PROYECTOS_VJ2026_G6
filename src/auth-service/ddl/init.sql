CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(120) NOT NULL,
    correo VARCHAR(180) NOT NULL UNIQUE,
    contrasena_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'USER',
    estado VARCHAR(30) NOT NULL DEFAULT 'ACTIVO',
    create_at TIMESTAMP NOT NULL DEFAULT NOW(),
    update_at TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_usuarios_estado CHECK (estado IN ('ACTIVO', 'INACTIVO', 'BLOQUEADO')),
    CONSTRAINT chk_usuarios_rol CHECK (rol IN ('USER', 'ADMIN'))
);

ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS rol VARCHAR(20) NOT NULL DEFAULT 'USER';

ALTER TABLE usuarios
    DROP CONSTRAINT IF EXISTS chk_usuarios_rol;

ALTER TABLE usuarios
    ADD CONSTRAINT chk_usuarios_rol CHECK (rol IN ('USER', 'ADMIN'));

CREATE TABLE IF NOT EXISTS sesiones_usuario (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    hash_token VARCHAR(255) NOT NULL,
    expires_on TIMESTAMP NOT NULL,
    revocado_en TIMESTAMP NULL,
    active_profile_id UUID NULL,
    create_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS perfiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nombre_visible VARCHAR(80) NOT NULL,
    url_avatar VARCHAR(500) NULL,
    nivel_madurez VARCHAR(30) NOT NULL DEFAULT 'GENERAL',
    pin_parental_hash VARCHAR(255) NULL,
    create_at TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_perfiles_nivel_madurez CHECK (nivel_madurez IN ('GENERAL', 'ADOLESCENTE', 'ADULTO'))
);

ALTER TABLE perfiles
    ADD COLUMN IF NOT EXISTS pin_parental_hash VARCHAR(255) NULL;

ALTER TABLE sesiones_usuario
    DROP CONSTRAINT IF EXISTS fk_sesiones_active_profile;

ALTER TABLE sesiones_usuario
    ADD CONSTRAINT fk_sesiones_active_profile
    FOREIGN KEY (active_profile_id) REFERENCES perfiles(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS auditoria_credenciales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    correo_anterior VARCHAR(180) NOT NULL,
    correo_nuevo VARCHAR(180) NOT NULL,
    cambio_contrasena BOOLEAN NOT NULL DEFAULT FALSE,
    cambiado_en TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auditoria_roles_usuario (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_objetivo_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    usuario_admin_id UUID NULL REFERENCES usuarios(id) ON DELETE SET NULL,
    rol_anterior VARCHAR(20) NOT NULL,
    rol_nuevo VARCHAR(20) NOT NULL,
    cambiado_en TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_auditoria_roles_anterior CHECK (rol_anterior IN ('USER', 'ADMIN')),
    CONSTRAINT chk_auditoria_roles_nuevo CHECK (rol_nuevo IN ('USER', 'ADMIN'))
);

CREATE TABLE IF NOT EXISTS auditoria_transaccional_auth (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tabla_afectada VARCHAR(100) NOT NULL,
    usuario_responsable_id UUID NULL,
    accion VARCHAR(10) NOT NULL CHECK (accion IN ('INSERT', 'UPDATE')),
    estado_anterior JSONB NULL,
    estado_nuevo JSONB NULL,
    auditado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sesiones_usuario_id ON sesiones_usuario(usuario_id);
CREATE INDEX IF NOT EXISTS idx_sesiones_hash_token ON sesiones_usuario(hash_token);
CREATE INDEX IF NOT EXISTS idx_perfiles_usuario_id ON perfiles(usuario_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_roles_usuario_objetivo_id ON auditoria_roles_usuario(usuario_objetivo_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_roles_usuario_admin_id ON auditoria_roles_usuario(usuario_admin_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_auth_tabla ON auditoria_transaccional_auth(tabla_afectada, auditado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_auth_usuario ON auditoria_transaccional_auth(usuario_responsable_id, auditado_en DESC);

INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, estado)
VALUES (
    'Administrador Principal',
    'admin123@gmail.com',
    '$2b$12$4lKdDJXb0YTtgZXRXxWD/OLZe2.mPC/1fr8mmgEvaIl5aneH9teTy',
    'ADMIN',
    'ACTIVO'
)
ON CONFLICT (correo) DO NOTHING;

CREATE OR REPLACE FUNCTION contar_perfiles_usuario(p_usuario_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN (SELECT COUNT(*)::INTEGER FROM perfiles WHERE usuario_id = p_usuario_id);
END;
$$;

CREATE OR REPLACE FUNCTION validar_limite_perfiles()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF contar_perfiles_usuario(NEW.usuario_id) >= 5 THEN
        RAISE EXCEPTION 'La cuenta alcanzó el límite máximo de 5 perfiles';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_limite_perfiles ON perfiles;
CREATE TRIGGER trg_validar_limite_perfiles
BEFORE INSERT ON perfiles
FOR EACH ROW
EXECUTE FUNCTION validar_limite_perfiles();

CREATE OR REPLACE FUNCTION auditar_cambio_credenciales()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.correo IS DISTINCT FROM NEW.correo
       OR OLD.contrasena_hash IS DISTINCT FROM NEW.contrasena_hash THEN
        INSERT INTO auditoria_credenciales (
            usuario_id,
            correo_anterior,
            correo_nuevo,
            cambio_contrasena
        ) VALUES (
            OLD.id,
            OLD.correo,
            NEW.correo,
            OLD.contrasena_hash IS DISTINCT FROM NEW.contrasena_hash
        );
    END IF;

    NEW.update_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION auditar_cambio_rol_usuario()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_usuario_admin_id UUID;
BEGIN
    IF OLD.rol IS DISTINCT FROM NEW.rol THEN
        BEGIN
            v_usuario_admin_id := NULLIF(current_setting('app.user_id', true), '')::UUID;
        EXCEPTION WHEN others THEN
            v_usuario_admin_id := NULL;
        END;

        INSERT INTO auditoria_roles_usuario (
            usuario_objetivo_id,
            usuario_admin_id,
            rol_anterior,
            rol_nuevo
        ) VALUES (
            OLD.id,
            v_usuario_admin_id,
            OLD.rol,
            NEW.rol
        );
    END IF;

    NEW.update_at = NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION registrar_auditoria_transaccional_auth()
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

    IF TG_TABLE_NAME = 'perfiles' THEN
        v_estado_anterior := CASE WHEN v_estado_anterior IS NULL THEN NULL ELSE v_estado_anterior - 'pin_parental_hash' END;
        v_estado_nuevo := v_estado_nuevo - 'pin_parental_hash';
    END IF;

    BEGIN
        v_usuario_responsable_text := NULLIF(current_setting('app.user_id', true), '');
    EXCEPTION WHEN others THEN
        v_usuario_responsable_text := NULL;
    END;

    IF v_usuario_responsable_text IS NULL AND COALESCE(TG_ARGV[0], '') <> '' THEN
        v_usuario_responsable_text := COALESCE(
            v_estado_nuevo ->> TG_ARGV[0],
            v_estado_anterior ->> TG_ARGV[0]
        );
    END IF;

    INSERT INTO auditoria_transaccional_auth (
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

DROP TRIGGER IF EXISTS trg_auditar_cambio_credenciales ON usuarios;
CREATE TRIGGER trg_auditar_cambio_credenciales
BEFORE UPDATE OF correo, contrasena_hash ON usuarios
FOR EACH ROW
EXECUTE FUNCTION auditar_cambio_credenciales();

DROP TRIGGER IF EXISTS trg_auditar_cambio_rol_usuario ON usuarios;
CREATE TRIGGER trg_auditar_cambio_rol_usuario
BEFORE UPDATE OF rol ON usuarios
FOR EACH ROW
EXECUTE FUNCTION auditar_cambio_rol_usuario();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_usuarios ON usuarios;
CREATE TRIGGER trg_auditoria_transaccional_usuarios
AFTER INSERT OR UPDATE ON usuarios
FOR EACH ROW
EXECUTE FUNCTION registrar_auditoria_transaccional_auth('id');

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_sesiones_usuario ON sesiones_usuario;
CREATE TRIGGER trg_auditoria_transaccional_sesiones_usuario
AFTER INSERT OR UPDATE ON sesiones_usuario
FOR EACH ROW
EXECUTE FUNCTION registrar_auditoria_transaccional_auth('usuario_id');

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_perfiles ON perfiles;
CREATE TRIGGER trg_auditoria_transaccional_perfiles
AFTER INSERT OR UPDATE ON perfiles
FOR EACH ROW
EXECUTE FUNCTION registrar_auditoria_transaccional_auth('usuario_id');

CREATE OR REPLACE VIEW vw_cuentas_perfiles AS
SELECT
    u.id AS usuario_id,
    u.nombre,
    u.correo,
    u.rol,
    u.estado,
    contar_perfiles_usuario(u.id) AS total_perfiles,
    u.create_at,
    u.update_at
FROM usuarios u;

CREATE OR REPLACE PROCEDURE registrar_usuario_con_perfil_inicial(
    IN p_nombre VARCHAR,
    IN p_correo VARCHAR,
    IN p_contrasena_hash VARCHAR,
    IN p_nombre_perfil VARCHAR,
    OUT p_usuario_id UUID,
    OUT p_perfil_id UUID
)
LANGUAGE plpgsql
AS $$
BEGIN
    INSERT INTO usuarios (nombre, correo, contrasena_hash, estado)
    VALUES (p_nombre, LOWER(p_correo), p_contrasena_hash, 'ACTIVO')
    RETURNING id INTO p_usuario_id;

    INSERT INTO perfiles (usuario_id, nombre_visible, nivel_madurez)
    VALUES (p_usuario_id, p_nombre_perfil, 'GENERAL')
    RETURNING id INTO p_perfil_id;
END;
$$;

CREATE OR REPLACE FUNCTION purgar_usuarios_inactivos(
    p_inactive_days INTEGER DEFAULT 7,
    p_batch_size INTEGER DEFAULT 100,
    p_dry_run BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
    candidates INTEGER,
    deleted INTEGER,
    sessions_found INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_candidate_ids UUID[];
    v_candidates INTEGER;
    v_deleted INTEGER := 0;
    v_sessions_found INTEGER := 0;
BEGIN
    IF p_inactive_days <= 0 THEN
        RAISE EXCEPTION 'p_inactive_days debe ser mayor a 0';
    END IF;

    IF p_batch_size <= 0 THEN
        RAISE EXCEPTION 'p_batch_size debe ser mayor a 0';
    END IF;

    SELECT COALESCE(array_agg(id), ARRAY[]::UUID[])
    INTO v_candidate_ids
    FROM (
        WITH actividad_usuario AS (
            SELECT
                u.id,
                COALESCE(MAX(s.create_at), u.create_at) AS last_activity
            FROM usuarios u
            LEFT JOIN sesiones_usuario s ON s.usuario_id = u.id
            WHERE u.rol <> 'ADMIN'
              AND u.estado IN ('ACTIVO', 'INACTIVO')
            GROUP BY u.id, u.create_at
        )
        SELECT id
        FROM actividad_usuario
        WHERE last_activity < NOW() - (p_inactive_days * INTERVAL '1 day')
        ORDER BY last_activity ASC
        LIMIT p_batch_size
    ) candidatos;

    v_candidates := COALESCE(array_length(v_candidate_ids, 1), 0);

    IF v_candidates = 0 THEN
        RETURN QUERY SELECT 0, 0, 0;
        RETURN;
    END IF;

    SELECT COUNT(*)::INTEGER
    INTO v_sessions_found
    FROM sesiones_usuario
    WHERE usuario_id = ANY(v_candidate_ids);

    IF NOT p_dry_run THEN
        DELETE FROM usuarios
        WHERE id = ANY(v_candidate_ids);

        GET DIAGNOSTICS v_deleted = ROW_COUNT;
    END IF;

    RETURN QUERY SELECT v_candidates, v_deleted, v_sessions_found;
END;
$$;
