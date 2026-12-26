import { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { UNPREFIXED_ROUTES } from './../src/health/unprefixed-routes';
import { listenOnLoopback } from './loopback';

/**
 * GET /ping (docs/08-development/deployment.md §17.4): polled every five
 * seconds, so it must answer without the database and never be rate limited.
 *
 * Built against a database that is not there: a query slipped into the route
 * later turns this suite red, and not the production compute allowance.
 */
describe('Ping (e2e)', () => {
  const overrides: Record<string, string> = {
    DATABASE_URL: 'postgresql://nobody:nothing@127.0.0.1:1/absent',
    THROTTLE_ENABLED: 'true',
    THROTTLE_LIMIT: '3',
  };
  const previous: Record<string, string | undefined> = {};
  let app: INestApplication<App>;

  beforeAll(async () => {
    for (const [key, value] of Object.entries(overrides)) {
      previous[key] = process.env[key];
      process.env[key] = value;
    }
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1', { exclude: UNPREFIXED_ROUTES });
    await listenOnLoopback(app);
  });

  afterAll(async () => {
    await app.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('answers while the database is down, which /health reports', async () => {
    await request(app.getHttpServer()).get('/health').expect(503);

    const response = await request(app.getHttpServer())
      .get('/ping')
      .expect(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('is served at the root, where the host and the monitor call it', async () => {
    await request(app.getHttpServer()).get('/api/v1/ping').expect(404);
    await request(app.getHttpServer()).head('/ping').expect(200);
  });

  it('is never rate limited', async () => {
    for (let i = 0; i < 20; i += 1) {
      await request(app.getHttpServer()).get('/ping').expect(200);
    }
  });
});
