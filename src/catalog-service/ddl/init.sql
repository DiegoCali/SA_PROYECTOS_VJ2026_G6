CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Tabla de contenido
CREATE TABLE IF NOT EXISTS contenido (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    titulo VARCHAR(255) NOT NULL,
    sinopsis TEXT,
    tipo_contenido VARCHAR(50) CHECK (tipo_contenido IN ('pelicula', 'serie')),
    anio_estreno INTEGER,
    duracion_minutos INTEGER,
    clasificacion_edad VARCHAR(10),
    url_poster VARCHAR(500),
    estado VARCHAR(20) DEFAULT 'activo'
);

-- Tabla de géneros
CREATE TABLE IF NOT EXISTS generos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(100) UNIQUE NOT NULL
);

-- Tabla de relación contenido-géneros
CREATE TABLE IF NOT EXISTS contenido_generos (
    contenido_id UUID REFERENCES contenido(id) ON DELETE CASCADE,
    genero_id UUID REFERENCES generos(id) ON DELETE CASCADE,
    PRIMARY KEY (contenido_id, genero_id)
);

-- Función para calcular porcentaje de recomendación
CREATE OR REPLACE FUNCTION calcular_porcentaje_recomendacion(p_contenido_id UUID)
RETURNS FLOAT AS $$
BEGIN
    RETURN 75.5; -- Mock por ahora
END;
$$ LANGUAGE plpgsql;

-- Vista de catálogo
CREATE OR REPLACE VIEW vista_catalogo AS
SELECT 
    c.id,
    c.titulo,
    c.sinopsis,
    c.tipo_contenido,
    c.anio_estreno,
    c.duracion_minutos,
    c.clasificacion_edad,
    c.url_poster,
    calcular_porcentaje_recomendacion(c.id) as porcentaje_recomendacion,
    ARRAY_AGG(DISTINCT g.nombre) as generos
FROM contenido c
LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
LEFT JOIN generos g ON cg.genero_id = g.id
GROUP BY c.id;

-- Datos de ejemplo
INSERT INTO generos (nombre) VALUES 
('Acción'), ('Comedia'), ('Drama'), ('Ciencia Ficción')
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO contenido (id, titulo, sinopsis, tipo_contenido, anio_estreno, duracion_minutos, clasificacion_edad, url_poster) VALUES
(uuid_generate_v4(), 'Inception', 'Un ladrón que roba secretos del subconsciente', 'pelicula', 2010, 148, 'PG-13', 'https://example.com/inception.jpg'),
(uuid_generate_v4(), 'Stranger Things', 'Un grupo de niños descubre fenómenos sobrenaturales', 'serie', 2016, NULL, 'TV-14', 'https://example.com/stranger.jpg');