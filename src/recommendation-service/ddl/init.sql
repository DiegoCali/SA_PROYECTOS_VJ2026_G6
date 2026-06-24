CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS recomendaciones_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    perfil_id UUID NOT NULL,
    contenido_id UUID NOT NULL,
    score DOUBLE PRECISION NOT NULL,
    reason TEXT NOT NULL,
    matching_genres TEXT[] NOT NULL DEFAULT '{}',
    generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (perfil_id, contenido_id)
);

CREATE INDEX IF NOT EXISTS idx_recomendaciones_perfil_generated
    ON recomendaciones_cache (perfil_id, generated_at DESC);
