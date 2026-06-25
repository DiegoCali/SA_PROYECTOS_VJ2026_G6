import { pool } from '../config/database.js';

async function setAuditUserId(client: { query: (text: string, params?: unknown[]) => Promise<unknown> }, adminUserId?: string) {
  if (!adminUserId) {
    return;
  }

  await client.query(`SELECT set_config('app.user_id', $1, true)`, [adminUserId]);
}

function normalizeContentRating(value?: string): string {
  const normalized = (value || 'PG').trim().toUpperCase();
  if (['G', 'GENERAL', 'APTA PARA TODO PUBLICO', 'APTA PARA TODO PÚBLICO', 'TODO PUBLICO', 'TODO PÚBLICO'].includes(normalized)) {
    return 'G';
  }
  if (normalized === 'PG') {
    return 'PG';
  }
  if (['PG-13', '13+'].includes(normalized)) {
    return 'PG-13';
  }
  if (['R', '16+', '18+', 'ADULTO'].includes(normalized)) {
    return 'R';
  }

  throw new Error('Clasificación de edad inválida');
}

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
      c.url_backdrop,
      c.url_video,
      c.fecha_estreno_disponible,
      ARRAY_AGG(DISTINCT g.nombre) FILTER (WHERE g.nombre IS NOT NULL) as generos
    FROM contenido c
    LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
    LEFT JOIN generos g ON cg.genero_id = g.id
    WHERE c.estado_publicacion = 'publicado'
      AND c.eliminado_en IS NULL
      AND (c.fecha_estreno_disponible IS NULL OR c.fecha_estreno_disponible <= NOW())
  `;

  const params = [];
  let paramIndex = 1;

  if (q) {
    sql += ` AND (
      c.titulo ILIKE $${paramIndex}
      OR c.sinopsis ILIKE $${paramIndex}
      OR EXISTS (
        SELECT 1 FROM reparto_contenido rc
        JOIN personas p ON p.id = rc.reparto_id
        WHERE rc.contenido_id = c.id
          AND (
            p.nombre ILIKE $${paramIndex}
            OR rc.rol_nombre ILIKE $${paramIndex}
            OR rc.personaje_nombre ILIKE $${paramIndex}
          )
      )
      OR EXISTS (
        SELECT 1 FROM temporadas t
        WHERE t.contenido_id = c.id
          AND t.titulo ILIKE $${paramIndex}
      )
      OR EXISTS (
        SELECT 1 FROM episodios e
        JOIN temporadas t2 ON t2.id = e.temporada_id
        WHERE t2.contenido_id = c.id
          AND e.titulo ILIKE $${paramIndex}
      )
    )`;
    params.push(`%${q}%`);
    paramIndex++;
  }

  if (tipo) {
    sql += ` AND c.tipo_contenido = $${paramIndex}`;
    params.push(tipo);
    paramIndex++;
  }

  let havingClause = '';

  if (genero) {
    havingClause = `HAVING $${paramIndex} = ANY(ARRAY_AGG(g.nombre) FILTER (WHERE g.nombre IS NOT NULL))`;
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

  sql += ` GROUP BY c.id ${havingClause} ORDER BY c.titulo LIMIT 50`;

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
      ARRAY_AGG(DISTINCT g.nombre) FILTER (WHERE g.nombre IS NOT NULL) as generos
    FROM contenido c
    LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
    LEFT JOIN generos g ON cg.genero_id = g.id
    WHERE c.id = $1
      AND c.estado_publicacion = 'publicado'
      AND c.eliminado_en IS NULL
      AND (c.fecha_estreno_disponible IS NULL OR c.fecha_estreno_disponible <= NOW())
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
          `SELECT id, numero_episodio, titulo, sinopsis, url_video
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
    data: normalizeDates(content),
  };
}

