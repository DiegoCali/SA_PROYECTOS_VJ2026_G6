const fs = require('fs');
const path = require('path');

const candidates = [
  path.resolve(__dirname, '../../protobufs/auth-service-notification-service/notification.proto'),
  path.resolve(__dirname, '../../../src/protobufs/auth-service-notification-service/notification.proto'),
  path.resolve('/protobufs/auth-service-notification-service/notification.proto'),
];

const source = candidates.find((candidate) => fs.existsSync(candidate));

if (!source) {
  throw new Error('No se encontro notification.proto en src/protobufs/auth-service-notification-service');
}

const targetDir = path.resolve(__dirname, '../src/proto');
fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(source, path.join(targetDir, 'notification.proto'));
