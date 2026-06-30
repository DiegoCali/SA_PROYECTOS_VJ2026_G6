import { AdminController } from './admin.controller';

const buildToken = (sub = 'admin-1') =>
  'header.' +
  Buffer.from(JSON.stringify({ sub, activeProfileId: 'p-1' })).toString('base64url') +
  '.sig';

const buildController = () => {
  const catalogClientService = {
    createContent: jest.fn(),
    updateContent: jest.fn(),
    deleteContent: jest.fn(),
    scheduleContent: jest.fn(),
    listAllContent: jest.fn(),
    getAuditLog: jest.fn(),
    publishScheduledContent: jest.fn(),
    saveSeriesContent: jest.fn(),
  };
  const authClientService = {
    listUsers: jest.fn(),
    getUser: jest.fn(),
    getAuthAuditLog: jest.fn(),
  };
  const notificationClientService = {
    sendNewContentAlert: jest.fn(),
  };
  const subscriptionClientService = {
    getAuditLog: jest.fn(),
  };
  const adminAuthService = {
    requireAdmin: jest.fn().mockResolvedValue({ sub: 'admin-1', rol: 'ADMIN' }),
  };
  const controller = new AdminController(
    catalogClientService as never,
    authClientService as never,
    notificationClientService as never,
    subscriptionClientService as never,
    adminAuthService as never,
  );
  return {
    controller,
    catalogClientService,
    authClientService,
    notificationClientService,
    subscriptionClientService,
    adminAuthService,
  };
};