export async function createContent(data: {
  titulo: string;
  sinopsis: string;
  tipo_contenido: string;
  anio_estreno: number;
  duracion_minutos: number;
  clasificacion_edad: string;
  url_poster: string;
  url_backdrop?: string;
  url_video?: string;
  generos: string[];
  fecha_estreno_disponible?: string;
  admin_user_id?: string;
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await setAuditUserId(client, data.admin_user_id);

    const insertResult = await client.query(
      `INSERT INTO contenido (titulo, sinopsis, tipo_contenido, anio_estreno, duracion_minutos, clasificacion_edad, url_poster, url_backdrop, url_video, fecha_estreno_disponible, estado_publicacion)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id, titulo, sinopsis, tipo_contenido, anio_estreno, duracion_minutos, clasificacion_edad, url_poster, url_backdrop, url_video, estado_publicacion, fecha_estreno_disponible, publicado_en, creado_en, actualizado_en, eliminado_en`,
      [
        data.titulo,
        data.sinopsis,
        data.tipo_contenido,
        data.anio_estreno,
        data.duracion_minutos,
        normalizeContentRating(data.clasificacion_edad),
        data.url_poster,
        data.url_backdrop || null,
        data.url_video || null,
        data.fecha_estreno_disponible || null,
        'borrador',
      ]
    );

    const content = insertResult.rows[0];

    if (data.generos && data.generos.length > 0) {
      for (const generoNombre of data.generos) {
        await client.query(
          `INSERT INTO contenido_generos (contenido_id, genero_id)
           SELECT $1, g.id FROM generos g WHERE g.nombre = $2`,
          [content.id, generoNombre]
        );
      }
    }

    await client.query('COMMIT');

    const generosResult = await pool.query(
      `SELECT ARRAY_AGG(DISTINCT g.nombre) FILTER (WHERE g.nombre IS NOT NULL) as generos
       FROM contenido_generos cg
       JOIN generos g ON cg.genero_id = g.id
       WHERE cg.contenido_id = $1`,
      [content.id]
    );
    content.generos = generosResult.rows[0]?.generos || [];

    return { success: true, data: normalizeDates(content) };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in createContent:', error);
    return { success: false, data: null, error_message: 'Error al crear contenido' };
  } finally {
    client.release();
  }
}

export async function updateContent(id: string, data: {
  titulo?: string;
  sinopsis?: string;
  tipo_contenido?: string;
  anio_estreno?: number;
  duracion_minutos?: number;
  clasificacion_edad?: string;
  url_poster?: string;
  url_backdrop?: string;
  url_video?: string;
  generos?: string[];
  fecha_estreno_disponible?: string;
  estado_publicacion?: string;
  admin_user_id?: string;
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await setAuditUserId(client, data.admin_user_id);

    const existing = await client.query('SELECT * FROM contenido WHERE id = $1 AND eliminado_en IS NULL', [id]);
    if (existing.rows.length === 0) {
      await client.query('ROLLBACK');
      return { success: false, data: null, error_message: 'Contenido no encontrado' };
    }

    const fields: string[] = [];
    const values: any[] = [];
    let idx = 1;

    const updatableFields: [string, string | undefined][] = [
      ['titulo', data.titulo],
      ['sinopsis', data.sinopsis],
      ['tipo_contenido', data.tipo_contenido],
      ['anio_estreno', data.anio_estreno !== undefined ? String(data.anio_estreno) : undefined],
      ['duracion_minutos', data.duracion_minutos !== undefined ? String(data.duracion_minutos) : undefined],
      ['clasificacion_edad', data.clasificacion_edad ? normalizeContentRating(data.clasificacion_edad) : undefined],
      ['url_poster', data.url_poster],
      ['url_backdrop', data.url_backdrop],
      ['url_video', data.url_video],
      ['fecha_estreno_disponible', data.fecha_estreno_disponible],
      ['estado_publicacion', data.estado_publicacion],
    ];

    for (const [col, val] of updatableFields) {
      if (val !== undefined && val !== '') {
        fields.push(`${col} = $${idx}`);
        values.push(val);
        idx++;
      }
    }

    if (fields.length > 0) {
      values.push(id);
      await client.query(
        `UPDATE contenido SET ${fields.join(', ')} WHERE id = $${idx}`,
        values
      );
    }

    if (data.generos !== undefined) {
      await client.query('DELETE FROM contenido_generos WHERE contenido_id = $1', [id]);
      for (const generoNombre of data.generos) {
        await client.query(
          `INSERT INTO contenido_generos (contenido_id, genero_id)
           SELECT $1, g.id FROM generos g WHERE g.nombre = $2`,
          [id, generoNombre]
        );
      }
    }

    await client.query('COMMIT');

    const contentResult = await client.query(
      `SELECT c.*,
              ARRAY_AGG(DISTINCT g.nombre) FILTER (WHERE g.nombre IS NOT NULL) as generos
       FROM contenido c
       LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
       LEFT JOIN generos g ON cg.genero_id = g.id
       WHERE c.id = $1
       GROUP BY c.id`,
      [id]
    );

    return { success: true, data: normalizeDates(contentResult.rows[0]) };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in updateContent:', error);
    return { success: false, data: null, error_message: 'Error al actualizar contenido' };
  } finally {
    client.release();
  }
}

