import { of } from 'rxjs';
import { CatalogClientService } from './catalog-client.service';

describe('CatalogClientService — branches', () => {
  it('searchContent con data vacía no loguea payload', async () => {
    const catalogGrpc = {
      searchContent: jest.fn().mockReturnValue(
        of({ success: true, total: 0, data: [] }),
      ),
      getGenres: jest.fn(),
      getFilters: jest.fn(),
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

    const out = await service.searchContent();
    expect(out).toEqual({ success: true, total: 0, data: [] });
  });

  it('listAllContent sin estadoPublicacion', async () => {
    const catalogGrpc = {
      listAllContent: jest
        .fn()
        .mockReturnValue(of({ success: true, total: 0, data: [] })),
      getGenres: jest.fn(),
      getFilters: jest.fn(),
      searchContent: jest.fn(),
      getContentDetail: jest.fn(),
      createContent: jest.fn(),
      updateContent: jest.fn(),
      deleteContent: jest.fn(),
      scheduleContent: jest.fn(),
      getAuditLog: jest.fn(),
      publishScheduledContent: jest.fn(),
      saveSeriesContent: jest.fn(),
    };
    const client = { getService: jest.fn().mockReturnValue(catalogGrpc) };
    const service = new CatalogClientService(client as never);
    service.onModuleInit();

    await service.listAllContent(2, 50);
    expect(catalogGrpc.listAllContent).toHaveBeenCalledWith({
      page: 2,
      limit: 50,
      estado_publicacion: undefined,
    });
  });

  it('constructor admite client undefined sin lanzar', () => {
    const service = new CatalogClientService(undefined as never);
    expect(service).toBeDefined();
  });
});
