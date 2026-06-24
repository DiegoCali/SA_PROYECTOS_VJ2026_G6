import {
  Body,
  Controller,
  Headers,
  HttpException,
  HttpStatus,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request } from 'express';
import { AdminAuthService } from './admin-auth.service';
import { StorageService, type MediaKind } from './storage/storage.service';

const MAX_UPLOAD_BYTES =
  Number(process.env.STORAGE_MAX_UPLOAD_BYTES) || 600 * 1024 * 1024;
const VALID_KINDS: MediaKind[] = ['poster', 'backdrop', 'video'];

@Controller('admin')
export class UploadController {
  constructor(
    private readonly adminAuthService: AdminAuthService,
    private readonly storageService: StorageService,
  ) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_UPLOAD_BYTES },
    }),
  )
  async upload(
    @Headers('authorization') authorization: string,
    @Req() request: Request,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('kind') kind: string,
  ) {
    await this.adminAuthService.requireAdmin(request, authorization);

    if (!file) {
      throw new HttpException(
        'No se recibió ningún archivo',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (!VALID_KINDS.includes(kind as MediaKind)) {
      throw new HttpException(
        `kind inválido. Use: ${VALID_KINDS.join(', ')}`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const url = await this.storageService.upload(file, kind as MediaKind);
    return { success: true, url };
  }
}
