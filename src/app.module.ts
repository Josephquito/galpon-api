import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DbService } from './db.service';
import { MqttService } from './mqtt.service';
import { ReadingsController } from './readings.controller';

@Module({
  controllers: [AppController, ReadingsController],
  providers: [AppService, DbService, MqttService],
})
export class AppModule {}
