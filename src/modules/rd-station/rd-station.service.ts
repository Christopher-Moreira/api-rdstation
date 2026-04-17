import { Injectable } from '@nestjs/common';
import type { RdQueryParams } from './types/rd-query.type';

type RdRequestOptions = {
  method?: string;
  body?: unknown;
  query?: RdQueryParams;
  retryOnUnauthorized?: boolean;
};

type RdTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
};

type RdPaginatedCollection = {
  items: unknown[];
  pagesFetched: number;
  total?: number | null;
};

type RdPaginatedError = {
  ok: false;
  statusCode: number;
  error: unknown;
  path: string;
};

@Injectable()
export class RdStationService {
  private readonly crmBaseUrl =
    process.env.RD_STATION_BASE_URL ?? 'https://api.rd.services/crm/v2';
  private readonly tokenUrl =
    process.env.RD_STATION_AUTH_URL ?? 'https://api.rd.services/auth/token';
  private readonly clientId = process.env.RD_STATION_CLIENT_ID;
  private readonly clientSecret = process.env.RD_STATION_CLIENT_SECRET;

  private accessToken = process.env.RD_STATION_ACCESS_TOKEN;
  private refreshToken = process.env.RD_STATION_REFRESH_TOKEN;
  private accessTokenExpiresAt?: string;

  getAuthStatus() {
    return {
      hasAccessToken: Boolean(this.accessToken),
      hasRefreshToken: Boolean(this.refreshToken),
      hasClientCredentials: Boolean(this.clientId && this.clientSecret),
      accessTokenExpiresAt: this.accessTokenExpiresAt ?? null,
      crmBaseUrl: this.crmBaseUrl,
    };
  }

  async exchangeCodeForTokens(code: string) {
    return this.authenticate(
      {
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
      },
      `${this.tokenUrl}?token_by=code`,
    );
  }

  async refreshAccessToken(refreshToken?: string) {
    return this.authenticate({
      grant_type: 'refresh_token',
      refresh_token: refreshToken ?? this.refreshToken,
      client_id: this.clientId,
      client_secret: this.clientSecret,
    });
  }

  async listContacts(query?: RdQueryParams) {
    return this.request('/contacts', { query });
  }

  async getContact(id: string) {
    return this.request(`/contacts/${id}`);
  }

  async createContact(data: Record<string, unknown>) {
    return this.request('/contacts', {
      method: 'POST',
      body: { data },
    });
  }

  async listOrganizations(query?: RdQueryParams) {
    return this.request('/organizations', { query });
  }

  async createOrganization(data: Record<string, unknown>) {
    return this.request('/organizations', {
      method: 'POST',
      body: { data },
    });
  }

  async listDeals(query?: RdQueryParams) {
    return this.request('/deals', { query });
  }

  async getDeal(id: string) {
    return this.request(`/deals/${id}`);
  }

  async createDeal(data: Record<string, unknown>) {
    return this.request('/deals', {
      method: 'POST',
      body: { data },
    });
  }

  async listUsers(query?: RdQueryParams) {
    return this.request('/users', { query });
  }

  async listSources(query?: RdQueryParams) {
    return this.request('/sources', { query });
  }

  async listSegments(query?: RdQueryParams) {
    return this.request('/segments', { query });
  }

  async listProducts(query?: RdQueryParams) {
    return this.request('/products', { query });
  }

  async listCustomFields(query?: RdQueryParams) {
    return this.request('/custom_fields', { query });
  }

  async listPipelines(query?: RdQueryParams) {
    return this.request('/pipelines', { query });
  }

  async listPipelineStages(pipelineId: string, query?: RdQueryParams) {
    return this.request(`/pipelines/${pipelineId}/stages`, { query });
  }

  async listTasks(query?: RdQueryParams) {
    return this.request('/tasks', { query });
  }

  async listDealNotes(dealId: string, query?: RdQueryParams) {
    return this.request(`/deals/${dealId}/notes`, { query });
  }

