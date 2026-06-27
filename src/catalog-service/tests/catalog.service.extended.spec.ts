import { pool } from '../src/config/database';

jest.mock('../src/config/database', () => ({
  pool: {
    query: jest.fn(),
    connect: jest.fn(),
  },
  query: jest.fn(),
  testConnection: jest.fn(),
}));

import {
  getGenres,
  getFilters,
  searchContent,
  getContentDetail,
  createContent,
  updateContent,
  deleteContent,
  deleteContentAsAdmin,
  scheduleContent,
  publishScheduledContent,
  listAllContent,
  getAuditLog,
  saveSeriesContent,
} from '../src/services/catalog.service';

describe('CatalogService - extended coverage', () => {
  let mockClient: any;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});

    mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };
    (pool.connect as jest.Mock).mockResolvedValue(mockClient);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('normalizeContentRating - through createContent', () => {
    const baseContent = {
      titulo: 'T',
      sinopsis: 'S',
      tipo_contenido: 'pelicula',
      anio_estreno: 2024,
      duracion_minutos: 100,
      url_poster: 'http://p',
      generos: [],
    };

    it('normaliza G variantes', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: '1', generos: [] }] }) // INSERT
        .mockResolvedValueOnce(undefined); // COMMIT
      (pool.query as jest.Mock).mockResolvedValue({ rows: [{ generos: [] }] });

      const result = await createContent({ ...baseContent, clasificacion_edad: 'general' });
      expect(result.success).toBe(true);
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO contenido'),
        expect.arrayContaining(['G'])
      );
    });

    it('normaliza PG-13 variantes', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce({ rows: [{ id: '1', generos: [] }] })
        .mockResolvedValueOnce(undefined);
      (pool.query as jest.Mock).mockResolvedValue({ rows: [{ generos: [] }] });

      const result = await createContent({ ...baseContent, clasificacion_edad: '13+' });
      expect(result.success).toBe(true);
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO contenido'),
        expect.arrayContaining(['PG-13'])
      );
    });

    it('normaliza R variantes', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce({ rows: [{ id: '1', generos: [] }] })
        .mockResolvedValueOnce(undefined);
      (pool.query as jest.Mock).mockResolvedValue({ rows: [{ generos: [] }] });

      const result = await createContent({ ...baseContent, clasificacion_edad: '18+' });
      expect(result.success).toBe(true);
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO contenido'),
        expect.arrayContaining(['R'])
      );
    });

    it('lanza error con clasificación inválida', async () => {
      mockClient.query.mockResolvedValueOnce(undefined); // BEGIN

      const result = await createContent({ ...baseContent, clasificacion_edad: 'XYZ' });
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Error al crear contenido');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });

    it('usa PG cuando clasificacion_edad es undefined', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce({ rows: [{ id: '1', generos: [] }] })
        .mockResolvedValueOnce(undefined);
      (pool.query as jest.Mock).mockResolvedValue({ rows: [{ generos: [] }] });

      const data: any = { ...baseContent };
      delete data.clasificacion_edad;
      const result = await createContent(data);
      expect(result.success).toBe(true);
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO contenido'),
        expect.arrayContaining(['PG'])
      );
    });
  });

  describe('getContentDetail - catch branches', () => {
    it('maneja error en query de reparto (asigna array vacío)', async () => {
      const mockContent = { id: '1', titulo: 'X', tipo_contenido: 'pelicula', generos: [] };
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockContent] })
        .mockRejectedValueOnce(new Error('reparto fail'));

      const result = await getContentDetail({ id: '1' });
      expect(result.success).toBe(true);
      expect(result.data.reparto).toEqual([]);
    });

    it('maneja error en query de temporadas de serie (asigna array vacío)', async () => {
      const mockContent = { id: '1', titulo: 'S', tipo_contenido: 'serie', generos: [] };
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockContent] })
        .mockResolvedValueOnce({ rows: [] })
        .mockRejectedValueOnce(new Error('temporadas fail'));

      const result = await getContentDetail({ id: '1' });
      expect(result.success).toBe(true);
      expect(result.data.temporadas).toEqual([]);
    });

    it('no consulta temporadas si tipo_contenido no es serie', async () => {
      const mockContent = { id: '1', titulo: 'P', tipo_contenido: 'pelicula', generos: [] };
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [mockContent] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await getContentDetail({ id: '1' });
      expect(result.success).toBe(true);
      expect(result.data.temporadas).toBeNull();
    });
  });

  describe('createContent - extended', () => {
    const baseContent = {
      titulo: 'T',
      sinopsis: 'S',
      tipo_contenido: 'pelicula',
      anio_estreno: 2024,
      duracion_minutos: 100,
      clasificacion_edad: 'PG',
      url_poster: 'http://p',
    };

    it('crea sin géneros', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: '1', generos: [] }] }) // INSERT
        .mockResolvedValueOnce(undefined); // COMMIT
      (pool.query as jest.Mock).mockResolvedValue({ rows: [{ generos: [] }] });

      const result = await createContent(baseContent as any);
      expect(result.success).toBe(true);
    });

    it('setAuditUserId sin admin_user_id', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: '1', generos: [] }] })
        .mockResolvedValueOnce(undefined);
      (pool.query as jest.Mock).mockResolvedValue({ rows: [{ generos: [] }] });

      const result = await createContent({ ...baseContent, admin_user_id: undefined } as any);
      expect(result.success).toBe(true);
      // No se llama set_config si no hay admin_user_id
      const setConfigCalls = mockClient.query.mock.calls.filter(
        (c: any[]) => typeof c[0] === 'string' && c[0].includes('set_config')
      );
      expect(setConfigCalls).toHaveLength(0);
    });
  });

  describe('updateContent - extended', () => {
    it('rollback cuando hay error en transacción', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: '1' }] }) // SELECT existing (no admin_user_id, no set_config)
        .mockRejectedValueOnce(new Error('UPDATE fail')); // UPDATE

      const result = await updateContent('1', { titulo: 'X' });
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Error al actualizar contenido');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });

    it('no ejecuta UPDATE si no hay campos para actualizar pero si generos', async () => {
      const mockExisting = { rows: [{ id: '1' }] };
      const mockUpdated = { rows: [{ id: '1', generos: ['A'] }] };
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(mockExisting) // SELECT existing
        .mockResolvedValueOnce(undefined) // DELETE generos
        .mockResolvedValueOnce(undefined) // INSERT genero
        .mockResolvedValueOnce(undefined) // COMMIT
        .mockResolvedValueOnce(mockUpdated); // SELECT final
      (pool.query as jest.Mock).mockResolvedValue(mockUpdated);

      const result = await updateContent('1', { generos: ['A'] });
      expect(result.success).toBe(true);
    });

    it('no ejecuta UPDATE ni toca generos si no hay cambios', async () => {
      const mockExisting = { rows: [{ id: '1' }] };
      const mockUpdated = { rows: [{ id: '1' }] };
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(mockExisting) // SELECT existing
        .mockResolvedValueOnce(undefined) // COMMIT
        .mockResolvedValueOnce(mockUpdated); // SELECT final
      (pool.query as jest.Mock).mockResolvedValue(mockUpdated);

      const result = await updateContent('1', {});
      expect(result.success).toBe(true);
    });

    it('incluye cambios de clasificacion_edad en UPDATE', async () => {
      const mockExisting = { rows: [{ id: '1' }] };
      const mockUpdated = { rows: [{ id: '1' }] };
      mockClient.query
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(mockExisting)
        .mockResolvedValueOnce({ rowCount: 1 })
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(mockUpdated);
      (pool.query as jest.Mock).mockResolvedValue(mockUpdated);

      const result = await updateContent('1', { clasificacion_edad: 'R' });
      expect(result.success).toBe(true);
    });
  });

  describe('deleteContent', () => {
    it('elimina contenido lógicamente', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 1 }) // UPDATE
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await deleteContent('1');
      expect(result.success).toBe(true);
      expect(result.data).toBeNull();
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
    });

    it('retorna error si contenido no existe', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 0 }); // UPDATE no rows

      const result = await deleteContent('999');
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Contenido no encontrado o ya eliminado');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });

    it('maneja error en transacción con rollback', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockRejectedValueOnce(new Error('DB fail')); // UPDATE throws

      const result = await deleteContent('1');
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Error al eliminar contenido');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('deleteContentAsAdmin - catch', () => {
    it('maneja error en transacción', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config
        .mockRejectedValueOnce(new Error('DB fail')); // UPDATE throws

      const result = await deleteContentAsAdmin('1', 'admin');
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Error al eliminar contenido');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });

    it('funciona sin adminUserId', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 1 }) // UPDATE
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await deleteContentAsAdmin('1');
      expect(result.success).toBe(true);
      expect(result.affected_count).toBe(1);
    });
  });

  describe('scheduleContent - extended', () => {
    it('retorna error si contenido no existe', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config
        .mockResolvedValueOnce({ rowCount: 0 }); // UPDATE no rows

      const result = await scheduleContent('999', '2025-01-01', 'admin');
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Contenido no encontrado o eliminado');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });

    it('maneja error en transacción', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config
        .mockRejectedValueOnce(new Error('DB fail')); // UPDATE throws

      const result = await scheduleContent('1', '2025-01-01', 'admin');
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Error al programar contenido');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });

    it('funciona sin adminUserId', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce({ rowCount: 1 })
        .mockResolvedValueOnce(undefined);
      (pool.query as jest.Mock).mockResolvedValue({ rows: [{ id: '1' }] });

      const result = await scheduleContent('1', '2025-01-01');
      expect(result.success).toBe(true);
    });
  });

  describe('publishScheduledContent - catch', () => {
    it('maneja error en transacción', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockRejectedValueOnce(new Error('DB fail')); // UPDATE throws

      const result = await publishScheduledContent('1', 'admin');
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Error al publicar contenido programado');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });

    it('funciona sin id ni adminUserId', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rowCount: 0 }) // UPDATE
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await publishScheduledContent();
      expect(result.success).toBe(true);
      expect(result.affected_count).toBe(0);
    });
  });

  describe('listAllContent - extended', () => {
    it('procesa series con temporadas y episodios', async () => {
      const mockCount = { rows: [{ total: '1' }] };
      const mockData = {
        rows: [{ id: '1', titulo: 'Serie1', tipo_contenido: 'serie' }],
      };
      const mockReparto = { rows: [{ id: 'r1', nombre: 'Actor 1' }] };
      const mockTemporadas = { rows: [{ id: 't1', numero_temporada: 1, titulo: 'T1' }] };
      const mockEpisodios = { rows: [{ id: 'e1', numero_episodio: 1, titulo: 'E1' }] };

      (pool.query as jest.Mock)
        .mockResolvedValueOnce(mockCount)
        .mockResolvedValueOnce(mockData)
        .mockResolvedValueOnce(mockReparto)
        .mockResolvedValueOnce(mockTemporadas)
        .mockResolvedValueOnce(mockEpisodios);

      const result = await listAllContent(1, 10);
      expect(result.success).toBe(true);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].temporadas).toBeDefined();
      expect(result.data[0].temporadas[0].episodios).toBeDefined();
    });

    it('convierte fechas Date a ISO string', async () => {
      const fecha = new Date('2024-01-01T00:00:00Z');
      const mockCount = { rows: [{ total: '1' }] };
      const mockData = {
        rows: [
          {
            id: '1',
            titulo: 'C',
            tipo_contenido: 'pelicula',
            fecha_estreno_disponible: fecha,
            publicado_en: fecha,
            creado_en: fecha,
            actualizado_en: fecha,
            eliminado_en: fecha,
          },
        ],
      };
      (pool.query as jest.Mock)
        .mockResolvedValueOnce(mockCount)
        .mockResolvedValueOnce(mockData)
        .mockResolvedValueOnce({ rows: [] });

      const result = await listAllContent(1, 10);
      expect(result.data[0].fecha_estreno_disponible).toBe(fecha.toISOString());
      expect(result.data[0].publicado_en).toBe(fecha.toISOString());
      expect(result.data[0].creado_en).toBe(fecha.toISOString());
      expect(result.data[0].actualizado_en).toBe(fecha.toISOString());
      expect(result.data[0].eliminado_en).toBe(fecha.toISOString());
    });

    it('retorna total 0 cuando count está vacío', async () => {
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await listAllContent(1, 10);
      expect(result.total).toBe(0);
    });
  });

  describe('getAuditLog - extended', () => {
    it('filtra por fecha desde', async () => {
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ total: '1' }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await getAuditLog({ desde: '2024-01-01' });
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('a.creado_en >= $1::TIMESTAMP'),
        expect.arrayContaining(['2024-01-01'])
      );
      expect(result.success).toBe(true);
    });

    it('filtra por fecha hasta', async () => {
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ total: '1' }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await getAuditLog({ hasta: '2024-12-31' });
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('a.creado_en <= $1::TIMESTAMP'),
        expect.arrayContaining(['2024-12-31'])
      );
      expect(result.success).toBe(true);
    });

    it('combina múltiples filtros', async () => {
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ total: '1' }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await getAuditLog({
        contenido_id: 'c1',
        accion: 'CREATE',
        desde: '2024-01-01',
        hasta: '2024-12-31',
      });
      expect(result.success).toBe(true);
    });

    it('usa valores por defecto para page y limit', async () => {
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ total: '0' }] })
        .mockResolvedValueOnce({ rows: [] });

      const result = await getAuditLog({});
      expect(result.total).toBe(0);
      expect(result.data).toEqual([]);
    });
  });

  describe('saveSeriesContent - catch', () => {
    it('maneja error en transacción', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce(undefined) // set_config
        .mockResolvedValueOnce({ rows: [{ id: 's1' }] }) // CHECK
        .mockResolvedValueOnce(undefined) // DELETE
        .mockRejectedValueOnce(new Error('INSERT fail')); // INSERT temporada throws

      const result = await saveSeriesContent('s1', 'admin', [
        { numero_temporada: 1, episodios: [{ numero_episodio: 1 }] },
      ]);
      expect(result.success).toBe(false);
      expect(result.error_message).toBe('Error al guardar episodios');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });

    it('funciona sin adminUserId y sin campos opcionales', async () => {
      mockClient.query
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: 's1' }] }) // CHECK
        .mockResolvedValueOnce(undefined) // DELETE
        .mockResolvedValueOnce({ rows: [{ id: 't1' }] }) // INSERT temporada
        .mockResolvedValueOnce(undefined) // INSERT episodio
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await saveSeriesContent('s1', undefined, [
        { numero_temporada: 1, episodios: [{ numero_episodio: 1 }] },
      ]);
      expect(result.success).toBe(true);
    });
  });

  describe('getGenres edge cases', () => {
    it('retorna data vacía', async () => {
      (pool.query as jest.Mock).mockResolvedValue({ rows: [] });
      const result = await getGenres();
      expect(result.success).toBe(true);
      expect(result.data).toEqual([]);
    });
  });

  describe('getFilters edge cases', () => {
    it('retorna listas vacías', async () => {
      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] });
      const result = await getFilters();
      expect(result.generos).toEqual([]);
      expect(result.anios).toEqual([]);
    });
  });

  describe('searchContent - edge cases', () => {
    it('maneja error de base de datos', async () => {
      (pool.query as jest.Mock).mockRejectedValue(new Error('DB fail'));
      await expect(searchContent({ q: 'test' })).rejects.toThrow('DB fail');
    });
  });
});
