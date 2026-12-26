import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { HealthService, HealthStatus } from './health.service';

/**
 * Reports the process and the database. Every call runs a query, so it is for
 * a person or a deploy check, not for polling: that is GET /ping.
 *
 * Exempt from rate limiting: a 429 would read as an unhealthy instance.
 */
// Both named limits: a bare @SkipThrottle() skips only `default`.
@SkipThrottle({ default: true, address: true })
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async check(): Promise<HealthStatus> {
    const result = await this.healthService.check();

    if (result.status === 'error') {
      throw new ServiceUnavailableException(result);
    }

    return result;
  }
}
