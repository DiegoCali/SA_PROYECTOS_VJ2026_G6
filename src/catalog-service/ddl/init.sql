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
    url_poster TEXT,
    estado VARCHAR(20) DEFAULT 'activo',
    estado_publicacion VARCHAR(20) NOT NULL DEFAULT 'borrador',
    fecha_estreno_disponible TIMESTAMP NULL,
    publicado_en TIMESTAMP NULL,
    creado_en TIMESTAMP NOT NULL DEFAULT NOW(),
    actualizado_en TIMESTAMP NOT NULL DEFAULT NOW(),
    eliminado_en TIMESTAMP NULL,
    CONSTRAINT chk_contenido_estado_publicacion CHECK (estado_publicacion IN ('borrador', 'programado', 'publicado', 'eliminado'))
);

ALTER TABLE contenido
    ADD COLUMN IF NOT EXISTS estado_publicacion VARCHAR(20) NOT NULL DEFAULT 'borrador';

ALTER TABLE contenido
    ADD COLUMN IF NOT EXISTS fecha_estreno_disponible TIMESTAMP NULL;

ALTER TABLE contenido
    ADD COLUMN IF NOT EXISTS publicado_en TIMESTAMP NULL;

ALTER TABLE contenido
    ADD COLUMN IF NOT EXISTS creado_en TIMESTAMP NOT NULL DEFAULT NOW();

ALTER TABLE contenido
    ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMP NOT NULL DEFAULT NOW();

ALTER TABLE contenido
    ADD COLUMN IF NOT EXISTS eliminado_en TIMESTAMP NULL;

ALTER TABLE contenido
    ALTER COLUMN url_poster TYPE TEXT;

ALTER TABLE contenido
    ADD COLUMN IF NOT EXISTS url_backdrop TEXT;

ALTER TABLE contenido
    ADD COLUMN IF NOT EXISTS url_video TEXT;

UPDATE contenido
SET clasificacion_edad = CASE UPPER(clasificacion_edad)
    WHEN '13+' THEN 'PG-13'
    WHEN '16+' THEN 'R'
    WHEN '18+' THEN 'R'
    WHEN 'APTA PARA TODO PUBLICO' THEN 'G'
    WHEN 'APTA PARA TODO PÚBLICO' THEN 'G'
    ELSE clasificacion_edad
END
WHERE clasificacion_edad IS NOT NULL;

ALTER TABLE contenido
    DROP CONSTRAINT IF EXISTS chk_contenido_clasificacion_edad;

ALTER TABLE contenido
    ADD CONSTRAINT chk_contenido_clasificacion_edad
    CHECK (clasificacion_edad IS NULL OR clasificacion_edad IN ('G', 'PG', 'PG-13', 'R'));

ALTER TABLE contenido
    DROP CONSTRAINT IF EXISTS chk_contenido_estado_publicacion;

ALTER TABLE contenido
    ADD CONSTRAINT chk_contenido_estado_publicacion CHECK (estado_publicacion IN ('borrador', 'programado', 'publicado', 'eliminado'));

CREATE TABLE IF NOT EXISTS auditoria_contenido (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tabla_afectada VARCHAR(100) NOT NULL DEFAULT 'contenido',
    contenido_id UUID NOT NULL REFERENCES contenido(id) ON DELETE CASCADE,
    usuario_admin_id UUID NULL,
    accion VARCHAR(30) NOT NULL,
    estado_anterior VARCHAR(20) NULL,
    estado_nuevo VARCHAR(20) NULL,
    resumen_cambios JSONB NULL,
    creado_en TIMESTAMP NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_auditoria_contenido_accion CHECK (accion IN ('CREATE', 'UPDATE', 'SCHEDULE', 'PUBLISH', 'DELETE')),
    CONSTRAINT chk_auditoria_contenido_estado_anterior CHECK (estado_anterior IS NULL OR estado_anterior IN ('borrador', 'programado', 'publicado', 'eliminado')),
    CONSTRAINT chk_auditoria_contenido_estado_nuevo CHECK (estado_nuevo IS NULL OR estado_nuevo IN ('borrador', 'programado', 'publicado', 'eliminado'))
);

ALTER TABLE auditoria_contenido
    ADD COLUMN IF NOT EXISTS tabla_afectada VARCHAR(100) NOT NULL DEFAULT 'contenido';

