import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer()).get('/').expect(200).expect({
      status: 'ok',
      service: 'api-rdstation',
    });
  });

  it('/webhooks/rdstation/crm (POST)', () => {
    const payload = {
      event_type: 'crm_contact_created',
      entity_type: 'contact',
      entity_id: 'abc',
    };

    return request(app.getHttpServer())
      .post('/webhooks/rdstation/crm')
      .set('x-rd-signature', 'test-signature')
      .send(payload)
      .expect(201)
      .expect({
        received: true,
        source: 'rdstation-crm',
        signature: 'test-signature',
        eventType: 'crm_contact_created',
        entityType: 'contact',
        entityId: 'abc',
        payload,
      });
  });

  it('/rdstation/auth/status (GET)', () => {
    return request(app.getHttpServer())
      .get('/rdstation/auth/status')
      .expect(200)
      .expect({
        hasAccessToken: false,
        hasRefreshToken: false,
        hasClientCredentials: false,
        accessTokenExpiresAt: null,
        crmBaseUrl: 'https://api.rd.services/crm/v2',
      });
  });

  it('/rdstation/snapshot (GET)', () => {
    return request(app.getHttpServer())
      .get('/rdstation/snapshot')
      .expect(200)
      .expect({
        ok: false,
        statusCode: 500,
        error:
          'RD_STATION_ACCESS_TOKEN is not configured. Obtain tokens with /rdstation/auth/token or configure environment variables.',
        path: '/contacts',
      });
  });
});
