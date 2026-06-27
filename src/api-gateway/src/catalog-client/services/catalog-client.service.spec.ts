import { of } from 'rxjs';
import { CatalogClientService } from './catalog-client.service';

describe('CatalogClientService', () => {
  const buildService = () => {
    const catalogGrpc = {
      getGenres: jest.fn(),
      getFilters: jest.fn(),
      searchContent: jest.fn(),
      getContentDetail: jest.fn(),
      createContent: jest.fn(),
      updateContent: jest.fn(),
      deleteContent: jest.fn(),
      scheduleContent: jest.fn(),
      listAllContent: jest.fn(),
      getAuditLog: jest.fn(),
      publishScheduledContent: jest.fn(),
      saveSeriesContent: jest.fn(),
    };
    const client = { getService: jest.fn().mockReturnValue(catalogGrpc) };
    const service = new CatalogClientService(client as never);
    service.onModuleInit();
    return { service, catalogGrpc };
  };

  it('getGenres', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.getGenres.mockReturnValue(
      of({ success: true, data: [{ id: 'g', nombre: 'Accion' }] }),
    );
    await expect(service.getGenres()).resolves.toEqual({
      success: true,
      data: [{ id: 'g', nombre: 'Accion' }],
    });
  });

  it('getFilters', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.getFilters.mockReturnValue(
      of({ generos: ['Accion'], anios: [2020] }),
    );
    await expect(service.getFilters()).resolves.toEqual({
      generos: ['Accion'],
      anios: [2020],
    });
  });

  it('searchContent pasa filtros y devuelve data', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.searchContent.mockReturnValue(
      of({ success: true, total: 0, data: [] }),
    );
    const out = await service.searchContent('foo', 'MOVIE', 'Accion', 2000, 2025);
    expect(out).toEqual({ success: true, total: 0, data: [] });
    expect(catalogGrpc.searchContent).toHaveBeenCalledWith({
      q: 'foo',
      tipo: 'MOVIE',
      genero: 'Accion',
      anio_desde: 2000,
      anio_hasta: 2025,
    });
  });

  it('getContentDetail', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.getContentDetail.mockReturnValue(
      of({ success: true, data: undefined }),
    );
    await expect(service.getContentDetail('c1')).resolves.toEqual({
      success: true,
      data: undefined,
    });
  });

  it('createContent', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.createContent.mockReturnValue(
      of({ success: true, data: { id: 'c1' } }),
    );
    const out = await service.createContent({
      titulo: 'T',
      sinopsis: 'S',
      tipo_contenido: 'MOVIE',
      anio_estreno: 2020,
      duracion_minutos: 100,
      clasificacion_edad: 'PG',
      url_poster: 'http://x',
      generos: ['A'],
      admin_user_id: 'admin-1',
    });
    expect(out).toEqual({ success: true, data: { id: 'c1' } });
  });

  it('updateContent', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.updateContent.mockReturnValue(of({ success: true }));
    await expect(
      service.updateContent('c1', {
        titulo: 'T2',
        admin_user_id: 'admin-1',
      }),
    ).resolves.toEqual({ success: true });
    expect(catalogGrpc.updateContent).toHaveBeenCalledWith({
      id: 'c1',
      titulo: 'T2',
      admin_user_id: 'admin-1',
    });
  });

  it('deleteContent', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.deleteContent.mockReturnValue(of({ success: true }));
    await expect(service.deleteContent('c1', 'admin-1')).resolves.toEqual({
      success: true,
    });
    expect(catalogGrpc.deleteContent).toHaveBeenCalledWith({
      id: 'c1',
      admin_user_id: 'admin-1',
    });
  });

  it('scheduleContent', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.scheduleContent.mockReturnValue(of({ success: true }));
    await expect(
      service.scheduleContent('c1', '2025-01-01', 'admin-1'),
    ).resolves.toEqual({ success: true });
    expect(catalogGrpc.scheduleContent).toHaveBeenCalledWith({
      id: 'c1',
      fecha_estreno_disponible: '2025-01-01',
      admin_user_id: 'admin-1',
    });
  });

  it('listAllContent', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.listAllContent.mockReturnValue(
      of({ success: true, total: 0, data: [] }),
    );
    await expect(
      service.listAllContent(1, 10, 'PUBLISHED'),
    ).resolves.toEqual({ success: true, total: 0, data: [] });
    expect(catalogGrpc.listAllContent).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      estado_publicacion: 'PUBLISHED',
    });
  });

  it('getAuditLog propaga filtros', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.getAuditLog.mockReturnValue(
      of({ success: true, data: [], total: 0 }),
    );
    await expect(
      service.getAuditLog({ accion: 'CREATE', page: 1 }),
    ).resolves.toEqual({ success: true, data: [], total: 0 });
  });

  it('publishScheduledContent con id y adminUserId opcionales', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.publishScheduledContent.mockReturnValue(
      of({ success: true, affected_count: 1 }),
    );
    await expect(
      service.publishScheduledContent('c1', 'admin-1'),
    ).resolves.toEqual({ success: true, affected_count: 1 });
    expect(catalogGrpc.publishScheduledContent).toHaveBeenCalledWith({
      id: 'c1',
      admin_user_id: 'admin-1',
    });
  });

  it('publishScheduledContent con adminUserId undefined usa string vacío', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.publishScheduledContent.mockReturnValue(
      of({ success: true, affected_count: 0 }),
    );
    await expect(
      service.publishScheduledContent(undefined, undefined),
    ).resolves.toEqual({ success: true, affected_count: 0 });
    expect(catalogGrpc.publishScheduledContent).toHaveBeenCalledWith({
      id: undefined,
      admin_user_id: '',
    });
  });

  it('saveSeriesContent', async () => {
    const { service, catalogGrpc } = buildService();
    catalogGrpc.saveSeriesContent.mockReturnValue(of({ success: true }));
    await expect(
      service.saveSeriesContent('c1', 'admin-1', [
        {
          numero_temporada: 1,
          titulo: 'S1',
          episodios: [
            { numero_episodio: 1, titulo: 'E1', sinopsis: 's', url_video: 'v' },
          ],
        },
      ]),
    ).resolves.toEqual({ success: true });
  });
});
