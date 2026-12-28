import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as mqtt from 'mqtt';
import { DbService } from './db.service';

@Injectable()
export class MqttService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('MQTT');
  private client?: mqtt.MqttClient;

  constructor(private readonly db: DbService) {}

  onModuleInit() {
    this.client = mqtt.connect(process.env.MQTT_URL!, {
      username: process.env.MQTT_USER,
      password: process.env.MQTT_PASSWORD,
      clientId: 'galpon-api',
      clean: false,
      reconnectPeriod: 5000,
    });
    this.client.on('connect', () => {
      this.log.log('conectado al broker');
      this.client!.subscribe(['galpon/+/sensor/+/state', 'galpon/+/status'], { qos: 1 });
    });
    this.client.on('error', (e) => this.log.error(e.message));
    this.client.on('message', (topic, payload) => {
      this.handle(topic, payload.toString()).catch((e) => this.log.error(e.message));
    });
  }

  onModuleDestroy() {
    this.client?.end();
  }

  private async handle(topic: string, msg: string) {
    const p = topic.split('/');
    const device = p[1];
    await this.db.pool.query(
      `INSERT INTO devices (id, last_seen) VALUES ($1, now())
       ON CONFLICT (id) DO UPDATE SET last_seen = now()`,
      [device],
    );
    if (p[2] !== 'sensor') return;
    const m = /^temperatura_zona_([ab])$/.exec(p[3]);
    const t = Number(msg);
    if (!m || !Number.isFinite(t)) return;
    await this.db.pool.query(
      `INSERT INTO readings (device, zone, temperature_c) VALUES ($1, $2, $3)`,
      [device, m[1].toUpperCase(), t],
    );
  }
}