export async function deleteContent(id: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE contenido
       SET estado_publicacion = 'eliminado', eliminado_en = NOW(), actualizado_en = NOW()
       WHERE id = $1 AND eliminado_en IS NULL`,
      [id]
    );

    if (result.rowCount === 0) {
      await client.query('ROLLBACK');
      return { success: false, error_message: 'Contenido no encontrado o ya eliminado' };
    }

    await client.query('COMMIT');

    return { success: true, data: null, error_message: '' };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in deleteContent:', error);
    return { success: false, error_message: 'Error al eliminar contenido' };
  } finally {
    client.release();
  }
}

export async function deleteContentAsAdmin(id: string, adminUserId?: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await setAuditUserId(client, adminUserId);

    const result = await client.query(
      `UPDATE contenido
       SET estado_publicacion = 'eliminado', eliminado_en = NOW(), actualizado_en = NOW()
       WHERE id = $1 AND eliminado_en IS NULL`,
      [id]
    );

    if (result.rowCount === 0) {
      await client.query('ROLLBACK');
      return { success: false, error_message: 'Contenido no encontrado o ya eliminado' };
    }

    await client.query('COMMIT');
    return { success: true, data: null, error_message: '', affected_count: result.rowCount };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in deleteContentAsAdmin:', error);
    return { success: false, error_message: 'Error al eliminar contenido' };
  } finally {
    client.release();
  }
}

export async function scheduleContent(id: string, fechaEstreno: string, adminUserId?: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await setAuditUserId(client, adminUserId);

    const result = await client.query(
      `UPDATE contenido
       SET estado_publicacion = 'programado',
           fecha_estreno_disponible = $1::TIMESTAMP,
           actualizado_en = NOW()
       WHERE id = $2 AND eliminado_en IS NULL`,
      [fechaEstreno, id]
    );

    if (result.rowCount === 0) {
      await client.query('ROLLBACK');
      return { success: false, data: null, error_message: 'Contenido no encontrado o eliminado' };
    }

    await client.query('COMMIT');

    const contentResult = await pool.query(
      `SELECT c.*,
              ARRAY_AGG(DISTINCT g.nombre) FILTER (WHERE g.nombre IS NOT NULL) as generos
       FROM contenido c
       LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
       LEFT JOIN generos g ON cg.genero_id = g.id
       WHERE c.id = $1
       GROUP BY c.id`,
      [id]
    );

    return { success: true, data: normalizeDates(contentResult.rows[0]) };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in scheduleContent:', error);
    return { success: false, data: null, error_message: 'Error al programar contenido' };
  } finally {
    client.release();
  }
}

export async function publishScheduledContent(id?: string, adminUserId?: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await setAuditUserId(client, adminUserId);

    let queryText: string;
    let params: any[];

    if (id) {
      queryText = `UPDATE contenido
                   SET estado_publicacion = 'publicado',
                       publicado_en = COALESCE(publicado_en, NOW()),
                       actualizado_en = NOW()
                   WHERE estado_publicacion = 'programado'
                     AND fecha_estreno_disponible IS NOT NULL
                     AND fecha_estreno_disponible <= NOW()
                     AND eliminado_en IS NULL
                     AND id = $1`;
      params = [id];
    } else {
      queryText = `UPDATE contenido
                   SET estado_publicacion = 'publicado',
                       publicado_en = COALESCE(publicado_en, NOW()),
                       actualizado_en = NOW()
                   WHERE estado_publicacion = 'programado'
                     AND fecha_estreno_disponible IS NOT NULL
                     AND fecha_estreno_disponible <= NOW()
                     AND eliminado_en IS NULL`;
      params = [];
    }

    const result = await client.query(queryText, params);
    await client.query('COMMIT');

    return { success: true, data: null, error_message: '', affected_count: result.rowCount };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in publishScheduledContent:', error);
    return { success: false, data: null, error_message: 'Error al publicar contenido programado' };
  } finally {
    client.release();
  }
}

export async function listAllContent(page = 1, limit = 20, estadoPublicacion?: string) {
  const offset = (page - 1) * limit;

  let countSql = 'SELECT COUNT(*) as total FROM contenido c';
  let dataSql = `
    SELECT c.id, c.titulo, c.sinopsis, c.tipo_contenido, c.anio_estreno,
           c.duracion_minutos, c.clasificacion_edad, c.url_poster, c.url_backdrop, c.url_video,
           ARRAY_AGG(DISTINCT g.nombre) FILTER (WHERE g.nombre IS NOT NULL) as generos,
           c.estado_publicacion, c.fecha_estreno_disponible, c.publicado_en,
           c.creado_en, c.actualizado_en, c.eliminado_en
    FROM contenido c
    LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
    LEFT JOIN generos g ON cg.genero_id = g.id
  `;

  const params: any[] = [];
  let whereClause = ' WHERE 1=1';

  if (estadoPublicacion) {
    whereClause += ` AND c.estado_publicacion = $1`;
    params.push(estadoPublicacion);
  } else {
    whereClause += ` AND c.eliminado_en IS NULL`;
  }

  countSql += whereClause;
  dataSql += whereClause;
  dataSql += ` GROUP BY c.id ORDER BY c.actualizado_en DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);

  const [countResult, dataResult] = await Promise.all([
    pool.query(countSql, params.slice(0, estadoPublicacion ? 1 : 0)),
    pool.query(dataSql, params),
  ]);

  const rows = await Promise.all(dataResult.rows.map(async (row: any) => {
    const repartoResult = await pool.query(
      `SELECT p.id, p.nombre, rc.rol_nombre, rc.personaje_nombre
       FROM reparto_contenido rc
       JOIN personas p ON rc.reparto_id = p.id
       WHERE rc.contenido_id = $1
       ORDER BY rc.rol_nombre, p.nombre`,
      [row.id]
    );

    let temporadas: any[] = [];
    if (row.tipo_contenido === 'serie') {
      const temporadasResult = await pool.query(
        `SELECT id, numero_temporada, titulo, anio_estreno
         FROM temporadas
         WHERE contenido_id = $1
         ORDER BY numero_temporada`,
        [row.id]
      );

      temporadas = await Promise.all(temporadasResult.rows.map(async (temporada: any) => {
        const episodiosResult = await pool.query(
          `SELECT id, numero_episodio, titulo, sinopsis, url_video
           FROM episodios
           WHERE temporada_id = $1
           ORDER BY numero_episodio`,
          [temporada.id]
        );
        return { ...temporada, episodios: episodiosResult.rows };
      }));
    }

    return {
      ...row,
      reparto: repartoResult.rows,
      temporadas,
      fecha_estreno_disponible: row.fecha_estreno_disponible instanceof Date
        ? row.fecha_estreno_disponible.toISOString()
        : row.fecha_estreno_disponible,
      publicado_en: row.publicado_en instanceof Date
        ? row.publicado_en.toISOString()
        : row.publicado_en,
      creado_en: row.creado_en instanceof Date
        ? row.creado_en.toISOString()
        : row.creado_en,
      actualizado_en: row.actualizado_en instanceof Date
        ? row.actualizado_en.toISOString()
        : row.actualizado_en,
      eliminado_en: row.eliminado_en instanceof Date
        ? row.eliminado_en.toISOString()
        : row.eliminado_en,
    };
  }));

  return {
    success: true,
    total: parseInt(countResult.rows[0]?.total || '0', 10),
    data: rows,
  };
}

