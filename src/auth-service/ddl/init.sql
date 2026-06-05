CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(120) NOT NULL,
    correo VARCHAR(180) NOT NULL UNIQUE,
    contrasena_hash VARCHAR(255) NOT NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'ACTIVO',
    create_at TIMESTAMP NOT NULL DEFAULT NOW(),
    update_at TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_usuarios_estado CHECK (estado IN ('ACTIVO', 'INACTIVO', 'BLOQUEADO'))
);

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
    create_at TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_perfiles_nivel_madurez CHECK (nivel_madurez IN ('GENERAL', 'ADOLESCENTE', 'ADULTO'))
);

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

CREATE INDEX IF NOT EXISTS idx_sesiones_usuario_id ON sesiones_usuario(usuario_id);
CREATE INDEX IF NOT EXISTS idx_sesiones_hash_token ON sesiones_usuario(hash_token);
CREATE INDEX IF NOT EXISTS idx_perfiles_usuario_id ON perfiles(usuario_id);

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

DROP TRIGGER IF EXISTS trg_auditar_cambio_credenciales ON usuarios;
CREATE TRIGGER trg_auditar_cambio_credenciales
BEFORE UPDATE OF correo, contrasena_hash ON usuarios
FOR EACH ROW
EXECUTE FUNCTION auditar_cambio_credenciales();

CREATE OR REPLACE VIEW vw_cuentas_perfiles AS
SELECT
    u.id AS usuario_id,
    u.nombre,
    u.correo,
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
