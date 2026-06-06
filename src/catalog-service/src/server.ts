import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8001;

// Configuración de base de datos
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'catalog_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'admin123',
  max: 10,
});

// Middleware
app.use(cors());
app.use(express.json());

// Logging
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'healthy', 
    service: 'catalog-service',
    timestamp: new Date().toISOString()
  });
});

// GET /api/v1/search/genres - Obtener todos los géneros
app.get('/api/v1/search/genres', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT id, nombre FROM generos ORDER BY nombre'
    );
    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching genres:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch genres' 
    });
  }
});

// GET /api/v1/search/filters - Obtener opciones de filtro
app.get('/api/v1/search/filters', async (req: Request, res: Response) => {
  try {
    const [genresResult, yearsResult] = await Promise.all([
      pool.query('SELECT DISTINCT nombre FROM generos ORDER BY nombre'),
      pool.query('SELECT DISTINCT anio_estreno FROM contenido WHERE anio_estreno IS NOT NULL ORDER BY anio_estreno DESC')
    ]);
    
    res.json({
      success: true,
      data: {
        generos: genresResult.rows.map(r => r.nombre),
        anios: yearsResult.rows.map(r => r.anio_estreno)
      }
    });
  } catch (error) {
    console.error('Error fetching filters:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch filter options' 
    });
  }
});

// GET /api/v1/search/content - Búsqueda de contenido
app.get('/api/v1/search/content', async (req: Request, res: Response) => {
  try {
    const { q, tipo, genero, anio_desde, anio_hasta } = req.query;
    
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
    
    const params: any[] = [];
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
      params.push(parseInt(anio_desde as string));
      paramIndex++;
    }
    
    if (anio_hasta) {
      sql += ` AND c.anio_estreno <= $${paramIndex}`;
      params.push(parseInt(anio_hasta as string));
      paramIndex++;
    }
    
    sql += ` GROUP BY c.id ORDER BY c.titulo LIMIT 50`;
    
    const result = await pool.query(sql, params);
    
    res.json({
      success: true,
      total: result.rowCount,
      data: result.rows
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Search failed' 
    });
  }
});

// GET /api/v1/search/content/:id - Detalle de contenido
app.get('/api/v1/search/content/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Obtener contenido básico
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
      return res.status(404).json({ 
        success: false, 
        error: 'Content not found' 
      });
    }
    
    const content = contentResult.rows[0];
    
    // Obtener reparto (si existe la tabla)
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
    
    // Obtener temporadas (si es serie y existe la tabla)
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
    
    res.json({
      success: true,
      data: content
    });
  } catch (error) {
    console.error('Error fetching content detail:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch content details' 
    });
  }
});

// POST /api/v1/search/content - Búsqueda avanzada
app.post('/api/v1/search/content', async (req: Request, res: Response) => {
  try {
    const { query: searchQuery, filters } = req.body;
    
    let sql = `
      SELECT 
        c.id, c.titulo, c.sinopsis, c.tipo_contenido, c.anio_estreno,
        c.duracion_minutos, c.clasificacion_edad, c.url_poster,
        COALESCE((SELECT AVG(calificacion) FROM calificaciones WHERE contenido_id = c.id), 0) as calificacion_promedio,
        ARRAY_AGG(DISTINCT g.nombre) as generos
      FROM contenido c
      LEFT JOIN contenido_generos cg ON c.id = cg.contenido_id
      LEFT JOIN generos g ON cg.genero_id = g.id
      WHERE 1=1
    `;
    
    const params: any[] = [];
    let paramIndex = 1;
    
    if (searchQuery) {
      sql += ` AND (c.titulo ILIKE $${paramIndex} OR c.sinopsis ILIKE $${paramIndex})`;
      params.push(`%${searchQuery}%`);
      paramIndex++;
    }
    
    if (filters?.tipo) {
      sql += ` AND c.tipo_contenido = $${paramIndex}`;
      params.push(filters.tipo);
      paramIndex++;
    }
    
    if (filters?.generos && filters.generos.length > 0) {
      sql += ` AND g.nombre = ANY($${paramIndex}::text[])`;
      params.push(filters.generos);
      paramIndex++;
    }
    
    sql += ` GROUP BY c.id ORDER BY c.titulo LIMIT 50`;
    
    const result = await pool.query(sql, params);
    
    res.json({
      success: true,
      total: result.rowCount,
      data: result.rows
    });
  } catch (error) {
    console.error('Advanced search error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Advanced search failed' 
    });
  }
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ 
    success: false, 
    error: 'Endpoint not found' 
  });
});

// Iniciar servidor
async function startServer() {
  try {
    // Test database connection
    await pool.query('SELECT NOW()');
    console.log('Database connected successfully');
    
    app.listen(PORT, () => {
      console.log(`Catalog service running on http://localhost:${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
      console.log(`Search endpoint: http://localhost:${PORT}/api/v1/search/content?q=inception`);
      console.log(`Genres endpoint: http://localhost:${PORT}/api/v1/search/genres`);
    });
  } catch (error) {
    console.error(' Failed to start server:', error);
    process.exit(1);
  }
}

startServer();