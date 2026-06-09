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