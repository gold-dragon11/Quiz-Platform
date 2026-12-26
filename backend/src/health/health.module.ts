import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { PingController } from './ping.controller';

@Module({
  controllers: [HealthController, PingController],
  providers: [HealthService],
})
export class HealthModule {}