  async getAccountSnapshot(pageLimit = 200) {
    const resources = await Promise.all([
      this.fetchAllPages('/contacts', pageLimit),
      this.fetchAllPages('/organizations', pageLimit),
      this.fetchAllPages('/deals', pageLimit),
      this.fetchAllPages('/users', pageLimit),
      this.fetchAllPages('/sources', pageLimit),
      this.fetchAllPages('/segments', pageLimit),
      this.fetchAllPages('/products', pageLimit),
      this.fetchAllPages('/custom_fields', pageLimit),
      this.fetchAllPages('/tasks', pageLimit),
      this.fetchAllPages('/pipelines', pageLimit),
    ]);

    const failedResource = resources.find((resource) => this.isPaginatedError(resource));

    if (failedResource) {
      return failedResource;
    }

    const [
      contacts,
      organizations,
      deals,
      users,
      sources,
      segments,
      products,
      customFields,
      tasks,
      pipelines,
    ] = resources as RdPaginatedCollection[];

    const pipelinesWithStages = await Promise.all(
      pipelines.items.map(async (pipeline) => {
        const pipelineRecord = this.asObject(pipeline);
        const pipelineId = pipelineRecord.id;

        if (typeof pipelineId !== 'string' || pipelineId.length === 0) {
          return {
            ...pipelineRecord,
            stages: [],
          };
        }

        const stages = await this.fetchAllPages(
          `/pipelines/${pipelineId}/stages`,
          pageLimit,
        );

        if (this.isPaginatedError(stages)) {
          return {
            ...pipelineRecord,
            stages: [],
            stagesError: stages,
          };
        }

        return {
          ...pipelineRecord,
          stages: stages.items,
        };
      }),
    );

    return {
      ok: true,
      syncedAt: new Date().toISOString(),
      pageLimit,
      counts: {
        contacts: contacts.items.length,
        organizations: organizations.items.length,
        deals: deals.items.length,
        users: users.items.length,
        sources: sources.items.length,
        segments: segments.items.length,
        products: products.items.length,
        customFields: customFields.items.length,
        tasks: tasks.items.length,
        pipelines: pipelines.items.length,
      },
      pagesFetched: {
        contacts: contacts.pagesFetched,
        organizations: organizations.pagesFetched,
        deals: deals.pagesFetched,
        users: users.pagesFetched,
        sources: sources.pagesFetched,
        segments: segments.pagesFetched,
        products: products.pagesFetched,
        customFields: customFields.pagesFetched,
        tasks: tasks.pagesFetched,
        pipelines: pipelines.pagesFetched,
      },
      data: {
        contacts: contacts.items,
        organizations: organizations.items,
        deals: deals.items,
        users: users.items,
        sources: sources.items,
        segments: segments.items,
        products: products.items,
        customFields: customFields.items,
        tasks: tasks.items,
        pipelines: pipelinesWithStages,
      },
    };
  }

