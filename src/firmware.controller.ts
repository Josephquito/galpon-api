import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

@Controller('firmware')
export class FirmwareController {
  private readonly dir = join(process.cwd(), 'firmware');

  @Get(':token/:name')
  get(@Param('token') token: string, @Param('name') name: string, @Res() res: Response) {
    const m = /^([a-z0-9_-]+\.ota\.bin)(\.md5)?$/.exec(name);
    const okToken = !!process.env.FIRMWARE_TOKEN && token === process.env.FIRMWARE_TOKEN;
    const path = m ? join(this.dir, m[1]) : '';
    if (!okToken || !m || !existsSync(path)) throw new NotFoundException();
    if (m[2]) {
      return res
        .type('text/plain')
        .send(createHash('md5').update(readFileSync(path)).digest('hex'));
    }
    return res.type('application/octet-stream').sendFile(path);
  }
}
