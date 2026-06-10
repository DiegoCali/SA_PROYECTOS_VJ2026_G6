const fs = require('fs');
const path = require('path');

const protos = [
  { src: 'auth-service-notification-service/notification.proto', name: 'notification.proto' },
  { src: 'auth.proto', name: 'auth.proto' },
];

const targetDir = path.resolve(__dirname, '../src/proto');
fs.mkdirSync(targetDir, { recursive: true });

for (const { src, name } of protos) {
  const candidates = [
    path.resolve(__dirname, '../../protobufs', src),
    path.resolve(__dirname, '../../../src/protobufs', src),
    path.resolve('/protobufs', src),
  ];

  const source = candidates.find((candidate) => fs.existsSync(candidate));

  if (!source) {
    throw new Error(`No se encontro ${src} en src/protobufs`);
  }

  fs.copyFileSync(source, path.join(targetDir, name));
}
