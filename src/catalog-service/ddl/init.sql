-- Crear tabla de contenido
CREATE TABLE IF NOT EXISTS contenido (
    uudi VARCHAR(36) PRIMARY KEY,
    titulo VARCHAR(255) NOT NULL,
    sinopsis TEXT,
    tipo_contenido VARCHAR(20) CHECK (tipo_contenido IN ('PELICULA', 'SERIE')),
    anio_estreno INTEGER,
    duracion_minutos INTEGER,
    clasificacion_edad VARCHAR(10),
    uri_poster VARCHAR(500),
    estado VARCHAR(20) DEFAULT 'ACTIVO'
);

-- Crear tabla de géneros
CREATE TABLE IF NOT EXISTS generos (
    uudi VARCHAR(36) PRIMARY KEY,
    nombre VARCHAR(100) UNIQUE NOT NULL
);

-- Crear tabla de relación contenido-géneros
CREATE TABLE IF NOT EXISTS contenido_generos (
    uudi VARCHAR(36) PRIMARY KEY,
    contenido_id VARCHAR(36) REFERENCES contenido(uudi),
    genero_id VARCHAR(36) REFERENCES generos(uudi)
);

-- Crear tabla de personas
CREATE TABLE IF NOT EXISTS personas (
    uudi VARCHAR(36) PRIMARY KEY,
    nombre_completo VARCHAR(255) NOT NULL,
    biografia TEXT
);

-- Crear tabla de reparto
CREATE TABLE IF NOT EXISTS reparto_contenido (
    uudi VARCHAR(36) PRIMARY KEY,
    reparto_id VARCHAR(36) REFERENCES personas(uudi),
    contenido_id VARCHAR(36) REFERENCES contenido(uudi),
    rol_nombre VARCHAR(100),
    personaje_nombre VARCHAR(255)
);

-- Crear tabla de temporadas
CREATE TABLE IF NOT EXISTS temporadas (
    uudi VARCHAR(36) PRIMARY KEY,
    contenido_id VARCHAR(36) REFERENCES contenido(uudi),
    numero_temporada INTEGER,
    titulo VARCHAR(255),
    anio_estreno INTEGER
);

-- Crear tabla de episodios
CREATE TABLE IF NOT EXISTS episodio (
    uudi VARCHAR(36) PRIMARY KEY,
    temporada_id VARCHAR(36) REFERENCES temporadas(uudi),
    numero_episodio INTEGER,
    titulo VARCHAR(255),
    sinopsis TEXT,
    duracion_minutos INTEGER
);

-- Crear tabla de ratings
CREATE TABLE IF NOT EXISTS ratings (
    user_id VARCHAR(36) NOT NULL,
    content_id VARCHAR(36) REFERENCES contenido(uudi),
    tipo VARCHAR(4) CHECK (tipo IN ('UP', 'DOWN')),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, content_id)
);

-- Crear tabla de watch_history
CREATE TABLE IF NOT EXISTS watch_history (
    user_id VARCHAR(36) NOT NULL,
    profile_id VARCHAR(36) NOT NULL,
    content_id VARCHAR(36) REFERENCES contenido(uudi),
    last_position_seconds INTEGER DEFAULT 0,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    season_number INTEGER,
    episode_number INTEGER,
    PRIMARY KEY (profile_id, content_id)
);

-- Crear índices para mejorar rendimiento
CREATE INDEX IF NOT EXISTS idx_contenido_titulo ON contenido(titulo);
CREATE INDEX IF NOT EXISTS idx_contenido_tipo ON contenido(tipo_contenido);
CREATE INDEX IF NOT EXISTS idx_ratings_content ON ratings(content_id);
CREATE INDEX IF NOT EXISTS idx_watch_history_profile ON watch_history(profile_id, last_updated DESC);

-- Función para calcular porcentaje de recomendación
CREATE OR REPLACE FUNCTION get_recommendation_percentage(content_id_param VARCHAR)
RETURNS INTEGER AS $$
DECLARE
    total_likes INTEGER;
    total_dislikes INTEGER;
    total_votes INTEGER;
BEGIN
    SELECT 
        COUNT(CASE WHEN tipo = 'UP' THEN 1 END),
        COUNT(CASE WHEN tipo = 'DOWN' THEN 1 END)
    INTO total_likes, total_dislikes
    FROM ratings
    WHERE content_id = content_id_param;
    
    total_votes := total_likes + total_dislikes;
    
    IF total_votes = 0 THEN
        RETURN 0;
    END IF;
    
    RETURN ROUND((total_likes::DECIMAL / total_votes) * 100);
END;
$$ LANGUAGE plpgsql;