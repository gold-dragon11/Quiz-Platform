import { Controller, Get, Header } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';

/**
 * GET /ping — «the process is up», and nothing more.
 *
 * It must never touch the database. Render polls its health check every five
 * seconds while the instance is awake, and an outside monitor calls this to
 * keep it awake; a query here would hold Neon's compute on all that time and
 * spend the free plan's monthly allowance (docs/08-development/deployment.md
 * §17.4). Whether the database answers is what GET /health reports.
 *
 * Exempt from rate limiting for the same reason as /health: both named
 * limits, since a bare @SkipThrottle() skips only `default`.
 */
@SkipThrottle({ default: true, address: true })
@Controller('ping')
export class PingController {
  @Get()
  // An answer from a cache would say nothing about the process.
  @Header('Cache-Control', 'no-store')
  ping(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