export async function getAuditLog(filters: {
  contenido_id?: string;
  accion?: string;
  desde?: string;
  hasta?: string;
  page?: number;
  limit?: number;
}) {
  const page = filters.page || 1;
  const limit = filters.limit || 20;
  const offset = (page - 1) * limit;

  let countSql = 'SELECT COUNT(*) as total FROM auditoria_contenido a';
  let dataSql = `
    SELECT a.id, a.tabla_afectada, a.contenido_id, a.usuario_admin_id, a.accion,
           a.estado_anterior, a.estado_nuevo, a.resumen_cambios::text AS resumen_cambios, a.creado_en::text AS creado_en
    FROM auditoria_contenido a
  `;

  const conditions: string[] = [];
  const params: any[] = [];
  let idx = 1;

  if (filters.contenido_id) {
    conditions.push(`a.contenido_id = $${idx}`);
    params.push(filters.contenido_id);
    idx++;
  }

  if (filters.accion) {
    conditions.push(`a.accion = $${idx}`);
    params.push(filters.accion);
    idx++;
  }

  if (filters.desde) {
    conditions.push(`a.creado_en >= $${idx}::TIMESTAMP`);
    params.push(filters.desde);
    idx++;
  }

  if (filters.hasta) {
    conditions.push(`a.creado_en <= $${idx}::TIMESTAMP`);
    params.push(filters.hasta);
    idx++;
  }

  const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';

  countSql += whereClause;
  dataSql += whereClause;
  dataSql += ` ORDER BY a.creado_en DESC LIMIT $${idx} OFFSET $${idx + 1}`;
  params.push(limit, offset);

  const [countResult, dataResult] = await Promise.all([
    pool.query(countSql, params.slice(0, params.length - 2)),
    pool.query(dataSql, params),
  ]);

  return {
    success: true,
    data: dataResult.rows,
    total: parseInt(countResult.rows[0]?.total || '0', 10),
  };
}

