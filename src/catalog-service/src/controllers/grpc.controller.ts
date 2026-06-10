import path from 'path';
import { Server, ServerCredentials, loadPackageDefinition } from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { getGenres, getFilters, searchContent, getContentDetail } from '../services/catalog.service.js';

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

const handlers = {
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
