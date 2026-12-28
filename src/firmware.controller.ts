import {
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Res,
  UnauthorizedException,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

@Controller("firmware")
export class FirmwareController {
  private readonly dir = join(process.cwd(), "firmware");

  @Post(":name")
  @UseInterceptors(
    FileInterceptor("file", { limits: { fileSize: 4 * 1024 * 1024 } }),
  )
  upload(
    @Headers("x-api-key") key: string,
    @Param("name") name: string,
    @UploadedFile() file: { buffer: Buffer },
  ) {
    if (!process.env.API_KEY || key !== process.env.API_KEY)
      throw new UnauthorizedException();
    if (!/^[a-z0-9_-]+\.ota\.bin$/.test(name) || !file)
      throw new BadRequestException();
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(join(this.dir, name), file.buffer);
    return {
      ok: true,
      md5: createHash("md5").update(file.buffer).digest("hex"),
    };
  }

  @Get(":token/:name")
  get(
    @Param("token") token: string,
    @Param("name") name: string,
    @Res() res: Response,
  ) {
    const m = /^([a-z0-9_-]+\.ota\.bin)(\.md5)?$/.exec(name);
    const okToken =
      !!process.env.FIRMWARE_TOKEN && token === process.env.FIRMWARE_TOKEN;
    const path = m ? join(this.dir, m[1]) : "";
    if (!okToken || !m || !existsSync(path)) throw new NotFoundException();
    if (m[2]) {
      return res
        .type("text/plain")
        .send(createHash("md5").update(readFileSync(path)).digest("hex"));
    }
    return res.type("application/octet-stream").sendFile(path);
  }
}
