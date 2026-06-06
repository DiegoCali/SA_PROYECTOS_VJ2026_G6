import { pool } from '../config/database.js';

export async function getGenres() {
  const result = await pool.query('SELECT id, nombre FROM generos ORDER BY nombre');
  return {
    success: true,
    data: result.rows,
  };
}

export async function getFilters() {
  const [genresResult, yearsResult] = await Promise.all([
    pool.query('SELECT DISTINCT nombre FROM generos ORDER BY nombre'),
    pool.query('SELECT DISTINCT anio_estreno FROM contenido WHERE anio_estreno IS NOT NULL ORDER BY anio_estreno DESC'),
  ]);

  return {
    generos: genresResult.rows.map((r: { nombre: string }) => r.nombre),
    anios: yearsResult.rows.map((r: { anio_estreno: number }) => r.anio_estreno),
  };
}

export async function searchContent({ q, tipo, genero, anio_desde, anio_hasta }: { q?: string; tipo?: string; genero?: string; anio_desde?: number; anio_hasta?: number }) {
  let sql = `
    SELECT 
      c.id,
      c.titulo,
      c.sinopsis,
      c.tipo_contenido,
      c.anio_estreno,
      c.duracion_minutos,
      c.clasificacion_edad,
      c.url_poster,
      COALESCE(
        (SELECT AVG(calificacion) FROM calificaciones WHERE contenido_id = c.id),
        0
      ) as calificacion_promedio,
      ARRAY_AGG(DISTINCT g.nombre) as generos
    FROM contenido c
    LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
    LEFT JOIN generos g ON cg.genero_id = g.id
    WHERE 1=1
  `;

  const params = [];
  let paramIndex = 1;

  if (q) {
    sql += ` AND (c.titulo ILIKE $${paramIndex} OR c.sinopsis ILIKE $${paramIndex})`;
    params.push(`%${q}%`);
    paramIndex++;
  }

  if (tipo) {
    sql += ` AND c.tipo_contenido = $${paramIndex}`;
    params.push(tipo);
    paramIndex++;
  }

  if (genero) {
    sql += ` AND $${paramIndex} = ANY(ARRAY_AGG(g.nombre))`;
    params.push(genero);
    paramIndex++;
  }

  if (anio_desde) {
    sql += ` AND c.anio_estreno >= $${paramIndex}`;
    params.push(Number(anio_desde));
    paramIndex++;
  }

  if (anio_hasta) {
    sql += ` AND c.anio_estreno <= $${paramIndex}`;
    params.push(Number(anio_hasta));
    paramIndex++;
  }

  sql += ` GROUP BY c.id ORDER BY c.titulo LIMIT 50`;

  const result = await pool.query(sql, params);

  return {
    success: true,
    total: result.rowCount,
    data: result.rows,
  };
}

export async function getContentDetail({ id }: { id: string }) {
  const contentResult = await pool.query(
    `SELECT 
      c.*,
      COALESCE(
        (SELECT AVG(calificacion) FROM calificaciones WHERE contenido_id = c.id),
        0
      ) as calificacion_promedio,
      ARRAY_AGG(DISTINCT g.nombre) as generos
    FROM contenido c
    LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
    LEFT JOIN generos g ON cg.genero_id = g.id
    WHERE c.id = $1
    GROUP BY c.id`,
    [id]
  );

  if (contentResult.rows.length === 0) {
    return {
      success: false,
      data: null,
    };
  }

  const content = contentResult.rows[0];

  try {
    const repartoResult = await pool.query(
      `SELECT p.id, p.nombre, rc.rol_nombre, rc.personaje_nombre
      FROM reparto_contenido rc
      JOIN personas p ON rc.reparto_id = p.id
      WHERE rc.contenido_id = $1`,
      [id]
    );
    content.reparto = repartoResult.rows;
  } catch {
    content.reparto = [];
  }

  if (content.tipo_contenido === 'serie') {
    try {
      const temporadasResult = await pool.query(
        `SELECT id, numero_temporada, titulo, anio_estreno
        FROM temporadas
        WHERE contenido_id = $1
        ORDER BY numero_temporada`,
        [id]
      );

      for (const temp of temporadasResult.rows) {
        const episodiosResult = await pool.query(
          `SELECT id, numero_episodio, titulo, sinopsis
          FROM episodios
          WHERE temporada_id = $1
          ORDER BY numero_episodio`,
          [temp.id]
        );
        temp.episodios = episodiosResult.rows;
      }

      content.temporadas = temporadasResult.rows;
    } catch {
      content.temporadas = [];
    }
  } else {
    content.temporadas = null;
  }

  return {
    success: true,
    data: content,
  };
}
