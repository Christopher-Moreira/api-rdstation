import {
  Body,
  Controller,
  Get,
  Headers,
  HttpException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { RdAuthTokenDto } from './dto/rd-auth-token.dto';
import { RdCreateEntityDto } from './dto/rd-create-entity.dto';
import { RdRefreshTokenDto } from './dto/rd-refresh-token.dto';
import { RdSnapshotQueryDto } from './dto/rd-snapshot-query.dto';
import { RdWebhookPayloadDto } from './dto/rd-webhook-payload.dto';
import { RdStationSyncService } from './rd-station-sync.service';
import { RdStationService } from './rd-station.service';
import type { RdQueryParams } from './types/rd-query.type';

@ApiTags('RD Station')
@Controller()
export class RdStationController {
  constructor(
    private readonly rdStationService: RdStationService,
    private readonly rdStationSyncService: RdStationSyncService,
  ) {}

  @ApiOperation({ summary: 'Recebe webhooks do RD Station CRM' })
  @Post('webhooks/rdstation/crm')
  receiveWebhook(
    @Body() payload: RdWebhookPayloadDto,
    @Headers('x-rd-signature') signature?: string,
  ) {
    return {
      received: true,
      source: 'rdstation-crm',
      signature: signature ?? null,
      eventType: payload.event_type,
      entityType: payload.entity_type ?? null,
      entityId: payload.entity_id ?? null,
      payload,
    };
  }

  @ApiOperation({ summary: 'Testa a conexao com o RD Station listando contatos' })
  @Get('rdstation/test')
  async testRdConnection() {
    return this.rdStationService.listContacts();
  }

  @ApiOperation({ summary: 'Retorna o estado atual da autenticacao local' })
  @Get('rdstation/auth/status')
  getAuthStatus() {
    return this.rdStationService.getAuthStatus();
  }

  @ApiOperation({ summary: 'Troca o code OAuth2 por tokens do RD Station' })
  @ApiBody({ type: RdAuthTokenDto })
  @Post('rdstation/auth/token')
  exchangeCodeForTokens(@Body() body: RdAuthTokenDto) {
    const { code } = body;
    return this.rdStationService.exchangeCodeForTokens(code);
  }

  @ApiOperation({
    summary:
      'Recebe o callback OAuth2 do RD Station e troca o code por tokens',
  })
  @Get('rdstation/auth/callback')
  async handleAuthCallback(@Query('code') code?: string) {
    if (!code) {
      throw new HttpException(
        {
          ok: false,
          statusCode: 400,
          error: 'Authorization code is required',
        },
        400,
      );
    }

    const result = await this.rdStationService.exchangeCodeForTokens(code);

    if (!result.ok) {
      throw new HttpException(result, result.statusCode);
    }

    return {
      ...result,
      message: 'RD Station authorization completed successfully',
    };
  }

  @ApiOperation({ summary: 'Renova o access token usando refresh token' })
  @ApiBody({ type: RdRefreshTokenDto })
  @Post('rdstation/auth/refresh')
  refreshTokens(@Body() body: RdRefreshTokenDto) {
    const { refreshToken } = body;
    return this.rdStationService.refreshAccessToken(refreshToken);
  }

  @ApiOperation({ summary: 'Lista contatos do RD Station' })
  @Get('rdstation/contacts')
  listContacts(@Query() query: RdQueryParams) {
    return this.rdStationService.listContacts(query);
  }

  @ApiOperation({ summary: 'Busca um contato pelo id' })
  @Get('rdstation/contacts/:id')
  getContact(@Param('id') id: string) {
    return this.rdStationService.getContact(id);
  }

  @ApiOperation({ summary: 'Cria um contato no RD Station' })
  @ApiBody({ type: RdCreateEntityDto })
  @Post('rdstation/contacts')
  createContact(@Body() body: RdCreateEntityDto) {
    const { data } = body;
    return this.rdStationService.createContact(data ?? {});
  }

  @ApiOperation({ summary: 'Lista empresas do RD Station' })
  @Get('rdstation/organizations')
  listOrganizations(@Query() query: RdQueryParams) {
    return this.rdStationService.listOrganizations(query);
  }

  @ApiOperation({ summary: 'Cria uma empresa no RD Station' })
  @ApiBody({ type: RdCreateEntityDto })
  @Post('rdstation/organizations')
  createOrganization(@Body() body: RdCreateEntityDto) {
    const { data } = body;
    return this.rdStationService.createOrganization(data ?? {});
  }

  @ApiOperation({ summary: 'Lista negocios do RD Station' })
  @Get('rdstation/deals')
  listDeals(@Query() query: RdQueryParams) {
    return this.rdStationService.listDeals(query);
  }

  @ApiOperation({ summary: 'Busca um negocio pelo id' })
  @Get('rdstation/deals/:id')
  getDeal(@Param('id') id: string) {
    return this.rdStationService.getDeal(id);
  }

  @ApiOperation({ summary: 'Agrega os principais dados da conta em uma chamada' })
  @ApiQuery({
    name: 'pageLimit',
    required: false,
    description: 'Quantidade de itens por pagina',
    example: 200,
  })
  @Get('rdstation/snapshot')
  getAccountSnapshot(@Query() query: RdSnapshotQueryDto) {
    const { pageLimit } = query;
    const parsedPageLimit = Number(pageLimit);

    return this.rdStationService.getAccountSnapshot(
      Number.isFinite(parsedPageLimit) && parsedPageLimit > 0
        ? parsedPageLimit
        : 200,
    );
  }

  @ApiOperation({
    summary: 'Dispara a carga inicial completa e persiste dados no Postgres',
  })
  @Post('rdstation/sync/full')
  syncFull() {
    return this.rdStationSyncService.syncAll('full');
  }

  @ApiOperation({
    summary:
      'Dispara a sincronizacao incremental e persiste apenas o que mudou',
  })
  @Post('rdstation/sync/incremental')
  syncIncremental() {
    return this.rdStationSyncService.syncAll('incremental');
  }

  @ApiOperation({
    summary: 'Retorna o estado da sincronizacao e os volumes persistidos localmente',
  })
  @Get('rdstation/sync/status')
  getSyncStatus() {
    return this.rdStationSyncService.getSyncStatus();
  }

  @ApiOperation({ summary: 'Cria um negocio no RD Station' })
  @ApiBody({ type: RdCreateEntityDto })
  @Post('rdstation/deals')
  createDeal(@Body() body: RdCreateEntityDto) {
    const { data } = body;
    return this.rdStationService.createDeal(data ?? {});
  }
}