describe('AdminController', () => {
  it('createContent: crea borrador sin notificar estreno', async () => {
    const {
      controller,
      catalogClientService,
      authClientService,
      notificationClientService,
    } = buildController();
    catalogClientService.createContent.mockResolvedValue({
      success: true,
      data: { id: 'c1' },
    });

    const res = await controller.createContent(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      {
        titulo: 'T',
        sinopsis: 'S',
        tipo_contenido: 'MOVIE',
        anio_estreno: 2025,
        duracion_minutos: 100,
        clasificacion_edad: 'PG',
        url_poster: 'p',
        generos: ['A'],
      },
    );
    expect(res).toEqual({ success: true, data: { id: 'c1' } });
    await new Promise((r) => setImmediate(r));
    expect(authClientService.listUsers).not.toHaveBeenCalled();
    expect(notificationClientService.sendNewContentAlert).not.toHaveBeenCalled();
  });

  it('createContent: success=false no notifica', async () => {
    const {
      controller,
      catalogClientService,
      authClientService,
      notificationClientService,
    } = buildController();
    catalogClientService.createContent.mockResolvedValue({ success: false });
    await controller.createContent(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      {
        titulo: 'T',
        sinopsis: 'S',
        tipo_contenido: 'MOVIE',
        anio_estreno: 2025,
        duracion_minutos: 100,
        clasificacion_edad: 'PG',
        url_poster: 'p',
        generos: ['A'],
      },
    );
    await new Promise((r) => setImmediate(r));
    expect(authClientService.listUsers).not.toHaveBeenCalled();
    expect(notificationClientService.sendNewContentAlert).not.toHaveBeenCalled();
  });

  it('updateContent: delega con admin_user_id', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.updateContent.mockResolvedValue({ success: true });
    await expect(
      controller.updateContent(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { titulo: 'T2' },
      ),
    ).resolves.toEqual({ success: true });
    expect(catalogClientService.updateContent).toHaveBeenCalledWith('c1', {
      titulo: 'T2',
      admin_user_id: 'admin-1',
    });
  });

  it('saveEpisodes: delega con admin_user_id', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.saveSeriesContent.mockResolvedValue({ success: true });
    await expect(
      controller.saveEpisodes(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        's1',
        {
          temporadas: [
            {
              numero_temporada: 1,
              titulo: 'S1',
              episodios: [{ numero_episodio: 1 }],
            },
          ],
        },
      ),
    ).resolves.toEqual({ success: true });
    expect(catalogClientService.saveSeriesContent).toHaveBeenCalledWith(
      's1',
      'admin-1',
      [
        {
          numero_temporada: 1,
          titulo: 'S1',
          episodios: [{ numero_episodio: 1 }],
        },
      ],
    );
  });

  it('saveEpisodes: usa [] si body.temporadas es undefined', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.saveSeriesContent.mockResolvedValue({ success: true });
    await controller.saveEpisodes(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      's1',
      {},
    );
    expect(catalogClientService.saveSeriesContent).toHaveBeenCalledWith(
      's1',
      'admin-1',
      [],
    );
  });

  it('deleteContent: delega con admin_user_id', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.deleteContent.mockResolvedValue({ success: true });
    await expect(
      controller.deleteContent(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
      ),
    ).resolves.toEqual({ success: true });
    expect(catalogClientService.deleteContent).toHaveBeenCalledWith('c1', 'admin-1');
  });

  it('scheduleContent: delega con admin_user_id y notifica estreno', async () => {
    const {
      controller,
      catalogClientService,
      authClientService,
      notificationClientService,
    } = buildController();
    catalogClientService.scheduleContent.mockResolvedValue({
      success: true,
      data: {
        id: 'c1',
        titulo: 'T',
        tipo_contenido: 'MOVIE',
        anio_estreno: 2025,
        sinopsis: 'S',
      },
    });
    authClientService.listUsers.mockResolvedValue({
      users: [{ userId: 'u1', email: 'a@x', name: 'A' }],
    });
    notificationClientService.sendNewContentAlert.mockResolvedValue({ success: true });
    await expect(
      controller.scheduleContent(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        'c1',
        { fecha_estreno_disponible: '2025-12-01' },
      ),
    ).resolves.toEqual({
      success: true,
      data: {
        id: 'c1',
        titulo: 'T',
        tipo_contenido: 'MOVIE',
        anio_estreno: 2025,
        sinopsis: 'S',
      },
    });
    expect(catalogClientService.scheduleContent).toHaveBeenCalledWith(
      'c1',
      '2025-12-01',
      'admin-1',
    );
    await new Promise((r) => setImmediate(r));
    expect(notificationClientService.sendNewContentAlert).toHaveBeenCalledWith(
      [{ userId: 'u1', email: 'a@x', name: 'A' }],
      'T',
      'MOVIE',
      2025,
      'S',
    );
  });

  it('publishScheduled: delega y notifica contenidos vencidos', async () => {
    const {
      controller,
      catalogClientService,
      authClientService,
      notificationClientService,
    } = buildController();
    catalogClientService.listAllContent.mockResolvedValue({
      success: true,
      data: [
        {
          id: 'c1',
          titulo: 'T',
          tipo_contenido: 'MOVIE',
          anio_estreno: 2025,
          sinopsis: 'S',
          fecha_estreno_disponible: '2020-01-01T00:00:00.000Z',
        },
        {
          id: 'c2',
          titulo: 'Futuro',
          fecha_estreno_disponible: '2999-01-01T00:00:00.000Z',
        },
      ],
    });
    catalogClientService.publishScheduledContent.mockResolvedValue({
      success: true,
      affected_count: 1,
    });
    authClientService.listUsers.mockResolvedValue({
      users: [{ userId: 'u1', email: 'a@x', name: 'A' }],
    });
    notificationClientService.sendNewContentAlert.mockResolvedValue({ success: true });
    await expect(
      controller.publishScheduled(
        'Bearer ' + buildToken(),
        { headers: {} } as never,
        { id: 'c1' },
      ),
    ).resolves.toEqual({ success: true, affected_count: 1 });
    expect(catalogClientService.listAllContent).toHaveBeenCalledWith(
      1,
      100,
      'programado',
    );
    expect(catalogClientService.publishScheduledContent).toHaveBeenCalledWith(
      'c1',
      'admin-1',
    );
    await new Promise((r) => setImmediate(r));
    expect(notificationClientService.sendNewContentAlert).toHaveBeenCalledWith(
      [{ userId: 'u1', email: 'a@x', name: 'A' }],
      'T',
      'MOVIE',
      2025,
      'S',
    );
  });

  it('publishScheduled: usa body undefined', async () => {
    const { controller, catalogClientService, notificationClientService } = buildController();
    catalogClientService.listAllContent.mockResolvedValue({
      success: true,
      data: [],
    });
    catalogClientService.publishScheduledContent.mockResolvedValue({
      success: true,
      affected_count: 0,
    });
    await controller.publishScheduled('Bearer ' + buildToken(), {
      headers: {},
    } as never);
    expect(catalogClientService.publishScheduledContent).toHaveBeenCalledWith(
      undefined,
      'admin-1',
    );
    expect(notificationClientService.sendNewContentAlert).not.toHaveBeenCalled();
  });

  it('listAllContent: usa defaults si no hay query', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.listAllContent.mockResolvedValue({ success: true });
    await expect(
      controller.listAllContent('Bearer ' + buildToken(), { headers: {} } as never),
    ).resolves.toEqual({ success: true });
    expect(catalogClientService.listAllContent).toHaveBeenCalledWith(
      1,
      20,
      undefined,
    );
  });

  it('listAllContent: pasa page/limit/estado', async () => {
    const { controller, catalogClientService } = buildController();
    catalogClientService.listAllContent.mockResolvedValue({ success: true });
    await controller.listAllContent(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      2,
      50,
      'PUBLISHED',
    );
    expect(catalogClientService.listAllContent).toHaveBeenCalledWith(
      2,
      50,
      'PUBLISHED',
    );
  });

  it('getAuditLog: enriquece data con userMap', async () => {
    const { controller, catalogClientService, authClientService } = buildController();
    catalogClientService.getAuditLog.mockResolvedValue({
      success: true,
      data: [
        {
          id: 'a1',
          tabla_afectada: 't',
          contenido_id: 'c1',
          usuario_admin_id: 'admin-1',
          accion: 'CREATE',
          estado_anterior: '',
          estado_nuevo: '',
          resumen_cambios: '',
          creado_en: '',
        },
      ],
      total: 1,
    });
    authClientService.getUser.mockResolvedValue({ name: 'Admin One' });

    const res = await controller.getAuditLog(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
      undefined,
      undefined,
      undefined,
      undefined,
      1,
      20,
    );
    expect(res.data[0].usuario_admin_nombre).toBe('Admin One');
    expect(authClientService.getUser).toHaveBeenCalledWith('admin-1');
  });

  it('getAuditLog: usa slice de id si getUser lanza', async () => {
    const { controller, catalogClientService, authClientService } = buildController();
    catalogClientService.getAuditLog.mockResolvedValue({
      success: true,
      data: [
        {
          id: 'a1',
          tabla_afectada: 't',
          contenido_id: 'c1',
          usuario_admin_id: 'adminlongid-zzz',
          accion: 'CREATE',
          estado_anterior: '',
          estado_nuevo: '',
          resumen_cambios: '',
          creado_en: '',
        },
      ],
      total: 1,
    });
    authClientService.getUser.mockRejectedValue(new Error('boom'));

    const res = await controller.getAuditLog(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
    );
    expect(res.data[0].usuario_admin_nombre).toBe('adminlon...');
  });

  it('getAuditLog: con data vacía no llama getUser', async () => {
    const { controller, catalogClientService, authClientService } = buildController();
    catalogClientService.getAuditLog.mockResolvedValue({
      success: true,
      data: [],
      total: 0,
    });
    await controller.getAuditLog('Bearer ' + buildToken(), {
      headers: {},
    } as never);
    expect(authClientService.getUser).not.toHaveBeenCalled();
  });

  it('getAuthAuditLog: mapea data', async () => {
    const { controller, authClientService } = buildController();
    authClientService.getAuthAuditLog.mockResolvedValue({
      success: true,
      total: 1,
      data: [
        {
          id: 'a1',
          timestamp: 'ts',
          accion: 'LOGIN',
          usuarioId: 'u1',
          usuarioNombre: 'User 1',
          detalle: 'd',
        },
      ],
    });
    const res = await controller.getAuthAuditLog(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
    );
    expect(res.data[0]).toEqual({
      id: 'a1',
      timestamp: 'ts',
      accion: 'LOGIN',
      usuario_id: 'u1',
      usuario_nombre: 'User 1',
      detalle: 'd',
    });
  });

  it('getAuthAuditLog: usa data vacía si undefined', async () => {
    const { controller, authClientService } = buildController();
    authClientService.getAuthAuditLog.mockResolvedValue({
      success: true,
      total: 0,
      data: undefined as never,
    });
    const res = await controller.getAuthAuditLog(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
    );
    expect(res.data).toEqual([]);
  });

  it('getSubscriptionAuditLog: enriquece con userMap', async () => {
    const {
      controller,
      subscriptionClientService,
      authClientService,
    } = buildController();
    subscriptionClientService.getAuditLog.mockResolvedValue({
      success: true,
      total: 1,
      data: [
        {
          id: 'a1',
          timestamp: 'ts',
          accion: 'PAYMENT',
          suscripcionId: 's1',
          usuarioId: 'u1',
          usuarioNombre: 'ignored',
          estadoAnterior: '',
          estadoNuevo: '',
          detalle: 'd',
        },
      ],
    });
    authClientService.getUser.mockResolvedValue({ name: 'User One' });

    const res = await controller.getSubscriptionAuditLog(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
    );
    expect(res.data[0]).toEqual({
      id: 'a1',
      timestamp: 'ts',
      accion: 'PAYMENT',
      suscripcion_id: 's1',
      usuario_id: 'u1',
      usuario_nombre: 'User One',
      estado_anterior: '',
      estado_nuevo: '',
      detalle: 'd',
    });
  });

  it('getSubscriptionAuditLog: usa Sistema si no hay userId', async () => {
    const { controller, subscriptionClientService } = buildController();
    subscriptionClientService.getAuditLog.mockResolvedValue({
      success: true,
      total: 1,
      data: [
        {
          id: 'a1',
          timestamp: 'ts',
          accion: 'PAYMENT',
          suscripcionId: 's1',
          usuarioId: '',
          usuarioNombre: '',
          estadoAnterior: '',
          estadoNuevo: '',
          detalle: 'd',
        },
      ],
    });
    const res = await controller.getSubscriptionAuditLog(
      'Bearer ' + buildToken(),
      { headers: {} } as never,
    );
    expect(res.data[0].usuario_nombre).toBe('Sistema');
  });
});
