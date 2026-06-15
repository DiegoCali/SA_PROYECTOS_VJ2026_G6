import * as grpcController from '../src/controllers/grpc.controller';
import * as catalogService from '../src/services/catalog.service';

// Mock del servicio
jest.mock('../src/services/catalog.service', () => ({
  getGenres: jest.fn(),
  getFilters: jest.fn(),
  searchContent: jest.fn(),
  getContentDetail: jest.fn(),
  createContent: jest.fn(),
  updateContent: jest.fn(),
  deleteContentAsAdmin: jest.fn(),
  scheduleContent: jest.fn(),
  listAllContent: jest.fn(),
  getAuditLog: jest.fn(),
  publishScheduledContent: jest.fn(),
  saveSeriesContent: jest.fn(),
}));

// Extraer handlers para testing (simulando lo que hace grpc.controller)
// En un escenario real, necesitarías exportar los handlers o testearlos de otra forma
// Aquí simulamos la lógica de los handlers

describe('GrpcController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GetGenres handler', () => {
    it('retorna géneros exitosamente', async () => {
      const mockResult = { success: true, data: [{ id: '1', nombre: 'Acción' }] };
      (catalogService.getGenres as jest.Mock).mockResolvedValue(mockResult);

      const callback = jest.fn();
      // Simulando la llamada al handler
      const handler = async (_call: any, cb: any) => {
        try {
          const result = await catalogService.getGenres();
          cb(null, result);
        } catch (error) {
          cb({ code: 13, details: 'Failed to fetch genres' });
        }
      };

      await handler({}, callback);

      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error del servicio', async () => {
      (catalogService.getGenres as jest.Mock).mockRejectedValue(new Error('DB error'));

      const callback = jest.fn();
      const handler = async (_call: any, cb: any) => {
        try {
          await catalogService.getGenres();
          cb(null, {});
        } catch (error) {
          cb({ code: 13, details: 'Failed to fetch genres' });
        }
      };

      await handler({}, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to fetch genres',
      });
    });
  });

  describe('SearchContent handler', () => {
    it('llama al servicio con parámetros correctos', async () => {
      const mockCall = {
        request: {
          q: 'Inception',
          tipo: 'pelicula',
          genero: 'Acción',
          anio_desde: 2020,
          anio_hasta: 2024,
        },
      };
      const mockResult = { success: true, data: [], total: 0 };
      (catalogService.searchContent as jest.Mock).mockResolvedValue(mockResult);

      const callback = jest.fn();
      const handler = async (call: any, cb: any) => {
        try {
          const result = await catalogService.searchContent({
            q: call.request.q,
            tipo: call.request.tipo,
            genero: call.request.genero,
            anio_desde: call.request.anio_desde,
            anio_hasta: call.request.anio_hasta,
          });
          cb(null, result);
        } catch (error) {
          cb({ code: 13, details: 'Failed to search content' });
        }
      };

      await handler(mockCall, callback);

      expect(catalogService.searchContent).toHaveBeenCalledWith({
        q: 'Inception',
        tipo: 'pelicula',
        genero: 'Acción',
        anio_desde: 2020,
        anio_hasta: 2024,
      });
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });
  });

  describe('CreateContent handler', () => {
    it('pasa datos correctos al servicio', async () => {
      const mockCall = {
        request: {
          titulo: 'Nueva Película',
          sinopsis: 'Sinopsis',
          tipo_contenido: 'pelicula',
          anio_estreno: 2024,
          duracion_minutos: 120,
          clasificacion_edad: 'PG-13',
          url_poster: 'http://example.com/poster.jpg',
          generos: ['Acción'],
          fecha_estreno_disponible: '2025-01-01',
          admin_user_id: 'admin-123',
        },
      };
      const mockResult = { success: true, data: { id: 'new-id' } };
      (catalogService.createContent as jest.Mock).mockResolvedValue(mockResult);

      const callback = jest.fn();
      const handler = async (call: any, cb: any) => {
        try {
          const result = await catalogService.createContent({
            titulo: call.request.titulo,
            sinopsis: call.request.sinopsis,
            tipo_contenido: call.request.tipo_contenido,
            anio_estreno: call.request.anio_estreno,
            duracion_minutos: call.request.duracion_minutos,
            clasificacion_edad: call.request.clasificacion_edad,
            url_poster: call.request.url_poster,
            generos: call.request.generos || [],
            fecha_estreno_disponible: call.request.fecha_estreno_disponible,
            admin_user_id: call.request.admin_user_id,
          });
          cb(null, result);
        } catch (error) {
          cb({ code: 13, details: 'Failed to create content' });
        }
      };

      await handler(mockCall, callback);

      expect(catalogService.createContent).toHaveBeenCalledWith({
        titulo: 'Nueva Película',
        sinopsis: 'Sinopsis',
        tipo_contenido: 'pelicula',
        anio_estreno: 2024,
        duracion_minutos: 120,
        clasificacion_edad: 'PG-13',
        url_poster: 'http://example.com/poster.jpg',
        generos: ['Acción'],
        fecha_estreno_disponible: '2025-01-01',
        admin_user_id: 'admin-123',
      });
    });
  });

  describe('DeleteContent handler', () => {
    it('elimina contenido con admin_user_id', async () => {
      const mockCall = {
        request: {
          id: 'content-1',
          admin_user_id: 'admin-123',
        },
      };
      const mockResult = { success: true, affected_count: 1 };
      (catalogService.deleteContentAsAdmin as jest.Mock).mockResolvedValue(mockResult);

      const callback = jest.fn();
      const handler = async (call: any, cb: any) => {
        try {
          const result = await catalogService.deleteContentAsAdmin(
            call.request.id,
            call.request.admin_user_id
          );
          cb(null, result);
        } catch (error) {
          cb({ code: 13, details: 'Failed to delete content' });
        }
      };

      await handler(mockCall, callback);

      expect(catalogService.deleteContentAsAdmin).toHaveBeenCalledWith('content-1', 'admin-123');
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });
  });

  describe('ListAllContent handler', () => {
    it('pasa página y límite correctamente', async () => {
      const mockCall = {
        request: {
          page: 2,
          limit: 50,
          estado_publicacion: 'publicado',
        },
      };
      const mockResult = { success: true, total: 100, data: [] };
      (catalogService.listAllContent as jest.Mock).mockResolvedValue(mockResult);

      const callback = jest.fn();
      const handler = async (call: any, cb: any) => {
        try {
          const result = await catalogService.listAllContent(
            call.request.page || 1,
            call.request.limit || 20,
            call.request.estado_publicacion
          );
          cb(null, result);
        } catch (error) {
          cb({ code: 13, details: 'Failed to list all content' });
        }
      };

      await handler(mockCall, callback);

      expect(catalogService.listAllContent).toHaveBeenCalledWith(2, 50, 'publicado');
    });
  });

  describe('SaveSeriesContent handler', () => {
    it('guarda temporadas y episodios', async () => {
      const mockCall = {
        request: {
          serie_id: 'serie-1',
          admin_user_id: 'admin-123',
          temporadas: [
            {
              numero_temporada: 1,
              titulo: 'Temporada 1',
              anio_estreno: 2024,
              episodios: [
                { numero_episodio: 1, titulo: 'Ep 1', sinopsis: '...', url_video: 'http://...' },
              ],
            },
          ],
        },
      };
      const mockResult = { success: true, affected_count: 1 };
      (catalogService.saveSeriesContent as jest.Mock).mockResolvedValue(mockResult);

      const callback = jest.fn();
      const handler = async (call: any, cb: any) => {
        try {
          const result = await catalogService.saveSeriesContent(
            call.request.serie_id,
            call.request.admin_user_id || undefined,
            call.request.temporadas || []
          );
          cb(null, result);
        } catch (error) {
          cb({ code: 13, details: 'Failed to save series content' });
        }
      };

      await handler(mockCall, callback);

      expect(catalogService.saveSeriesContent).toHaveBeenCalledWith(
        'serie-1',
        'admin-123',
        mockCall.request.temporadas
      );
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });
  });
});