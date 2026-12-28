import { Controller, Get, Headers, Query, UnauthorizedException } from '@nestjs/common';
import { DbService } from './db.service';

@Controller('readings')
export class ReadingsController {
  constructor(private readonly db: DbService) {}

  @Get()
  async list(
    @Headers('x-api-key') key: string,
    @Query('zone') zone?: string,
    @Query('hours') hours = '24',
  ) {
    if (!process.env.API_KEY || key !== process.env.API_KEY) throw new UnauthorizedException();
    const h = Math.min(Math.max(Number(hours) || 24, 1), 720);
    const z = zone === 'A' || zone === 'B' ? zone : null;
    const { rows } = await this.db.pool.query(
      `SELECT zone, temperature_c, recorded_at FROM readings
       WHERE recorded_at > now() - make_interval(hours => $1::int)
         AND ($2::text IS NULL OR zone = $2)
       ORDER BY recorded_at DESC LIMIT 5000`,
      [h, z],
    );
    return rows;
  }
}
