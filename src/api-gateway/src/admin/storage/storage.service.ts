import { Injectable, Logger } from '@nestjs/common';
import { S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { randomUUID } from 'crypto';

export type MediaKind = 'poster' | 'backdrop' | 'video';

interface UploadedFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly bucket = process.env.STORAGE_BUCKET || 'quetxal-media';
  private readonly publicBaseUrl = (
    process.env.STORAGE_PUBLIC_BASE_URL || ''
  ).replace(/\/+$/, '');

  constructor() {
    this.client = new S3Client({
      endpoint: process.env.STORAGE_ENDPOINT,
      region: process.env.STORAGE_REGION || 'us-east-1',
      credentials: {
        accessKeyId: process.env.STORAGE_ACCESS_KEY || '',
        secretAccessKey: process.env.STORAGE_SECRET_KEY || '',
      },
      forcePathStyle: process.env.STORAGE_FORCE_PATH_STYLE === 'true',
    });
  }

  async upload(file: UploadedFile, kind: MediaKind): Promise<string> {
    const ext = this.extensionFor(file.originalname, file.mimetype);
    const key = `${kind}s/${randomUUID()}${ext}`;

    const upload = new Upload({
      client: this.client,
      params: {
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      },
    });

    await upload.done();
    this.logger.log(
      `Subido ${key} (${file.mimetype}) al bucket ${this.bucket}`,
    );

    return `${this.publicBaseUrl}/${key}`;
  }

  private extensionFor(originalname: string, mimetype: string): string {
    const fromName = originalname.includes('.')
      ? `.${originalname.split('.').pop().toLowerCase()}`
      : '';
    if (fromName) return fromName;

    const mimeMap: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'video/mp4': '.mp4',
      'video/webm': '.webm',
    };
    return mimeMap[mimetype] || '';
  }
}