CREATE TABLE IF NOT EXISTS auditoria_transaccional_catalogo (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tabla_afectada VARCHAR(100) NOT NULL,
    usuario_responsable_id UUID NULL,
    accion VARCHAR(10) NOT NULL CHECK (accion IN ('INSERT', 'UPDATE')),
    estado_anterior JSONB NULL,
    estado_nuevo JSONB NULL,
    auditado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_contenido_contenido_id ON auditoria_contenido(contenido_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_contenido_creado_en ON auditoria_contenido(creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_catalogo_tabla ON auditoria_transaccional_catalogo(tabla_afectada, auditado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_transaccional_catalogo_usuario ON auditoria_transaccional_catalogo(usuario_responsable_id, auditado_en DESC);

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

-- Tabla de personas (reparto)
CREATE TABLE IF NOT EXISTS personas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nombre VARCHAR(255) NOT NULL,
    biografia TEXT
);

-- Tabla de relación contenido-reparto
CREATE TABLE IF NOT EXISTS reparto_contenido (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contenido_id UUID REFERENCES contenido(id) ON DELETE CASCADE,
    reparto_id UUID REFERENCES personas(id) ON DELETE CASCADE,
    rol_nombre VARCHAR(100),
    personaje_nombre VARCHAR(255)
);

-- Tabla de temporadas
CREATE TABLE IF NOT EXISTS temporadas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contenido_id UUID REFERENCES contenido(id) ON DELETE CASCADE,
    numero_temporada INTEGER NOT NULL,
    titulo VARCHAR(255),
    anio_estreno INTEGER
);

-- Tabla de episodios
CREATE TABLE IF NOT EXISTS episodios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    temporada_id UUID REFERENCES temporadas(id) ON DELETE CASCADE,
    numero_episodio INTEGER NOT NULL,
    titulo VARCHAR(255),
    sinopsis TEXT
);

ALTER TABLE episodios
    ADD COLUMN IF NOT EXISTS url_video TEXT;

-- Géneros
INSERT INTO generos (nombre) VALUES 
('Acción'), ('Comedia'), ('Drama'), ('Ciencia Ficción'), ('Terror'),
('Romance'), ('Animación'), ('Documental'), ('Thriller'), ('Fantasía')
ON CONFLICT (nombre) DO NOTHING;

-- Contenido: Películas
INSERT INTO contenido (titulo, sinopsis, tipo_contenido, anio_estreno, duracion_minutos, clasificacion_edad, url_poster, url_backdrop, url_video) VALUES
('Inception', 'Un ladrón que roba secretos del subconsciente a través de los sueños debe realizar una tarea imposible: implantar una idea en la mente de alguien.', 'pelicula', 2010, 155, 'PG-13', 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('Furia Nocturna', 'En un futuro distópico, un grupo de rebeldes lucha contra un régimen totalitario usando tecnología avanzada y estrategias de guerrilla urbana.', 'pelicula', 2024, 155, 'R', 'https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('Guardianes del Amanecer', 'Un grupo de héroes con poderes ancestrales debe unirse para proteger al mundo de una antigua amenaza que ha despertado.', 'pelicula', 2023, 155, 'PG-13', 'https://images.unsplash.com/photo-1535016120720-40c646be5580?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1535016120720-40c646be5580?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('Voces del Silencio', 'La historia de una familia que lucha por mantener sus tradiciones mientras enfrenta los desafíos de la modernidad y la emigración.', 'pelicula', 2024, 60, 'PG-13', 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'),
('El Último Café', 'Un caficultor en las montañas lucha por salvar su finca familiar mientras encuentra un amor inesperado.', 'pelicula', 2023, 60, 'PG', 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'),
('Locos por la Feria', 'Tres amigos deciden emprender un negocio de comida en la feria, pero todo sale terriblemente mal... y gracioso.', 'pelicula', 2024, 45, 'PG', 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'),
('Mi Suegra Alien', 'Un hombre descubre que su suegra es en realidad un extraterrestre disfrazado que ha venido a estudiar las costumbres humanas.', 'pelicula', 2024, 14, 'PG', 'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/9051a2ab-7cb1-427e-b15a-90d3de221613.mp4'),
('La Llorona de Xela', 'Una familia se muda a una antigua casa sin saber que un espíritu vengativo habita en sus paredes.', 'pelicula', 2024, 60, 'R', 'https://storage.googleapis.com/quetxal-media-g6/posters/fbbd6a81-95a3-448d-80c1-05353754fbd7.png', 'https://storage.googleapis.com/quetxal-media-g6/backdrops/06cf353b-ec56-44b9-be8a-ed8930604008.jpg', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'),
('Noches de Tikal', 'Un grupo de arqueólogos despierta algo antiguo y malvado mientras excavan en las ruinas mayas.', 'pelicula', 2023, 60, 'R', 'https://images.unsplash.com/photo-1559583985-c80d8ad9b29f?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1559583985-c80d8ad9b29f?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'),
('Horizonte 2150', 'En el año 2150, la humanidad ha colonizado Marte. Una científica descubre una señal que podría cambiar todo lo que sabemos.', 'pelicula', 2024, 155, 'PG-13', 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('El Código Rojo', 'Un agente secreto debe detener una conspiración internacional antes de que sea demasiado tarde.', 'pelicula', 2024, 155, 'R', 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('Amor en Tiempos Modernos', 'Dos desconocidos se encuentran repetidamente en situaciones absurdas que los llevan a enamorarse.', 'pelicula', 2023, 45, 'PG', 'https://images.unsplash.com/photo-1518930259200-3e5b29f42096?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1518930259200-3e5b29f42096?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'),
('Operación Tormenta', 'Un equipo de élite militar debe rescatar rehenes en una zona de guerra.', 'pelicula', 2024, 155, 'R', 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('La Gran Estafa', 'Un grupo de estafadores planea el robo del siglo en un casino de Las Vegas.', 'pelicula', 2023, 60, 'R', 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'),
('Susurros en la Oscuridad', 'Una joven psicóloga empieza a tratar a un paciente que parece conocer sus peores secretos.', 'pelicula', 2024, 45, 'R', 'https://images.unsplash.com/photo-1513106580091-1d82408b8cd6?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1513106580091-1d82408b8cd6?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'),
('Viaje al Centro de la Tierra', 'Una expedición científica descubre un mundo subterráneo lleno de criaturas prehistóricas.', 'pelicula', 2022, 155, 'PG', 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('Risas en Familia', 'Una familia disfuncional se reúne para la boda de la hija menor, con resultados caóticos.', 'pelicula', 2024, 7, 'PG', 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/eminemCurseado.mp4'),
('El Bosque Maldito', 'Un grupo de amigos se pierde en un bosque donde las leyendas locales cobran vida.', 'pelicula', 2023, 14, 'R', 'https://images.unsplash.com/photo-1505506874110-6a7a69069a08?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1505506874110-6a7a69069a08?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/9051a2ab-7cb1-427e-b15a-90d3de221613.mp4'),
('Crónicas de un Héroe', 'La historia real de un bombero que salvó a cientos de personas durante un incendio masivo.', 'pelicula', 2024, 155, 'PG-13', 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('Misión Lunar', 'Los primeros colonos de la Luna enfrentan una amenaza que pone en riesgo a toda la humanidad.', 'pelicula', 2025, 155, 'PG-13', 'https://images.unsplash.com/photo-1533928298208-27ff66555d8d?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1533928298208-27ff66555d8d?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv');

-- Contenido: Series (duracion_minutos = duración por episodio en segundos)
INSERT INTO contenido (titulo, sinopsis, tipo_contenido, anio_estreno, duracion_minutos, clasificacion_edad, url_poster, url_backdrop, url_video) VALUES
('Herencia de Sangre', 'Una familia adinerada oculta oscuros secretos que amenazan con destruirlos cuando una joven periodista comienza a investigar.', 'serie', 2024, 155, 'R', 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'),
('Detectives del Mercado', 'Dos vendedores del Mercado Central resuelven misterios mientras atienden su puesto de frutas.', 'serie', 2024, 60, 'PG', 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'),
('Mundo Maya', 'Una impresionante serie documental que explora la historia, cultura y misterios de la antigua civilización Maya.', 'serie', 2023, 60, 'PG', 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'),
('Amor en Antigua', 'Cuatro historias de amor entrelazadas en la mágica ciudad de Antigua, donde el pasado y presente se encuentran.', 'serie', 2024, 45, 'PG-13', 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'),
('Cazadores de Mitos', 'Un equipo de investigadores paranormales explora las leyendas y mitos más aterradores.', 'serie', 2024, 60, 'R', 'https://images.unsplash.com/photo-1559583985-c80d8ad9b29f?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1559583985-c80d8ad9b29f?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'),
('Galaxia Chapina', 'Serie animada que sigue las aventuras de un grupo de jóvenes que viajan por el espacio protegiendo la galaxia.', 'serie', 2024, 45, 'PG', 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=400&h=600&fit=crop', 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=400&h=600&fit=crop', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4');

UPDATE contenido
SET estado_publicacion = 'publicado',
    publicado_en = COALESCE(publicado_en, NOW())
WHERE estado = 'activo'
  AND estado_publicacion = 'borrador';

-- Temporadas y episodios de series
-- Herencia de Sangre — T1
INSERT INTO temporadas (contenido_id, numero_temporada, titulo, anio_estreno)
SELECT id, 1, 'Temporada 1', 2024 FROM contenido WHERE titulo = 'Herencia de Sangre';
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 1, 'El Secreto', 'La periodista Ana descubre un documento que podría destruir a la familia Montoya.', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Herencia de Sangre' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 2, 'Las Sombras del Pasado', 'Viejos rencores resurgen cuando regresa un miembro de la familia que se creía muerto.', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Herencia de Sangre' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 3, 'Mentiras y Verdades', 'Ana se infiltra en la mansión Montoya para obtener pruebas, arriesgando su vida.', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Herencia de Sangre' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 4, 'El Precio de la Verdad', 'Los secretos salen a la luz con consecuencias devastadoras para todos.', 'https://storage.googleapis.com/quetxal-media-g6/videos/My%20Nonfiction%20AMV%20Sub.mkv'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Herencia de Sangre' AND t.numero_temporada = 1;

-- Detectives del Mercado — T1
INSERT INTO temporadas (contenido_id, numero_temporada, titulo, anio_estreno)
SELECT id, 1, 'Temporada 1', 2024 FROM contenido WHERE titulo = 'Detectives del Mercado';
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 1, 'El Mango Misterioso', 'Don Chepe y Lucía investigan el robo de los mejores mangos del mercado.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Detectives del Mercado' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 2, 'La Cartera Perdida', 'Una turista pierde su cartera y los detectives deben encontrarla antes del cierre.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Detectives del Mercado' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 3, 'Guerra de Precios', 'Una vendedora rival provoca caos al bajar los precios de forma sospechosa.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Detectives del Mercado' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 4, 'El Inspector', 'Llega un inspector de sanidad y todo el mercado tiene algo que esconder.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Detectives del Mercado' AND t.numero_temporada = 1;

-- Mundo Maya — T1
INSERT INTO temporadas (contenido_id, numero_temporada, titulo, anio_estreno)
SELECT id, 1, 'Temporada 1', 2023 FROM contenido WHERE titulo = 'Mundo Maya';
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 1, 'Orígenes', 'El surgimiento de la civilización Maya y sus primeras ciudades sagradas.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Mundo Maya' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 2, 'Tikal: Ciudad de los Dioses', 'Exploración de la gran metrópoli maya y su sistema de gobierno.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Mundo Maya' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 3, 'El Calendario Sagrado', 'Los misterios del Tzolkin y su influencia en la vida cotidiana Maya.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Mundo Maya' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 4, 'Legado Vivo', 'Cómo las tradiciones mayas perviven en las comunidades guatemaltecas actuales.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Mundo Maya' AND t.numero_temporada = 1;

-- Amor en Antigua — T1
INSERT INTO temporadas (contenido_id, numero_temporada, titulo, anio_estreno)
SELECT id, 1, 'Temporada 1', 2024 FROM contenido WHERE titulo = 'Amor en Antigua';
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 1, 'Primer Encuentro', 'Dos desconocidos se cruzan frente a la Fuente de las Sirenas.', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Amor en Antigua' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 2, 'Calles Empedradas', 'Un paseo por el mercado de artesanías se convierte en una cita inesperada.', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Amor en Antigua' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 3, 'Entre Ruinas', 'El pasado de la ciudad revela paralelos con las historias de sus habitantes.', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Amor en Antigua' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 4, 'Semana Santa', 'Las procesiones de Semana Santa unen a cuatro parejas en el momento más emotivo del año.', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Amor en Antigua' AND t.numero_temporada = 1;

-- Cazadores de Mitos — T1
INSERT INTO temporadas (contenido_id, numero_temporada, titulo, anio_estreno)
SELECT id, 1, 'Temporada 1', 2024 FROM contenido WHERE titulo = 'Cazadores de Mitos';
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 1, 'La Siguanaba', 'El equipo investiga avistamientos de la mítica Siguanaba en los bosques de Alta Verapaz.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Cazadores de Mitos' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 2, 'El Cadejo', 'Testimonios sobre el Cadejo blanco y negro en las calles de Quetzaltenango.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Cazadores de Mitos' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 3, 'El Duende', 'Familias del altiplano reportan travesuras del duende en sus hogares.', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Cazadores de Mitos' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 4, 'La Llorona', 'La leyenda más temida de Guatemala: ¿mito o realidad?', 'https://storage.googleapis.com/quetxal-media-g6/videos/dbs%20Ending%2010%20Oficial%20Latino.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Cazadores de Mitos' AND t.numero_temporada = 1;

-- Galaxia Chapina — T1
INSERT INTO temporadas (contenido_id, numero_temporada, titulo, anio_estreno)
SELECT id, 1, 'Temporada 1', 2024 FROM contenido WHERE titulo = 'Galaxia Chapina';
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 1, 'Despegue', 'El equipo Quetxal sale de la Tierra en su primera misión intergaláctica.', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Galaxia Chapina' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 2, 'Planeta Xibalbá', 'Los jóvenes llegan a un planeta que recuerda al inframundo maya.', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Galaxia Chapina' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 3, 'La Nebulosa Quetzal', 'Una hermosa nebulosa esconde un peligro que amenaza la galaxia entera.', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Galaxia Chapina' AND t.numero_temporada = 1;
INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
SELECT t.id, 4, 'Regreso a Casa', 'Con la misión cumplida, el equipo emprende el viaje de vuelta a Guatemala.', 'https://storage.googleapis.com/quetxal-media-g6/videos/PvLsIghFKp4hCz2S.mp4'
FROM temporadas t JOIN contenido c ON t.contenido_id = c.id WHERE c.titulo = 'Galaxia Chapina' AND t.numero_temporada = 1;

-- Relaciones contenido-géneros

-- Inception: Ciencia Ficción, Thriller, Acción
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Inception' AND g.nombre = 'Ciencia Ficción';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Inception' AND g.nombre = 'Thriller';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Inception' AND g.nombre = 'Acción';

-- Furia Nocturna: Acción, Ciencia Ficción
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Furia Nocturna' AND g.nombre = 'Acción';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Furia Nocturna' AND g.nombre = 'Ciencia Ficción';

-- Guardianes del Amanecer: Acción, Fantasía
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Guardianes del Amanecer' AND g.nombre = 'Acción';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Guardianes del Amanecer' AND g.nombre = 'Fantasía';

-- Voces del Silencio: Drama
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Voces del Silencio' AND g.nombre = 'Drama';

-- El Último Café: Drama, Romance
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'El Último Café' AND g.nombre = 'Drama';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'El Último Café' AND g.nombre = 'Romance';

-- Locos por la Feria: Comedia
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Locos por la Feria' AND g.nombre = 'Comedia';

-- Mi Suegra Alien: Comedia, Ciencia Ficción
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Mi Suegra Alien' AND g.nombre = 'Comedia';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Mi Suegra Alien' AND g.nombre = 'Ciencia Ficción';

-- La Llorona de Xela: Terror
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'La Llorona de Xela' AND g.nombre = 'Terror';

-- Noches de Tikal: Terror, Thriller
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Noches de Tikal' AND g.nombre = 'Terror';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Noches de Tikal' AND g.nombre = 'Thriller';

-- Horizonte 2150: Ciencia Ficción
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Horizonte 2150' AND g.nombre = 'Ciencia Ficción';

-- El Código Rojo: Acción, Thriller
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'El Código Rojo' AND g.nombre = 'Acción';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'El Código Rojo' AND g.nombre = 'Thriller';

-- Amor en Tiempos Modernos: Romance, Comedia
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Amor en Tiempos Modernos' AND g.nombre = 'Romance';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Amor en Tiempos Modernos' AND g.nombre = 'Comedia';

-- Operación Tormenta: Acción, Drama
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Operación Tormenta' AND g.nombre = 'Acción';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Operación Tormenta' AND g.nombre = 'Drama';

-- La Gran Estafa: Thriller, Comedia
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'La Gran Estafa' AND g.nombre = 'Thriller';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'La Gran Estafa' AND g.nombre = 'Comedia';

-- Susurros en la Oscuridad: Terror, Thriller
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Susurros en la Oscuridad' AND g.nombre = 'Terror';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Susurros en la Oscuridad' AND g.nombre = 'Thriller';

-- Viaje al Centro de la Tierra: Ciencia Ficción, Animación
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Viaje al Centro de la Tierra' AND g.nombre = 'Ciencia Ficción';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Viaje al Centro de la Tierra' AND g.nombre = 'Animación';

-- Risas en Familia: Comedia, Drama
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Risas en Familia' AND g.nombre = 'Comedia';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Risas en Familia' AND g.nombre = 'Drama';

-- El Bosque Maldito: Terror
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'El Bosque Maldito' AND g.nombre = 'Terror';

-- Crónicas de un Héroe: Drama, Acción
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Crónicas de un Héroe' AND g.nombre = 'Drama';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Crónicas de un Héroe' AND g.nombre = 'Acción';

-- Misión Lunar: Ciencia Ficción, Thriller
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Misión Lunar' AND g.nombre = 'Ciencia Ficción';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Misión Lunar' AND g.nombre = 'Thriller';

-- Herencia de Sangre: Drama, Thriller
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Herencia de Sangre' AND g.nombre = 'Drama';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Herencia de Sangre' AND g.nombre = 'Thriller';

-- Detectives del Mercado: Comedia, Drama
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Detectives del Mercado' AND g.nombre = 'Comedia';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Detectives del Mercado' AND g.nombre = 'Drama';

-- Mundo Maya: Documental
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Mundo Maya' AND g.nombre = 'Documental';

-- Amor en Antigua: Romance, Drama
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Amor en Antigua' AND g.nombre = 'Romance';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Amor en Antigua' AND g.nombre = 'Drama';

-- Cazadores de Mitos: Documental, Terror
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Cazadores de Mitos' AND g.nombre = 'Documental';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Cazadores de Mitos' AND g.nombre = 'Terror';

-- Galaxia Chapina: Animación, Ciencia Ficción
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Galaxia Chapina' AND g.nombre = 'Animación';
INSERT INTO contenido_generos (contenido_id, genero_id)
SELECT c.id, g.id FROM contenido c, generos g WHERE c.titulo = 'Galaxia Chapina' AND g.nombre = 'Ciencia Ficción';

-- ============================================================
-- TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION trg_validar_generos_contenido()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
        IF NOT EXISTS (
            SELECT 1 FROM contenido_generos WHERE contenido_id = NEW.contenido_id
        ) THEN
            RAISE EXCEPTION 'El contenido debe tener al menos un género asignado';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION trg_preparar_estado_publicacion_contenido()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.actualizado_en = NOW();

    IF TG_OP = 'INSERT' THEN
        NEW.creado_en = COALESCE(NEW.creado_en, NOW());
    END IF;

    IF NEW.estado_publicacion = 'programado' AND NEW.fecha_estreno_disponible IS NULL THEN
        RAISE EXCEPTION 'El contenido programado debe tener fecha_estreno_disponible';
    END IF;

    IF NEW.estado_publicacion = 'publicado' THEN
        NEW.publicado_en = COALESCE(NEW.publicado_en, NOW());
        NEW.eliminado_en = NULL;
    END IF;

    IF NEW.estado_publicacion = 'eliminado' THEN
        NEW.eliminado_en = COALESCE(NEW.eliminado_en, NOW());
    END IF;

    IF NEW.estado_publicacion IN ('borrador', 'programado') THEN
        NEW.publicado_en = CASE
            WHEN NEW.estado_publicacion = 'borrador' THEN NULL
            ELSE NEW.publicado_en
        END;
        NEW.eliminado_en = NULL;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION trg_auditar_contenido()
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
        v_accion := 'CREATE';

        INSERT INTO auditoria_contenido (
            tabla_afectada,
            contenido_id,
            usuario_admin_id,
            accion,
            estado_anterior,
            estado_nuevo,
            resumen_cambios
        ) VALUES (
            TG_TABLE_NAME,
            NEW.id,
            v_usuario_admin_id,
            v_accion,
            NULL,
            NEW.estado_publicacion,
            jsonb_build_object(
                'titulo', NEW.titulo,
                'tipo_contenido', NEW.tipo_contenido
            )
        );

        RETURN NEW;
    END IF;

    v_accion := CASE
        WHEN NEW.estado_publicacion = 'eliminado' AND OLD.estado_publicacion IS DISTINCT FROM NEW.estado_publicacion THEN 'DELETE'
        WHEN NEW.estado_publicacion = 'publicado' AND OLD.estado_publicacion IS DISTINCT FROM NEW.estado_publicacion THEN 'PUBLISH'
        WHEN NEW.estado_publicacion = 'programado' AND (
            OLD.estado_publicacion IS DISTINCT FROM NEW.estado_publicacion
            OR OLD.fecha_estreno_disponible IS DISTINCT FROM NEW.fecha_estreno_disponible
        ) THEN 'SCHEDULE'
        ELSE 'UPDATE'
    END;

    INSERT INTO auditoria_contenido (
        tabla_afectada,
        contenido_id,
        usuario_admin_id,
        accion,
        estado_anterior,
        estado_nuevo,
        resumen_cambios
    ) VALUES (
        TG_TABLE_NAME,
        NEW.id,
        v_usuario_admin_id,
        v_accion,
        OLD.estado_publicacion,
        NEW.estado_publicacion,
        jsonb_build_object(
            'titulo_anterior', OLD.titulo,
            'titulo_nuevo', NEW.titulo,
            'tipo_contenido_anterior', OLD.tipo_contenido,
            'tipo_contenido_nuevo', NEW.tipo_contenido,
            'anio_estreno_anterior', OLD.anio_estreno,
            'anio_estreno_nuevo', NEW.anio_estreno,
            'duracion_minutos_anterior', OLD.duracion_minutos,
            'duracion_minutos_nuevo', NEW.duracion_minutos,
            'clasificacion_edad_anterior', OLD.clasificacion_edad,
            'clasificacion_edad_nueva', NEW.clasificacion_edad,
            'fecha_estreno_anterior', OLD.fecha_estreno_disponible,
            'fecha_estreno_nueva', NEW.fecha_estreno_disponible,
            'estado_anterior_logico', OLD.estado,
            'estado_nuevo_logico', NEW.estado
        )
    );

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION trg_registrar_auditoria_transaccional_catalogo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_usuario_responsable_text TEXT;
BEGIN
    BEGIN
        v_usuario_responsable_text := NULLIF(current_setting('app.user_id', true), '');
    EXCEPTION WHEN others THEN
        v_usuario_responsable_text := NULL;
    END;

    INSERT INTO auditoria_transaccional_catalogo (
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
        CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
        to_jsonb(NEW)
    );

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_generos_contenido ON contenido_generos;
CREATE TRIGGER trg_validar_generos_contenido
AFTER INSERT ON contenido_generos
FOR EACH ROW
EXECUTE FUNCTION trg_validar_generos_contenido();

DROP TRIGGER IF EXISTS trg_preparar_estado_publicacion_contenido ON contenido;
CREATE TRIGGER trg_preparar_estado_publicacion_contenido
BEFORE INSERT OR UPDATE OF estado_publicacion, fecha_estreno_disponible, publicado_en, eliminado_en, titulo, sinopsis, tipo_contenido, anio_estreno, duracion_minutos, clasificacion_edad, url_poster, url_backdrop, url_video, estado ON contenido
FOR EACH ROW
EXECUTE FUNCTION trg_preparar_estado_publicacion_contenido();

DROP TRIGGER IF EXISTS trg_auditar_contenido ON contenido;
CREATE TRIGGER trg_auditar_contenido
AFTER INSERT OR UPDATE OF estado_publicacion, fecha_estreno_disponible, publicado_en, eliminado_en, titulo, sinopsis, tipo_contenido, anio_estreno, duracion_minutos, clasificacion_edad, url_poster, url_backdrop, url_video, estado ON contenido
FOR EACH ROW
EXECUTE FUNCTION trg_auditar_contenido();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_contenido ON contenido;
CREATE TRIGGER trg_auditoria_transaccional_contenido
AFTER INSERT OR UPDATE ON contenido
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_catalogo();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_generos ON generos;
CREATE TRIGGER trg_auditoria_transaccional_generos
AFTER INSERT OR UPDATE ON generos
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_catalogo();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_contenido_generos ON contenido_generos;
CREATE TRIGGER trg_auditoria_transaccional_contenido_generos
AFTER INSERT OR UPDATE ON contenido_generos
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_catalogo();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_personas ON personas;
CREATE TRIGGER trg_auditoria_transaccional_personas
AFTER INSERT OR UPDATE ON personas
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_catalogo();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_reparto_contenido ON reparto_contenido;
CREATE TRIGGER trg_auditoria_transaccional_reparto_contenido
AFTER INSERT OR UPDATE ON reparto_contenido
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_catalogo();

CREATE OR REPLACE FUNCTION trg_validar_temporada_episodios()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
        IF EXISTS (
            SELECT 1 FROM temporadas t
            JOIN contenido c ON c.id = t.contenido_id
            WHERE t.id = NEW.temporada_id
              AND c.tipo_contenido != 'serie'
        ) THEN
            RAISE EXCEPTION 'Solo las series pueden tener temporadas y episodios';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_temporada_episodios ON episodios;
CREATE TRIGGER trg_validar_temporada_episodios
BEFORE INSERT ON episodios
FOR EACH ROW
EXECUTE FUNCTION trg_validar_temporada_episodios();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_temporadas ON temporadas;
CREATE TRIGGER trg_auditoria_transaccional_temporadas
AFTER INSERT OR UPDATE ON temporadas
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_catalogo();

DROP TRIGGER IF EXISTS trg_auditoria_transaccional_episodios ON episodios;
CREATE TRIGGER trg_auditoria_transaccional_episodios
AFTER INSERT OR UPDATE ON episodios
FOR EACH ROW
EXECUTE FUNCTION trg_registrar_auditoria_transaccional_catalogo();

-- ============================================================
-- PROCEDIMIENTOS
-- ============================================================

CREATE OR REPLACE FUNCTION obtener_contenido_con_generos(p_contenido_id UUID DEFAULT NULL)
RETURNS TABLE(
    id UUID,
    titulo VARCHAR,
    sinopsis TEXT,
    tipo_contenido VARCHAR,
    anio_estreno INTEGER,
    duracion_minutos INTEGER,
    clasificacion_edad VARCHAR,
    url_poster TEXT,
    estado VARCHAR,
    generos TEXT
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        c.id, c.titulo, c.sinopsis, c.tipo_contenido, c.anio_estreno,
        c.duracion_minutos, c.clasificacion_edad, c.url_poster, c.estado,
        STRING_AGG(g.nombre, ', ' ORDER BY g.nombre) AS generos
    FROM contenido c
    LEFT JOIN contenido_generos cg ON cg.contenido_id = c.id
    LEFT JOIN generos g ON g.id = cg.genero_id
    WHERE (p_contenido_id IS NULL OR c.id = p_contenido_id)
      AND c.estado = 'activo'
      AND c.estado_publicacion = 'publicado'
      AND c.eliminado_en IS NULL
      AND (c.fecha_estreno_disponible IS NULL OR c.fecha_estreno_disponible <= NOW())
    GROUP BY c.id
    ORDER BY c.anio_estreno DESC;
END;
$$;

CREATE OR REPLACE FUNCTION buscar_contenido_por_genero(p_genero_nombre VARCHAR)
RETURNS TABLE(
    id UUID,
    titulo VARCHAR,
    sinopsis TEXT,
    tipo_contenido VARCHAR,
    anio_estreno INTEGER,
    clasificacion_edad VARCHAR,
    url_poster TEXT
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT c.id, c.titulo, c.sinopsis, c.tipo_contenido, c.anio_estreno,
           c.clasificacion_edad, c.url_poster
    FROM contenido c
    JOIN contenido_generos cg ON cg.contenido_id = c.id
    JOIN generos g ON g.id = cg.genero_id
    WHERE LOWER(g.nombre) = LOWER(p_genero_nombre)
      AND c.estado = 'activo'
      AND c.estado_publicacion = 'publicado'
      AND c.eliminado_en IS NULL
      AND (c.fecha_estreno_disponible IS NULL OR c.fecha_estreno_disponible <= NOW())
    ORDER BY c.anio_estreno DESC;
END;
$$;

CREATE OR REPLACE FUNCTION publicar_contenido_programado()
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total INTEGER;
BEGIN
    UPDATE contenido
    SET estado_publicacion = 'publicado',
        publicado_en = COALESCE(publicado_en, NOW()),
        actualizado_en = NOW()
    WHERE estado = 'activo'
      AND estado_publicacion = 'programado'
      AND fecha_estreno_disponible IS NOT NULL
      AND fecha_estreno_disponible <= NOW()
      AND eliminado_en IS NULL;

    GET DIAGNOSTICS v_total = ROW_COUNT;
    RETURN v_total;
END;
$$;

CREATE OR REPLACE FUNCTION obtener_reparto_contenido(p_contenido_id UUID)
RETURNS TABLE(
    persona_id UUID,
    nombre_persona VARCHAR,
    biografia TEXT,
    rol_nombre VARCHAR,
    personaje_nombre VARCHAR
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT p.id, p.nombre, p.biografia, rc.rol_nombre, rc.personaje_nombre
    FROM reparto_contenido rc
    JOIN personas p ON p.id = rc.reparto_id
    WHERE rc.contenido_id = p_contenido_id
    ORDER BY rc.rol_nombre;
END;
$$;

CREATE OR REPLACE FUNCTION obtener_serie_completa(p_contenido_id UUID)
RETURNS TABLE(
    temporada_id UUID,
    numero_temporada INTEGER,
    titulo_temporada VARCHAR,
    episodio_id UUID,
    numero_episodio INTEGER,
    titulo_episodio VARCHAR,
    sinopsis_episodio TEXT
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT
        t.id, t.numero_temporada, t.titulo,
        e.id, e.numero_episodio, e.titulo, e.sinopsis
    FROM temporadas t
    LEFT JOIN episodios e ON e.temporada_id = t.id
    WHERE t.contenido_id = p_contenido_id
    ORDER BY t.numero_temporada, e.numero_episodio;
END;
$$;

-- ============================================================
-- VIEWS
-- ============================================================

CREATE OR REPLACE VIEW vw_catalogo_contenido AS
SELECT
    c.id,
    c.titulo,
    c.sinopsis,
    c.tipo_contenido,
    c.anio_estreno,
    c.duracion_minutos,
    c.clasificacion_edad,
    c.url_poster,
    c.estado,
    c.estado_publicacion,
    c.fecha_estreno_disponible,
    c.publicado_en,
    c.creado_en,
    c.actualizado_en,
    c.eliminado_en,
    STRING_AGG(g.nombre, ', ' ORDER BY g.nombre) AS generos,
    COUNT(DISTINCT rc.reparto_id) AS total_reparto
FROM contenido c
LEFT JOIN contenido_generos cg ON cg.contenido_id = c.id
LEFT JOIN generos g ON g.id = cg.genero_id
LEFT JOIN reparto_contenido rc ON rc.contenido_id = c.id
GROUP BY c.id;

CREATE OR REPLACE VIEW vw_series_con_episodios AS
SELECT
    c.id AS contenido_id,
    c.titulo AS serie_titulo,
    c.anio_estreno,
    COUNT(DISTINCT t.id) AS total_temporadas,
    COUNT(DISTINCT e.id) AS total_episodios
FROM contenido c
LEFT JOIN temporadas t ON t.contenido_id = c.id
LEFT JOIN episodios e ON e.temporada_id = t.id
WHERE c.tipo_contenido = 'serie'
  AND c.estado = 'activo'
  AND c.estado_publicacion = 'publicado'
  AND c.eliminado_en IS NULL
  AND (c.fecha_estreno_disponible IS NULL OR c.fecha_estreno_disponible <= NOW())
GROUP BY c.id, c.titulo, c.anio_estreno;

CREATE OR REPLACE VIEW vw_generos_populares AS
SELECT
    g.nombre AS genero,
    COUNT(DISTINCT cg.contenido_id) AS total_contenido
FROM generos g
LEFT JOIN contenido_generos cg ON cg.genero_id = g.id
LEFT JOIN contenido c ON c.id = cg.contenido_id
    AND c.estado = 'activo'
    AND c.estado_publicacion = 'publicado'
    AND c.eliminado_en IS NULL
    AND (c.fecha_estreno_disponible IS NULL OR c.fecha_estreno_disponible <= NOW())
GROUP BY g.nombre
ORDER BY total_contenido DESC;
