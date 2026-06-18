import path from 'path';
import { Server, ServerCredentials, loadPackageDefinition } from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { getGenres, getFilters, searchContent, getContentDetail, createContent, updateContent, deleteContentAsAdmin, scheduleContent, listAllContent, getAuditLog, publishScheduledContent, saveSeriesContent } from '../services/catalog.service.js';

const PROTO_PATH = path.join(__dirname, '../proto/catalog_service.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const catalogProto = loadPackageDefinition(packageDefinition);
const catalogService = (catalogProto as any).catalog.CatalogService.service;

export const handlers = {
  GetGenres: async (_call: any, callback: any) => {
    try {
      const result = await getGenres();
      callback(null, result);
    } catch (error) {
      console.error('Error in GetGenres:', error);
      callback({
        code: 13,
        details: 'Failed to fetch genres',
      });
    }
  },

  GetFilters: async (_call: any, callback: any) => {
    try {
      const result = await getFilters();
      callback(null, result);
    } catch (error) {
      console.error('Error in GetFilters:', error);
      callback({
        code: 13,
        details: 'Failed to fetch filters',
      });
    }
  },

  SearchContent: async (call: any, callback: any) => {
    try {
      const result = await searchContent({
        q: call.request.q,
        tipo: call.request.tipo,
        genero: call.request.genero,
        anio_desde: call.request.anio_desde,
        anio_hasta: call.request.anio_hasta,
      });
      console.log('SearchContent result:', JSON.stringify(result.data?.[0]));
      callback(null, result);
    } catch (error) {
      console.error('Error in SearchContent:', error);
      callback({
        code: 13,
        details: 'Failed to search content',
      });
    }
  },

  GetContentDetail: async (call: any, callback: any) => {
    try {
      const result = await getContentDetail({
        id: call.request.id,
      });
      callback(null, result);
    } catch (error) {
      console.error('Error in GetContentDetail:', error);
      callback({
        code: 13,
        details: 'Failed to fetch content detail',
      });
    }
  },

  CreateContent: async (call: any, callback: any) => {
    try {
      const result = await createContent({
        titulo: call.request.titulo,
        sinopsis: call.request.sinopsis,
        tipo_contenido: call.request.tipo_contenido,
        anio_estreno: call.request.anio_estreno,
        duracion_minutos: call.request.duracion_minutos,
        clasificacion_edad: call.request.clasificacion_edad,
        url_poster: call.request.url_poster,
        url_backdrop: call.request.url_backdrop,
        url_video: call.request.url_video,
        generos: call.request.generos || [],
        fecha_estreno_disponible: call.request.fecha_estreno_disponible,
        admin_user_id: call.request.admin_user_id,
      });
      callback(null, result);
    } catch (error) {
      console.error('Error in CreateContent:', error);
      callback({
        code: 13,
        details: 'Failed to create content',
      });
    }
  },

  UpdateContent: async (call: any, callback: any) => {
    try {
      const result = await updateContent(call.request.id, {
        titulo: call.request.titulo,
        sinopsis: call.request.sinopsis,
        tipo_contenido: call.request.tipo_contenido,
        anio_estreno: call.request.anio_estreno,
        duracion_minutos: call.request.duracion_minutos,
        clasificacion_edad: call.request.clasificacion_edad,
        url_poster: call.request.url_poster,
        url_backdrop: call.request.url_backdrop,
        url_video: call.request.url_video,
        generos: call.request.generos,
        fecha_estreno_disponible: call.request.fecha_estreno_disponible,
        estado_publicacion: call.request.estado_publicacion,
        admin_user_id: call.request.admin_user_id,
      });
      callback(null, result);
    } catch (error) {
      console.error('Error in UpdateContent:', error);
      callback({
        code: 13,
        details: 'Failed to update content',
      });
    }
  },

  DeleteContent: async (call: any, callback: any) => {
    try {
      const result = await deleteContentAsAdmin(call.request.id, call.request.admin_user_id);
      callback(null, result);
    } catch (error) {
      console.error('Error in DeleteContent:', error);
      callback({
        code: 13,
        details: 'Failed to delete content',
      });
    }
  },

  ScheduleContent: async (call: any, callback: any) => {
    try {
      const result = await scheduleContent(call.request.id, call.request.fecha_estreno_disponible, call.request.admin_user_id);
      callback(null, result);
    } catch (error) {
      console.error('Error in ScheduleContent:', error);
      callback({
        code: 13,
        details: 'Failed to schedule content',
      });
    }
  },

  ListAllContent: async (call: any, callback: any) => {
    try {
      const result = await listAllContent(
        call.request.page || 1,
        call.request.limit || 20,
        call.request.estado_publicacion
      );
      callback(null, result);
    } catch (error) {
      console.error('Error in ListAllContent:', error);
      callback({
        code: 13,
        details: 'Failed to list all content',
      });
    }
  },

  GetAuditLog: async (call: any, callback: any) => {
    try {
      const result = await getAuditLog({
        contenido_id: call.request.contenido_id,
        accion: call.request.accion,
        desde: call.request.desde,
        hasta: call.request.hasta,
        page: call.request.page || 1,
        limit: call.request.limit || 20,
      });
      callback(null, result);
    } catch (error) {
      console.error('Error in GetAuditLog:', error);
      callback({
        code: 13,
        details: 'Failed to fetch audit log',
      });
    }
  },

  PublishScheduledContent: async (call: any, callback: any) => {
    try {
      const result = await publishScheduledContent(call.request.id, call.request.admin_user_id);
      callback(null, result);
    } catch (error) {
      console.error('Error in PublishScheduledContent:', error);
      callback({
        code: 13,
        details: 'Failed to publish scheduled content',
      });
    }
  },

  SaveSeriesContent: async (call: any, callback: any) => {
    try {
      const result = await saveSeriesContent(
        call.request.serie_id,
        call.request.admin_user_id || undefined,
        call.request.temporadas || [],
      );
      callback(null, result);
    } catch (error) {
      console.error('Error in SaveSeriesContent:', error);
      callback({
        code: 13,
        details: 'Failed to save series content',
      });
    }
  },
};

export function startGrpcServer(port: number, host: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const server = new Server();
    server.addService(catalogService, handlers);

    server.bindAsync(`${host}:${port}`, ServerCredentials.createInsecure(), (err, boundPort) => {
      if (err) {
        reject(err);
        return;
      }
      console.log(`Catalog gRPC server running on ${host}:${boundPort}`);
      resolve();
    });
  });
}