export async function saveSeriesContent(serieId: string, adminUserId: string | undefined, temporadas: Array<{
  numero_temporada: number;
  titulo?: string;
  anio_estreno?: number;
  episodios: Array<{
    numero_episodio: number;
    titulo?: string;
    sinopsis?: string;
    url_video?: string;
  }>;
}>) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await setAuditUserId(client, adminUserId);

    const check = await client.query(
      `SELECT id FROM contenido WHERE id = $1 AND tipo_contenido = 'serie' AND eliminado_en IS NULL`,
      [serieId]
    );
    if (check.rows.length === 0) {
      await client.query('ROLLBACK');
      return { success: false, data: null, error_message: 'Serie no encontrada' };
    }

    await client.query('DELETE FROM temporadas WHERE contenido_id = $1', [serieId]);

    for (const temp of temporadas) {
      const tRes = await client.query(
        `INSERT INTO temporadas (contenido_id, numero_temporada, titulo, anio_estreno)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [serieId, temp.numero_temporada, temp.titulo || null, temp.anio_estreno || null]
      );
      const tempId = tRes.rows[0].id;

      for (const ep of temp.episodios) {
        await client.query(
          `INSERT INTO episodios (temporada_id, numero_episodio, titulo, sinopsis, url_video)
           VALUES ($1, $2, $3, $4, $5)`,
          [tempId, ep.numero_episodio, ep.titulo || null, ep.sinopsis || null, ep.url_video || null]
        );
      }
    }

    await client.query('COMMIT');
    return { success: true, data: null, error_message: '', affected_count: temporadas.length };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in saveSeriesContent:', error);
    return { success: false, data: null, error_message: 'Error al guardar episodios' };
  } finally {
    client.release();
  }
}

function normalizeDates(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (obj instanceof Date) return obj.toISOString();
  if (Array.isArray(obj)) return obj.map(normalizeDates);
  if (typeof obj === 'object') {
    const result: any = {};
    for (const key of Object.keys(obj)) {
      result[key] = normalizeDates(obj[key]);
    }
    return result;
  }
  return obj;
}
