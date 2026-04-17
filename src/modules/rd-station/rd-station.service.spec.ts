import { Test, TestingModule } from '@nestjs/testing';
import { RdStationService } from './rd-station.service';

describe('RdStationService', () => {
  let service: RdStationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RdStationService],
    }).compile();

    service = module.get<RdStationService>(RdStationService);
  });

  it('returns auth status from environment state', () => {
    expect(service.getAuthStatus()).toEqual({
      hasAccessToken: false,
      hasRefreshToken: false,
      hasClientCredentials: false,
      accessTokenExpiresAt: null,
      crmBaseUrl: 'https://api.rd.services/crm/v2',
    });
  });

  it('returns config error when token exchange is called without credentials', async () => {
    await expect(service.exchangeCodeForTokens('code-123')).resolves.toEqual({
      ok: false,
      statusCode: 500,
      error:
        'RD_STATION_CLIENT_ID and RD_STATION_CLIENT_SECRET must be configured',
    });
  });

  it('returns snapshot error when access token is not configured', async () => {
    await expect(service.getAccountSnapshot()).resolves.toEqual({
      ok: false,
      statusCode: 500,
      error:
        'RD_STATION_ACCESS_TOKEN is not configured. Obtain tokens with /rdstation/auth/token or configure environment variables.',
      path: '/contacts',
    });
  });
});
