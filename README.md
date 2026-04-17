# API RD Station

API NestJS com integração ao RD Station CRM v2.

Documentação usada como base:
- https://developers.rdstation.com/reference/crm-v2-introduction
- https://developers.rdstation.com/reference/obter-tokens-acesso
- https://developers.rdstation.com/reference/atualizar-access-token

## Estrutura

```text
src/
  common/
    config/
      env-loader.ts
  modules/
    health/
      health.controller.ts
      health.module.ts
      health.service.ts
    rd-station/
      dto/
      entities/
      types/
      rd-station.controller.ts
      rd-station-sync.service.ts
      rd-station.module.ts
      rd-station.service.ts
  app.module.ts
  main.ts
```

## Configuração

Instale as dependências:

```bash
npm install
```

Copie o exemplo e ajuste os valores:

```bash
cp .env.example .env
```

Configure as variáveis de ambiente:

```bash
PORT=3000
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USERNAME=postgres
DATABASE_PASSWORD=postgres
DATABASE_NAME=api_rdstation
DATABASE_SYNCHRONIZE=true
DATABASE_SSL=false
DATABASE_SSL_REJECT_UNAUTHORIZED=false
RD_STATION_CLIENT_ID=seu_client_id
RD_STATION_CLIENT_SECRET=seu_client_secret
RD_STATION_ACCESS_TOKEN=access_token_opcional
RD_STATION_REFRESH_TOKEN=refresh_token_opcional
RD_STATION_BASE_URL=https://api.rd.services/crm/v2
RD_STATION_AUTH_URL=https://api.rd.services/auth/token
RD_STATION_SYNC_ON_STARTUP=false
RD_STATION_SYNC_INTERVAL_ENABLED=true
RD_STATION_SYNC_INTERVAL_MS=900000
RD_STATION_SYNC_PAGE_LIMIT=200
```

`RD_STATION_ACCESS_TOKEN` e `RD_STATION_REFRESH_TOKEN` podem ser omitidos se você quiser obter os tokens via endpoint da própria aplicação.

## Subir o projeto

```bash
npm run start:dev
```

## Fluxo OAuth2

1. Obtenha o `code` do fluxo OAuth do RD Station.
2. Troque o `code` por tokens:

```bash
curl -X POST http://localhost:3000/rdstation/auth/token \
  -H 'Content-Type: application/json' \
  -d '{"code":"SEU_CODE"}'
```

3. Consulte o status local da autenticação:

```bash
curl http://localhost:3000/rdstation/auth/status
```

4. Renove o `access_token` quando necessário:

```bash
curl -X POST http://localhost:3000/rdstation/auth/refresh \
  -H 'Content-Type: application/json' \
  -d '{"refreshToken":"SEU_REFRESH_TOKEN_OPCIONAL"}'
```

Se a API do RD Station responder `401` e houver `refresh_token` configurado, a aplicação tenta renovar o token automaticamente e refazer a requisição uma vez.

## Endpoints expostos

### Saúde e webhook

- `GET /`
- `POST /webhooks/rdstation/crm`

### Autenticação RD Station

- `GET /rdstation/auth/status`
- `POST /rdstation/auth/token`
- `POST /rdstation/auth/refresh`
- `GET /rdstation/snapshot`
- `POST /rdstation/sync/full`
- `POST /rdstation/sync/incremental`
- `GET /rdstation/sync/status`

### Contatos

- `GET /rdstation/contacts`
- `GET /rdstation/contacts/:id`
- `POST /rdstation/contacts`

Exemplo:

```bash
curl "http://localhost:3000/rdstation/contacts?limit=10"
```

```bash
curl -X POST http://localhost:3000/rdstation/contacts \
  -H 'Content-Type: application/json' \
  -d '{
    "data": {
      "name": "Maria Silva",
      "email": "maria@example.com"
    }
  }'
```

### Empresas

- `GET /rdstation/organizations`
- `POST /rdstation/organizations`

### Negociações

- `GET /rdstation/deals`
- `GET /rdstation/deals/:id`
- `POST /rdstation/deals`

```bash
curl -X POST http://localhost:3000/rdstation/deals \
  -H 'Content-Type: application/json' \
  -d '{
    "data": {
      "name": "Nova oportunidade",
      "deal_stage_id": "SEU_STAGE_ID",
      "deal_pipeline_id": "SEU_PIPELINE_ID",
      "status": "ongoing"
    }
  }'
```

## Testes

```bash
npm run test
npm run test:e2e
```

## Snapshot completo da conta

Para puxar os principais dados do RD Station CRM em uma chamada só:

```bash
curl "http://localhost:3000/rdstation/snapshot?pageLimit=200"
```

O endpoint agrega de forma paginada:
- contatos
- empresas
- negociações
- usuários
- fontes
- segmentos
- produtos
- campos personalizados
- tarefas
- funis com suas etapas

Base oficial dos recursos usados:
- https://developers.rdstation.com/reference/crm-v2-list-contacts
- https://developers.rdstation.com/reference/crm-v2-list-organizations
- https://developers.rdstation.com/reference/crm-v2-list-deals
- https://developers.rdstation.com/reference/crm-v2-list-users
- https://developers.rdstation.com/reference/crm-v2-list-sources
- https://developers.rdstation.com/reference/crm-v2-list-segments
- https://developers.rdstation.com/reference/crm-v2-list-products
- https://developers.rdstation.com/reference/crm-v2-list-custom-fields
- https://developers.rdstation.com/reference/crm-v2-list-pipelines
- https://developers.rdstation.com/reference/crm-v2-list-stages-from-pipeline

## Persistência local e sincronização

A aplicação agora usa Postgres com TypeORM para salvar localmente:
- contatos
- empresas
- negócios
- campos personalizados
- eventos históricos normalizados a partir de tarefas e anotações de negócios
- estado e histórico das execuções de sincronização

Carga inicial completa:

```bash
curl -X POST http://localhost:3000/rdstation/sync/full
```

Sincronização incremental:

```bash
curl -X POST http://localhost:3000/rdstation/sync/incremental
```

Status do banco local e das execuções:

```bash
curl http://localhost:3000/rdstation/sync/status
```

Por padrão a aplicação agenda uma sincronização incremental a cada 15 minutos. O intervalo pode ser ajustado com `RD_STATION_SYNC_INTERVAL_MS`.