  private async authenticate(
    payload: Record<string, string | number | undefined>,
    url = this.tokenUrl,
  ) {
    if (!payload.client_id || !payload.client_secret) {
      return {
        ok: false,
        statusCode: 500,
        error:
          'RD_STATION_CLIENT_ID and RD_STATION_CLIENT_SECRET must be configured',
      };
    }

    if (payload.grant_type === 'refresh_token' && !payload.refresh_token) {
      return {
        ok: false,
        statusCode: 500,
        error: 'RD_STATION_REFRESH_TOKEN is not configured',
      };
    }

    if ('code' in payload && !payload.code) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Authorization code is required',
      };
    }

    const body = new URLSearchParams();

    for (const [key, value] of Object.entries(payload)) {
      if (value !== undefined && value !== null) {
        body.append(key, String(value));
      }
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    const rawBody = await response.text();
    const parsedBody = this.tryParseJson(rawBody);

    if (response.ok && this.isTokenResponse(parsedBody)) {
      this.storeTokens(parsedBody);
    }

    return {
      ok: response.ok,
      statusCode: response.status,
      data: parsedBody,
    };
  }

  private async request(path: string, options: RdRequestOptions = {}) {
    if (!this.accessToken) {
      return {
        ok: false,
        statusCode: 500,
        error:
          'RD_STATION_ACCESS_TOKEN is not configured. Obtain tokens with /rdstation/auth/token or configure environment variables.',
      };
    }

    const response = await fetch(this.buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (
      response.status === 401 &&
      options.retryOnUnauthorized !== false &&
      this.refreshToken
    ) {
      const refreshResponse = await this.refreshAccessToken();

      if (refreshResponse.ok) {
        return this.request(path, {
          ...options,
          retryOnUnauthorized: false,
        });
      }
    }

    const rawBody = await response.text();
    const parsedBody = this.tryParseJson(rawBody);

    return {
      ok: response.ok,
      statusCode: response.status,
      data: parsedBody,
    };
  }

  async fetchAllPages(
    path: string,
    pageLimit: number,
    query?: RdQueryParams,
  ): Promise<RdPaginatedCollection | RdPaginatedError> {
    const items: unknown[] = [];
    let page = 1;
    let total: number | null | undefined;

    while (true) {
      const response = await this.request(path, {
        query: {
          ...query,
          'page[number]': page,
          'page[limit]': pageLimit,
          'page[size]': pageLimit,
        },
      });

      if (!response.ok) {
        return {
          ok: false,
          statusCode: response.statusCode,
          error: 'error' in response ? response.error : response.data,
          path,
        };
      }

      const pageItems = this.extractCollectionItems(response.data);
      const meta = this.extractMeta(response.data);

      items.push(...pageItems);
      total = meta.total;

      const currentPage =
        meta.pageNumber ??
        meta.number ??
        meta.currentPage ??
        meta.page ??
        page;
      const lastPage =
        meta.totalPages ??
        meta.lastPage ??
        (typeof total === 'number' ? Math.ceil(total / pageLimit) : undefined);

      if (pageItems.length === 0) {
        break;
      }

      if (lastPage && currentPage >= lastPage) {
        break;
      }

      if (pageItems.length < pageLimit && !lastPage) {
        break;
      }

      page += 1;
    }

    return {
      items,
      pagesFetched: page,
      total,
    } satisfies RdPaginatedCollection;
  }

  private buildUrl(path: string, query?: RdQueryParams) {
    const url = new URL(`${this.crmBaseUrl}${path}`);

    if (!query) {
      return url.toString();
    }

    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) {
        continue;
      }

      if (Array.isArray(value)) {
        value.forEach((item) => url.searchParams.append(key, String(item)));
        continue;
      }

      url.searchParams.append(key, String(value));
    }

    return url.toString();
  }

  private isTokenResponse(payload: unknown): payload is RdTokenResponse {
    return Boolean(
      payload &&
        typeof payload === 'object' &&
        'access_token' in payload &&
        typeof payload.access_token === 'string',
    );
  }

  private storeTokens(payload: RdTokenResponse) {
    this.accessToken = payload.access_token;

    if (payload.refresh_token) {
      this.refreshToken = payload.refresh_token;
    }

    if (payload.expires_in) {
      this.accessTokenExpiresAt = new Date(
        Date.now() + payload.expires_in * 1000,
      ).toISOString();
      return;
    }

    this.accessTokenExpiresAt = undefined;
  }

  private tryParseJson(payload: string) {
    if (!payload) {
      return null;
    }

    try {
      return JSON.parse(payload);
    } catch {
      return payload;
    }
  }

  private extractCollectionItems(payload: unknown) {
    if (Array.isArray(payload)) {
      return payload;
    }

    if (!payload || typeof payload !== 'object') {
      return [];
    }

    const record = payload as Record<string, unknown>;

    if (Array.isArray(record.data)) {
      return record.data;
    }

    const firstArrayEntry = Object.values(record).find(Array.isArray);
    return Array.isArray(firstArrayEntry) ? firstArrayEntry : [];
  }

  private extractMeta(payload: unknown) {
    if (!payload || typeof payload !== 'object') {
      return {};
    }

    const record = payload as Record<string, unknown>;
    const meta =
      (record.meta as Record<string, unknown> | undefined) ??
      (record.page as Record<string, unknown> | undefined) ??
      {};

    return {
      total: this.asNumber(meta.total),
      totalPages:
        this.asNumber(meta.total_pages) ?? this.asNumber(meta.totalPages),
      pageNumber:
        this.asNumber(meta.page_number) ?? this.asNumber(meta.pageNumber),
      currentPage:
        this.asNumber(meta.current_page) ?? this.asNumber(meta.currentPage),
      lastPage: this.asNumber(meta.last_page) ?? this.asNumber(meta.lastPage),
      number: this.asNumber(meta.number),
      page: this.asNumber(meta.page),
    };
  }

  private asNumber(value: unknown) {
    return typeof value === 'number'
      ? value
      : typeof value === 'string' && value.length > 0
        ? Number(value)
        : undefined;
  }

  private asObject(value: unknown) {
    return value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};
  }

  private isPaginatedError(
    value: RdPaginatedCollection | RdPaginatedError,
  ): value is RdPaginatedError {
    return 'ok' in value && value.ok === false;
  }
}
