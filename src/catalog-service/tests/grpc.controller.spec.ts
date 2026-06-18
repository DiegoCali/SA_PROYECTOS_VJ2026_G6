import { handlers } from '../src/controllers/grpc.controller';
import * as catalogService from '../src/services/catalog.service';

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

describe('GrpcController handlers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  describe('GetGenres', () => {
    it('retorna géneros exitosamente', async () => {
      const mockResult = { success: true, data: [{ id: '1', nombre: 'Acción' }] };
      (catalogService.getGenres as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();

      await handlers.GetGenres({}, callback);

      expect(catalogService.getGenres).toHaveBeenCalled();
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error del servicio', async () => {
      (catalogService.getGenres as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();

      await handlers.GetGenres({}, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to fetch genres',
      });
    });
  });

  describe('GetFilters', () => {
    it('retorna filtros exitosamente', async () => {
      const mockResult = { generos: ['Acción'], anios: [2024] };
      (catalogService.getFilters as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();

      await handlers.GetFilters({}, callback);

      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error del servicio', async () => {
      (catalogService.getFilters as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();

      await handlers.GetFilters({}, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to fetch filters',
      });
    });
  });

  describe('SearchContent', () => {
    it('busca contenido con parámetros', async () => {
      const mockResult = { success: true, data: [{ id: '1', titulo: 'Inception' }], total: 1 };
      (catalogService.searchContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: { q: 'Inception', tipo: 'pelicula', genero: 'Acción', anio_desde: 2020, anio_hasta: 2024 } };

      await handlers.SearchContent(call, callback);

      expect(catalogService.searchContent).toHaveBeenCalledWith({
        q: 'Inception', tipo: 'pelicula', genero: 'Acción', anio_desde: 2020, anio_hasta: 2024,
      });
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error en búsqueda', async () => {
      (catalogService.searchContent as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: { q: 'test' } };

      await handlers.SearchContent(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to search content',
      });
    });
  });

  describe('GetContentDetail', () => {
    it('retorna detalle de contenido', async () => {
      const mockResult = { success: true, data: { id: '1', titulo: 'Inception' } };
      (catalogService.getContentDetail as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: { id: '1' } };

      await handlers.GetContentDetail(call, callback);

      expect(catalogService.getContentDetail).toHaveBeenCalledWith({ id: '1' });
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error al obtener detalle', async () => {
      (catalogService.getContentDetail as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: { id: '1' } };

      await handlers.GetContentDetail(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to fetch content detail',
      });
    });
  });

  describe('CreateContent', () => {
    it('crea contenido exitosamente', async () => {
      const mockResult = { success: true, data: { id: 'new-id' } };
      (catalogService.createContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = {
        request: {
          titulo: 'Película', sinopsis: 'Sinopsis', tipo_contenido: 'pelicula',
          anio_estreno: 2024, duracion_minutos: 120, clasificacion_edad: 'PG-13',
          url_poster: 'http://poster.jpg', url_backdrop: 'http://backdrop.jpg',
          url_video: 'http://video.mp4', generos: ['Acción'],
          fecha_estreno_disponible: '2025-01-01', admin_user_id: 'admin-1',
        },
      };

      await handlers.CreateContent(call, callback);

      expect(catalogService.createContent).toHaveBeenCalledWith({
        titulo: 'Película', sinopsis: 'Sinopsis', tipo_contenido: 'pelicula',
        anio_estreno: 2024, duracion_minutos: 120, clasificacion_edad: 'PG-13',
        url_poster: 'http://poster.jpg', url_backdrop: 'http://backdrop.jpg',
        url_video: 'http://video.mp4', generos: ['Acción'],
        fecha_estreno_disponible: '2025-01-01', admin_user_id: 'admin-1',
      });
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('usa array vacío cuando generos no se provee', async () => {
      const mockResult = { success: true, data: { id: 'new-id' } };
      (catalogService.createContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = {
        request: {
          titulo: 'Película', sinopsis: 'Sinopsis', tipo_contenido: 'pelicula',
          anio_estreno: 2024, duracion_minutos: 120, clasificacion_edad: 'PG-13',
          url_poster: 'http://poster.jpg',
        },
      };

      await handlers.CreateContent(call, callback);

      expect(catalogService.createContent).toHaveBeenCalledWith(
        expect.objectContaining({ generos: [] })
      );
    });

    it('maneja error al crear contenido', async () => {
      (catalogService.createContent as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: { titulo: 'Test' } };

      await handlers.CreateContent(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to create content',
      });
    });
  });

  describe('UpdateContent', () => {
    it('actualiza contenido exitosamente', async () => {
      const mockResult = { success: true, data: { id: '1' } };
      (catalogService.updateContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = {
        request: {
          id: '1', titulo: 'Updated', sinopsis: 'New sinopsis',
          tipo_contenido: 'pelicula', anio_estreno: 2024, duracion_minutos: 130,
          clasificacion_edad: 'R', url_poster: 'http://poster.jpg',
          url_backdrop: 'http://backdrop.jpg', url_video: 'http://video.mp4',
          generos: ['Drama'], fecha_estreno_disponible: '2025-06-01',
          estado_publicacion: 'publicado', admin_user_id: 'admin-1',
        },
      };

      await handlers.UpdateContent(call, callback);

      expect(catalogService.updateContent).toHaveBeenCalledWith('1', {
        titulo: 'Updated', sinopsis: 'New sinopsis', tipo_contenido: 'pelicula',
        anio_estreno: 2024, duracion_minutos: 130, clasificacion_edad: 'R',
        url_poster: 'http://poster.jpg', url_backdrop: 'http://backdrop.jpg',
        url_video: 'http://video.mp4', generos: ['Drama'],
        fecha_estreno_disponible: '2025-06-01', estado_publicacion: 'publicado',
        admin_user_id: 'admin-1',
      });
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error al actualizar', async () => {
      (catalogService.updateContent as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: { id: '1' } };

      await handlers.UpdateContent(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to update content',
      });
    });
  });

  describe('DeleteContent', () => {
    it('elimina contenido exitosamente', async () => {
      const mockResult = { success: true, affected_count: 1 };
      (catalogService.deleteContentAsAdmin as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: { id: 'c-1', admin_user_id: 'admin-1' } };

      await handlers.DeleteContent(call, callback);

      expect(catalogService.deleteContentAsAdmin).toHaveBeenCalledWith('c-1', 'admin-1');
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error al eliminar', async () => {
      (catalogService.deleteContentAsAdmin as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: { id: 'c-1', admin_user_id: 'admin-1' } };

      await handlers.DeleteContent(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to delete content',
      });
    });
  });

  describe('ScheduleContent', () => {
    it('programa contenido exitosamente', async () => {
      const mockResult = { success: true, data: { id: '1' } };
      (catalogService.scheduleContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: { id: '1', fecha_estreno_disponible: '2025-12-01', admin_user_id: 'admin-1' } };

      await handlers.ScheduleContent(call, callback);

      expect(catalogService.scheduleContent).toHaveBeenCalledWith('1', '2025-12-01', 'admin-1');
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error al programar', async () => {
      (catalogService.scheduleContent as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: { id: '1', fecha_estreno_disponible: '2025-12-01' } };

      await handlers.ScheduleContent(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to schedule content',
      });
    });
  });

  describe('ListAllContent', () => {
    it('lista contenido con paginación', async () => {
      const mockResult = { success: true, total: 100, data: [] };
      (catalogService.listAllContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: { page: 2, limit: 50, estado_publicacion: 'publicado' } };

      await handlers.ListAllContent(call, callback);

      expect(catalogService.listAllContent).toHaveBeenCalledWith(2, 50, 'publicado');
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('usa valores por defecto para page y limit', async () => {
      const mockResult = { success: true, total: 0, data: [] };
      (catalogService.listAllContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: {} };

      await handlers.ListAllContent(call, callback);

      expect(catalogService.listAllContent).toHaveBeenCalledWith(1, 20, undefined);
    });

    it('maneja error al listar', async () => {
      (catalogService.listAllContent as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: {} };

      await handlers.ListAllContent(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to list all content',
      });
    });
  });

  describe('GetAuditLog', () => {
    it('retorna log de auditoría con filtros', async () => {
      const mockResult = { success: true, data: [], total: 0 };
      (catalogService.getAuditLog as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = {
        request: { contenido_id: 'c1', accion: 'CREATE', desde: '2024-01-01', hasta: '2024-12-31', page: 2, limit: 10 },
      };

      await handlers.GetAuditLog(call, callback);

      expect(catalogService.getAuditLog).toHaveBeenCalledWith({
        contenido_id: 'c1', accion: 'CREATE', desde: '2024-01-01', hasta: '2024-12-31', page: 2, limit: 10,
      });
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('usa valores por defecto para page y limit', async () => {
      const mockResult = { success: true, data: [], total: 0 };
      (catalogService.getAuditLog as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: {} };

      await handlers.GetAuditLog(call, callback);

      expect(catalogService.getAuditLog).toHaveBeenCalledWith({
        contenido_id: undefined, accion: undefined, desde: undefined, hasta: undefined, page: 1, limit: 20,
      });
    });

    it('maneja error al obtener audit log', async () => {
      (catalogService.getAuditLog as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: {} };

      await handlers.GetAuditLog(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to fetch audit log',
      });
    });
  });

  describe('PublishScheduledContent', () => {
    it('publica contenido programado', async () => {
      const mockResult = { success: true, affected_count: 1 };
      (catalogService.publishScheduledContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: { id: '1', admin_user_id: 'admin-1' } };

      await handlers.PublishScheduledContent(call, callback);

      expect(catalogService.publishScheduledContent).toHaveBeenCalledWith('1', 'admin-1');
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('maneja error al publicar', async () => {
      (catalogService.publishScheduledContent as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: { id: '1' } };

      await handlers.PublishScheduledContent(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to publish scheduled content',
      });
    });
  });

  describe('SaveSeriesContent', () => {
    it('guarda contenido de serie', async () => {
      const mockResult = { success: true, affected_count: 1 };
      (catalogService.saveSeriesContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const mockTemporadas = [{ numero_temporada: 1, episodios: [{ numero_episodio: 1 }] }];
      const call = { request: { serie_id: 's1', admin_user_id: 'admin-1', temporadas: mockTemporadas } };

      await handlers.SaveSeriesContent(call, callback);

      expect(catalogService.saveSeriesContent).toHaveBeenCalledWith('s1', 'admin-1', mockTemporadas);
      expect(callback).toHaveBeenCalledWith(null, mockResult);
    });

    it('usa undefined para admin_user_id si no se provee', async () => {
      const mockResult = { success: true };
      (catalogService.saveSeriesContent as jest.Mock).mockResolvedValue(mockResult);
      const callback = jest.fn();
      const call = { request: { serie_id: 's1', temporadas: [] } };

      await handlers.SaveSeriesContent(call, callback);

      expect(catalogService.saveSeriesContent).toHaveBeenCalledWith('s1', undefined, []);
    });

    it('maneja error al guardar serie', async () => {
      (catalogService.saveSeriesContent as jest.Mock).mockRejectedValue(new Error('DB error'));
      const callback = jest.fn();
      const call = { request: { serie_id: 's1' } };

      await handlers.SaveSeriesContent(call, callback);

      expect(callback).toHaveBeenCalledWith({
        code: 13,
        details: 'Failed to save series content',
      });
    });
  });
});
