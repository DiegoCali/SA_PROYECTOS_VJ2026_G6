import { pool } from '../src/config/database';

// Mock completo de la base de datos
jest.mock('../src/config/database', () => ({
  pool: {
    query: jest.fn(),
    connect: jest.fn(),
  },
  query: jest.fn(),
  testConnection: jest.fn(),
}));

// Mock de bcrypt no es necesario aquí

import {
  getGenres,
  getFilters,
  searchContent,
  getContentDetail,
  createContent,
  updateContent,
  deleteContentAsAdmin,
  scheduleContent,
  listAllContent,
  getAuditLog,
  publishScheduledContent,
  saveSeriesContent,
} from '../src/services/catalog.service';

describe('CatalogService', () => {
  let mockClient: any;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock del cliente para transacciones
    mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };
    (pool.connect as jest.Mock).mockResolvedValue(mockClient);
  });

  describe('getGenres', () => {
    it('retorna lista de géneros ordenados', async () => {
      const mockGenres = [
        { id: '1', nombre: 'Acción' },
        { id: '2', nombre: 'Comedia' },
        { id: '3', nombre: 'Drama' },
      ];
      (pool.query as jest.Mock).mockResolvedValue({ rows: mockGenres });

      const result = await getGenres();

      expect(pool.query).toHaveBeenCalledWith(
        'SELECT id, nombre FROM generos ORDER BY nombre'
      );
      expect(result).toEqual({
        success: true,
        data: mockGenres,
      });
    });

    it('maneja errores de base de datos', async () => {
      (pool.query as jest.Mock).mockRejectedValue(new Error('DB error'));

      await expect(getGenres()).rejects.toThrow('DB error');
    });
  });

  describe('getFilters', () => {
    it('retorna géneros y años únicos', async () => {
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ nombre: 'Acción' }, { nombre: 'Drama' }] })
        .mockResolvedValueOnce({ rows: [{ anio_estreno: 2024 }, { anio_estreno: 2023 }] });

      const result = await getFilters();

      expect(result).toEqual({
        generos: ['Acción', 'Drama'],
        anios: [2024, 2023], // ORDER BY DESC
      });
    });
  });

  describe('searchContent', () => {
    const mockSearchResult = {
      rows: [
        {
          id: '1',
          titulo: 'Inception',
          sinopsis: 'A thief who steals secrets...',
          tipo_contenido: 'pelicula',
          anio_estreno: 2010,
          duracion_minutos: 148,
          clasificacion_edad: 'PG-13',
          url_poster: 'http://example.com/poster.jpg',
          generos: ['Acción', 'Ciencia Ficción'],
        },
      ],
      rowCount: 1,
    };

    it('busca contenido por título', async () => {
      (pool.query as jest.Mock).mockResolvedValue(mockSearchResult);

      const result = await searchContent({ q: 'Inception' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('c.titulo ILIKE'),
        expect.arrayContaining(['%Inception%'])
      );
      expect(result).toEqual({
        success: true,
        total: 1,
        data: mockSearchResult.rows,
      });
    });

    it('filtra por tipo de contenido', async () => {
      (pool.query as jest.Mock).mockResolvedValue(mockSearchResult);

      await searchContent({ tipo: 'pelicula' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('c.tipo_contenido = $'),
        expect.arrayContaining(['pelicula'])
      );
    });

    it('filtra por género', async () => {
      (pool.query as jest.Mock).mockResolvedValue(mockSearchResult);

      await searchContent({ genero: 'Acción' });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('HAVING $'),
        expect.arrayContaining(['Acción'])
      );
    });

    it('filtra por rango de años', async () => {
      (pool.query as jest.Mock).mockResolvedValue(mockSearchResult);

      await searchContent({ anio_desde: 2020, anio_hasta: 2024 });

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('c.anio_estreno >= $'),
        expect.arrayContaining([2020, 2024])
      );
    });

    it('maneja búsqueda sin resultados', async () => {
      (pool.query as jest.Mock).mockResolvedValue({ rows: [], rowCount: 0 });

      const result = await searchContent({ q: 'noexiste' });

      expect(result).toEqual({
        success: true,
        total: 0,
        data: [],
      });
    });
  });

  describe('getContentDetail', () => {
    const mockContent = {
      id: '1',
      titulo: 'Inception',
      tipo_contenido: 'pelicula',
      generos: ['Acción'],
    };

    it('retorna detalle de contenido existente', async () => {
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockContent] })
        .mockResolvedValueOnce({ rows: [] }) // reparto
        .mockResolvedValueOnce({ rows: [] }); // temporadas

      const result = await getContentDetail({ id: '1' });

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('retorna error si contenido no existe', async () => {
      (pool.query as jest.Mock).mockResolvedValue({ rows: [] });

      const result = await getContentDetail({ id: '999' });

      expect(result).toEqual({
        success: false,
        data: null,
      });
    });

    it('incluye reparto cuando existe', async () => {
      const mockReparto = [{ id: 'r1', nombre: 'Leonardo DiCaprio', rol_nombre: 'Actor', personaje_nombre: 'Cobb' }];
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockContent] })
        .mockResolvedValueOnce({ rows: mockReparto });

      const result = await getContentDetail({ id: '1' });

      expect(result.data.reparto).toEqual(mockReparto);
    });

    it('incluye temporadas para series', async () => {
      const mockSerie = { ...mockContent, tipo_contenido: 'serie' };
      const mockTemporadas = [{ id: 't1', numero_temporada: 1, titulo: 'Temporada 1', anio_estreno: 2023 }];
      const mockEpisodios = [{ id: 'e1', numero_episodio: 1, titulo: 'Episodio 1', sinopsis: '...' }];

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockSerie] })
        .mockResolvedValueOnce({ rows: [] }) // reparto
        .mockResolvedValueOnce({ rows: mockTemporadas })
        .mockResolvedValueOnce({ rows: mockEpisodios });

      const result = await getContentDetail({ id: '1' });

      expect(result.data.temporadas).toBeDefined();
    });
  });

  describe('createContent', () => {
    const newContent = {
      titulo: 'Nueva Película',
      sinopsis: 'Sinopsis de prueba',
      tipo_contenido: 'pelicula',
      anio_estreno: 2024,
      duracion_minutos: 120,
      clasificacion_edad: 'PG-13',
      url_poster: 'http://example.com/poster.jpg',
      generos: ['Acción', 'Drama'],
    };

    it('crea contenido exitosamente', async () => {
      const mockInsertResult = { rows: [{ id: 'new-id', ...newContent }] };
      const mockGenerosResult = { rows: [{ generos: ['Acción', 'Drama'] }] };

      mockClient.query.mockResolvedValueOnce(undefined); // BEGIN
      mockClient.query.mockResolvedValueOnce(mockInsertResult);
      mockClient.query.mockResolvedValueOnce(undefined); // género 1
      mockClient.query.mockResolvedValueOnce(undefined); // género 2
      mockClient.query.mockResolvedValueOnce(undefined); // COMMIT

      (pool.query as jest.Mock).mockResolvedValue(mockGenerosResult);

      const result = await createContent(newContent);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('maneja error en transacción', async () => {
      mockClient.query.mockRejectedValueOnce(new Error('DB error'));

      const result = await createContent(newContent);

      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Error al crear contenido');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('updateContent', () => {
    const updateData = {
      titulo: 'Título Actualizado',
      generos: ['Comedia'],
    };

    it('actualiza contenido existente', async () => {
      const mockExisting = { rows: [{ id: '1' }] };
      const mockUpdated = { rows: [{ id: '1', ...updateData, generos: ['Comedia'] }] };

      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(mockExisting) // SELECT existing
        .mockResolvedValueOnce({ rowCount: 1 }) // UPDATE
        .mockResolvedValueOnce(undefined) // DELETE generos
        .mockResolvedValueOnce(undefined) // INSERT genero
        .mockResolvedValueOnce(undefined) // COMMIT
        .mockResolvedValueOnce(mockUpdated); // SELECT final

      (pool.query as jest.Mock).mockResolvedValue(mockUpdated);

      const result = await updateContent('1', updateData);

      expect(result.success).toBe(true);
    });

    it('retorna error si contenido no existe', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [] }); // SELECT existing - no rows

      const result = await updateContent('999', updateData);

      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Contenido no encontrado');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('deleteContentAsAdmin', () => {
    it('elimina contenido lógicamente', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config(app.user_id)
        .mockResolvedValueOnce({ rowCount: 1 }) // UPDATE
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await deleteContentAsAdmin('1', 'admin-123');

      expect(result.success).toBe(true);
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('estado_publicacion = \'eliminado\''),
        expect.any(Array)
      );
    });

    it('retorna error si contenido no existe', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config(app.user_id)
        .mockResolvedValueOnce({ rowCount: 0 }); // UPDATE - no rows affected

      const result = await deleteContentAsAdmin('999', 'admin-123');

      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Contenido no encontrado o ya eliminado');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('scheduleContent', () => {
    it('programa contenido para publicación futura', async () => {
      const fechaEstreno = '2025-01-01T00:00:00Z';
      const mockUpdated = { rows: [{ id: '1', estado_publicacion: 'programado' }] };

      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config(app.user_id)
        .mockResolvedValueOnce({ rowCount: 1 }) // UPDATE
        .mockResolvedValueOnce(undefined); // COMMIT

      (pool.query as jest.Mock).mockResolvedValue(mockUpdated);

      const result = await scheduleContent('1', fechaEstreno, 'admin-123');

      expect(result.success).toBe(true);
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('estado_publicacion = \'programado\''),
        expect.arrayContaining([fechaEstreno, '1'])
      );
    });
  });

  describe('publishScheduledContent', () => {
    it('publica contenido programado específico', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config(app.user_id)
        .mockResolvedValueOnce({ rowCount: 1 }) // UPDATE
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await publishScheduledContent('1', 'admin-123');

      expect(result.success).toBe(true);
      expect(result.affected_count).toBe(1);
    });

    it('publica todo contenido programado vencido (sin id)', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config(app.user_id)
        .mockResolvedValueOnce({ rowCount: 5 }) // UPDATE - 5 contenidos publicados
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await publishScheduledContent(undefined, 'admin-123');

      expect(result.success).toBe(true);
      expect(result.affected_count).toBe(5);
    });
  });

  describe('listAllContent', () => {
    it('lista contenido con paginación', async () => {
      const mockCount = { rows: [{ total: '10' }] };
      const mockData = { rows: [{ id: '1', titulo: 'Content 1' }] };

      (pool.query as jest.Mock)
        .mockResolvedValueOnce(mockCount)
        .mockResolvedValueOnce(mockData)
        .mockResolvedValueOnce({ rows: [] }) // reparto para cada item
        .mockResolvedValueOnce({ rows: [] }); // temporadas

      const result = await listAllContent(1, 10);

      expect(result.success).toBe(true);
      expect(result.total).toBe(10);
      expect(result.data).toHaveLength(1);
    });

    it('filtra por estado de publicación', async () => {
      const mockCount = { rows: [{ total: '5' }] };
      const mockData = { rows: [] };

      (pool.query as jest.Mock)
        .mockResolvedValueOnce(mockCount)
        .mockResolvedValueOnce(mockData);

      await listAllContent(1, 10, 'borrador');

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('AND c.estado_publicacion = $1'),
        expect.arrayContaining(['borrador'])
      );
    });
  });

  describe('getAuditLog', () => {
    it('retorna log de auditoría con filtros', async () => {
      const mockCount = { rows: [{ total: '3' }] };
      const mockLogs = {
        rows: [
          { id: '1', accion: 'PUBLISH', contenido_id: 'c1', creado_en: '2024-01-01' },
        ],
      };

      (pool.query as jest.Mock)
        .mockResolvedValueOnce(mockCount)
        .mockResolvedValueOnce(mockLogs);

      const result = await getAuditLog({
        contenido_id: 'c1',
        accion: 'PUBLISH',
        page: 1,
        limit: 10,
      });

      expect(result.success).toBe(true);
      expect(result.total).toBe(3);
      expect(result.data).toEqual(mockLogs.rows);
    });
  });

  describe('saveSeriesContent', () => {
    const temporadasData = [
      {
        numero_temporada: 1,
        titulo: 'Temporada 1',
        anio_estreno: 2024,
        episodios: [
          { numero_episodio: 1, titulo: 'Episodio 1', sinopsis: '...', url_video: 'http://example.com/video.mp4' },
          { numero_episodio: 2, titulo: 'Episodio 2', sinopsis: '...', url_video: 'http://example.com/video2.mp4' },
        ],
      },
    ];

    it('guarda temporadas y episodios de serie', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config(app.user_id)
        .mockResolvedValueOnce({ rows: [{ id: 'serie-1' }] }) // CHECK serie exists
        .mockResolvedValueOnce(undefined) // DELETE existing
        .mockResolvedValueOnce({ rows: [{ id: 'temp-1' }] }) // INSERT temporada
        .mockResolvedValueOnce(undefined) // INSERT episodio 1
        .mockResolvedValueOnce(undefined) // INSERT episodio 2
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await saveSeriesContent('serie-1', 'admin-123', temporadasData);

      expect(result.success).toBe(true);
      expect(result.affected_count).toBe(1);
    });

    it('retorna error si la serie no existe', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config(app.user_id)
        .mockResolvedValueOnce({ rows: [] }); // CHECK serie exists - no rows

      const result = await saveSeriesContent('serie-inexistente', 'admin-123', temporadasData);

      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Serie no encontrada');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });
});