import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { RdStationService } from './rd-station.service';
import { RdContactEntity } from './entities/rd-contact.entity';
import { RdOrganizationEntity } from './entities/rd-organization.entity';
import { RdDealEntity } from './entities/rd-deal.entity';
import { RdCustomFieldEntity } from './entities/rd-custom-field.entity';
import { RdHistoricalEventEntity } from './entities/rd-historical-event.entity';
import { RdSyncStateEntity } from './entities/rd-sync-state.entity';
import { RdSyncRunEntity } from './entities/rd-sync-run.entity';

type SyncMode = 'full' | 'incremental';

type SyncResource =
  | 'contacts'
  | 'organizations'
  | 'deals'
  | 'custom_fields'
  | 'tasks'
  | 'deal_notes';

type SyncSummary = {
  resource: SyncResource;
  mode: SyncMode;
  fetched: number;
  saved: number;
  cursorAt: string | null;
  status: 'success' | 'error';
  error?: string;
};

@Injectable()
export class RdStationSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RdStationSyncService.name);
  private readonly intervalName = 'rd-station-incremental-sync';
  private syncInProgress = false;

  constructor(
    private readonly rdStationService: RdStationService,
    private readonly schedulerRegistry: SchedulerRegistry,
    @InjectRepository(RdContactEntity)
    private readonly contactRepository: Repository<RdContactEntity>,
    @InjectRepository(RdOrganizationEntity)
    private readonly organizationRepository: Repository<RdOrganizationEntity>,
    @InjectRepository(RdDealEntity)
    private readonly dealRepository: Repository<RdDealEntity>,
    @InjectRepository(RdCustomFieldEntity)
    private readonly customFieldRepository: Repository<RdCustomFieldEntity>,
    @InjectRepository(RdHistoricalEventEntity)
    private readonly historicalEventRepository: Repository<RdHistoricalEventEntity>,
    @InjectRepository(RdSyncStateEntity)
    private readonly syncStateRepository: Repository<RdSyncStateEntity>,
    @InjectRepository(RdSyncRunEntity)
    private readonly syncRunRepository: Repository<RdSyncRunEntity>,
  ) {}

  async onModuleInit() {
    this.registerIncrementalSyncInterval();

    if (process.env.RD_STATION_SYNC_ON_STARTUP === 'true') {
      this.logger.log('RD Station full sync scheduled on startup');
      setTimeout(() => {
        void this.syncAll('full');
      }, 1000);
    }
  }

  onModuleDestroy() {
    try {
      this.schedulerRegistry.deleteInterval(this.intervalName);
    } catch {
      return;
    }
  }

  async syncAll(mode: SyncMode) {
    if (this.syncInProgress) {
      return {
        ok: false,
        message: 'A synchronization is already in progress',
      };
    }

    this.syncInProgress = true;
    this.logger.log(`Starting RD Station ${mode} synchronization`);

    try {
      const resources: SyncResource[] = [
        'contacts',
        'organizations',
        'deals',
        'custom_fields',
        'tasks',
        'deal_notes',
      ];

      const results: SyncSummary[] = [];

      for (const resource of resources) {
        results.push(await this.syncResource(resource, mode));
      }

      return {
        ok: results.every((result) => result.status === 'success'),
        mode,
        startedAt: new Date().toISOString(),
        results,
      };
    } finally {
      this.syncInProgress = false;
    }
  }

  async getSyncStatus() {
    const [contacts, organizations, deals, customFields, historicalEvents] =
      await Promise.all([
        this.contactRepository.count(),
        this.organizationRepository.count(),
        this.dealRepository.count(),
        this.customFieldRepository.count(),
        this.historicalEventRepository.count(),
      ]);

    const [states, latestRuns] = await Promise.all([
      this.syncStateRepository.find({
        order: {
          resource: 'ASC',
        },
      }),
      this.syncRunRepository.find({
        order: {
          startedAt: 'DESC',
        },
        take: 10,
      }),
    ]);

    return {
      syncInProgress: this.syncInProgress,
      counts: {
        contacts,
        organizations,
        deals,
        customFields,
        historicalEvents,
      },
      states,
      latestRuns,
    };
  }

  private async syncResource(resource: SyncResource, mode: SyncMode) {
    const startedAt = new Date();
    const run = await this.syncRunRepository.save({
      resource,
      mode,
      status: 'running',
      startedAt,
    });

    try {
      let summary: SyncSummary;

      switch (resource) {
        case 'contacts':
          summary = await this.syncContacts(mode);
          break;
        case 'organizations':
          summary = await this.syncOrganizations(mode);
          break;
        case 'deals':
          summary = await this.syncDeals(mode);
          break;
        case 'custom_fields':
          summary = await this.syncCustomFields(mode);
          break;
        case 'tasks':
          summary = await this.syncTasks(mode);
          break;
        case 'deal_notes':
          summary = await this.syncDealNotes(mode);
          break;
      }

      await this.syncRunRepository.update(
        run.id,
        {
          status: summary.status,
          recordsFetched: summary.fetched,
          recordsSaved: summary.saved,
          error: summary.error ?? null,
          metadata: {
            cursorAt: summary.cursorAt,
          } as unknown as QueryDeepPartialEntity<Record<string, unknown>>,
          finishedAt: new Date(),
        },
      );

      return summary;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown sync error';

      await this.syncRunRepository.update(run.id, {
        status: 'error',
        error: message,
        finishedAt: new Date(),
      });

      await this.updateSyncState(resource, mode, null, 'error');

      return {
        resource,
        mode,
        fetched: 0,
        saved: 0,
        cursorAt: null,
        status: 'error' as const,
        error: message,
      };
    }
  }

  private async syncContacts(mode: SyncMode) {
    const items = await this.fetchResourceItems('/contacts', 'contacts', mode);
    const rows = items.map((item) => this.normalizeContact(item));
    const latestCursor = this.getLatestCursor(items, 'updated_at');

    if (rows.length > 0) {
      await this.contactRepository.upsert(
        rows as QueryDeepPartialEntity<RdContactEntity>[],
        ['rdStationId'],
      );
    }

    await this.updateSyncState('contacts', mode, latestCursor, 'success');

    return this.buildSummary('contacts', mode, items.length, rows.length, latestCursor);
  }

  private async syncOrganizations(mode: SyncMode) {
    const items = await this.fetchResourceItems(
      '/organizations',
      'organizations',
      mode,
    );
    const rows = items.map((item) => this.normalizeOrganization(item));
    const latestCursor = this.getLatestCursor(items, 'updated_at');

    if (rows.length > 0) {
      await this.organizationRepository.upsert(
        rows as QueryDeepPartialEntity<RdOrganizationEntity>[],
        ['rdStationId'],
      );
    }

    await this.updateSyncState('organizations', mode, latestCursor, 'success');

    return this.buildSummary(
      'organizations',
      mode,
      items.length,
      rows.length,
      latestCursor,
    );
  }

  private async syncDeals(mode: SyncMode) {
    const items = await this.fetchResourceItems('/deals', 'deals', mode);
    const rows = items.map((item) => this.normalizeDeal(item));
    const latestCursor = this.getLatestCursor(items, 'updated_at');

    if (rows.length > 0) {
      await this.dealRepository.upsert(
        rows as QueryDeepPartialEntity<RdDealEntity>[],
        ['rdStationId'],
      );
    }

    await this.updateSyncState('deals', mode, latestCursor, 'success');

    return this.buildSummary('deals', mode, items.length, rows.length, latestCursor);
  }

  private async syncCustomFields(mode: SyncMode) {
    const items = await this.fetchResourceItems(
      '/custom_fields',
      'custom_fields',
      'full',
    );
    const rows = items.map((item) => this.normalizeCustomField(item));

    if (rows.length > 0) {
      await this.customFieldRepository.upsert(
        rows as QueryDeepPartialEntity<RdCustomFieldEntity>[],
        ['rdStationId'],
      );
    }

    const cursorAt = new Date();
    await this.updateSyncState('custom_fields', mode, cursorAt, 'success');

    return this.buildSummary(
      'custom_fields',
      mode,
      items.length,
      rows.length,
      cursorAt,
    );
  }

  private async syncTasks(mode: SyncMode) {
    const items = await this.fetchResourceItems('/tasks', 'tasks', mode);
    const rows = items.map((item) => this.normalizeTaskEvent(item));
    const latestCursor = this.getLatestCursor(items, 'updated_at');

    if (rows.length > 0) {
      await this.historicalEventRepository.upsert(
        rows as QueryDeepPartialEntity<RdHistoricalEventEntity>[],
        ['sourceType', 'rdStationId'],
      );
    }

    await this.updateSyncState('tasks', mode, latestCursor, 'success');

    return this.buildSummary('tasks', mode, items.length, rows.length, latestCursor);
  }

  private async syncDealNotes(mode: SyncMode) {
    const deals = await this.dealRepository.find({
      select: {
        rdStationId: true,
      },
      order: {
        updatedAt: 'DESC',
      },
    });

    let fetched = 0;
    let saved = 0;
    let latestCursor: Date | null = null;
    const query = await this.buildIncrementalQuery('deal_notes', mode, 'created_at');

    for (const deal of deals) {
      const response = await this.rdStationService.fetchAllPages(
        `/deals/${deal.rdStationId}/notes`,
        this.getPageLimit(),
        query,
      );

      if (this.isApiError(response)) {
        throw new Error(
          `Failed to synchronize deal notes for deal ${deal.rdStationId}: ${JSON.stringify(response.error)}`,
        );
      }

      const rows = response.items.map((item) =>
        this.normalizeDealNote(item, deal.rdStationId),
      );

      if (rows.length > 0) {
        await this.historicalEventRepository.upsert(
          rows as QueryDeepPartialEntity<RdHistoricalEventEntity>[],
          ['sourceType', 'rdStationId'],
        );
      }

      fetched += response.items.length;
      saved += rows.length;

      const cursor = this.getLatestCursor(response.items, 'created_at');
      if (cursor && (!latestCursor || cursor > latestCursor)) {
        latestCursor = cursor;
      }
    }

    await this.updateSyncState('deal_notes', mode, latestCursor, 'success');

    return this.buildSummary(
      'deal_notes',
      mode,
      fetched,
      saved,
      latestCursor,
    );
  }

  private async fetchResourceItems(
    path: string,
    resource: SyncResource,
    mode: SyncMode,
    cursorField = 'updated_at',
  ) {
    const response = await this.rdStationService.fetchAllPages(
      path,
      this.getPageLimit(),
      await this.buildIncrementalQuery(resource, mode, cursorField),
    );

    if (this.isApiError(response)) {
      throw new Error(
        `Failed to synchronize ${resource}: ${JSON.stringify(response.error)}`,
      );
    }

    return response.items;
  }

  private async buildIncrementalQuery(
    resource: SyncResource,
    mode: SyncMode,
    cursorField: string,
  ) {
    if (mode === 'full') {
      return {};
    }

    const state = await this.syncStateRepository.findOne({
      where: {
        resource,
      },
    });

    if (!state?.lastCursorAt) {
      return {};
    }

    return {
      [cursorField]: `gte:${state.lastCursorAt.toISOString()}`,
    };
  }

  private async updateSyncState(
    resource: SyncResource,
    mode: SyncMode,
    cursorAt: Date | null,
    status: 'success' | 'error',
  ) {
    await this.syncStateRepository.upsert(
      {
        resource,
        lastCursorAt: cursorAt,
        lastFullSyncAt: mode === 'full' && status === 'success' ? new Date() : undefined,
        lastIncrementalSyncAt:
          mode === 'incremental' && status === 'success' ? new Date() : undefined,
        lastStatus: status,
      },
      ['resource'],
    );
  }

  private normalizeContact(item: unknown): Partial<RdContactEntity> {
    const record = this.asObject(item);
    return {
      rdStationId: this.getId(record),
      name: this.asString(record.name),
      email:
        this.asString(record.email) ??
        this.asString(this.getFirstArrayObjectValue(record.emails, 'email')),
      jobTitle:
        this.asString(record.job_title) ?? this.asString(record.title),
      phone:
        this.asString(record.phone) ??
        this.asString(this.getFirstArrayObjectValue(record.phones, 'phone')),
      organizationRdStationId:
        this.asString(record.organization_id) ??
        this.asString(this.getNestedObjectValue(record.organization, 'id')),
      rdCreatedAt: this.asDate(record.created_at),
      rdUpdatedAt: this.asDate(record.updated_at),
      normalizedData: record,
      rawData: record,
      syncedAt: new Date(),
    };
  }

  private normalizeOrganization(item: unknown): Partial<RdOrganizationEntity> {
    const record = this.asObject(item);
    return {
      rdStationId: this.getId(record),
      name: this.asString(record.name),
      legalName:
        this.asString(record.legal_name) ?? this.asString(record.name),
      email: this.asString(record.email),
      phone: this.asString(record.phone),
      segment: this.asString(record.segment),
      rdCreatedAt: this.asDate(record.created_at),
      rdUpdatedAt: this.asDate(record.updated_at),
      normalizedData: record,
      rawData: record,
      syncedAt: new Date(),
    };
  }

  private normalizeDeal(item: unknown): Partial<RdDealEntity> {
    const record = this.asObject(item);
    return {
      rdStationId: this.getId(record),
      name: this.asString(record.name),
      status: this.asString(record.status),
      organizationRdStationId:
        this.asString(record.organization_id) ??
        this.asString(this.getNestedObjectValue(record.organization, 'id')),
      contactRdStationId:
        this.asString(record.contact_id) ??
        this.asString(this.getNestedObjectValue(record.contact, 'id')),
      userRdStationId:
        this.asString(record.user_id) ??
        this.asString(this.getNestedObjectValue(record.user, 'id')),
      pipelineRdStationId:
        this.asString(record.deal_pipeline_id) ??
        this.asString(this.getNestedObjectValue(record.pipeline, 'id')),
      stageRdStationId:
        this.asString(record.deal_stage_id) ??
        this.asString(this.getNestedObjectValue(record.stage, 'id')),
      amount: this.asNumber(record.amount) ?? this.asNumber(record.value),
      closedAt: this.asDate(record.closed_at),
      rdCreatedAt: this.asDate(record.created_at),
      rdUpdatedAt: this.asDate(record.updated_at),
      normalizedData: record,
      rawData: record,
      syncedAt: new Date(),
    };
  }

  private normalizeCustomField(
    item: unknown,
  ): Partial<RdCustomFieldEntity> {
    const record = this.asObject(item);
    return {
      rdStationId: this.getId(record),
      label: this.asString(record.label) ?? this.asString(record.name),
      apiIdentifier:
        this.asString(record.api_identifier) ?? this.asString(record.slug),
      fieldType:
        this.asString(record.field_type) ?? this.asString(record.type),
      entityType:
        this.asString(record.entity_type) ?? this.asString(record.entity),
      normalizedData: record,
      rawData: record,
      syncedAt: new Date(),
    };
  }

  private normalizeTaskEvent(
    item: unknown,
  ): Partial<RdHistoricalEventEntity> {
    const record = this.asObject(item);
    return {
      sourceType: 'task',
      rdStationId: this.getId(record),
      parentDealRdStationId:
        this.asString(record.deal_id) ??
        this.asString(this.getNestedObjectValue(record.deal, 'id')),
      parentContactRdStationId:
        this.asString(record.contact_id) ??
        this.asString(this.getNestedObjectValue(record.contact, 'id')),
      title: this.asString(record.subject) ?? this.asString(record.title),
      description:
        this.asString(record.description) ?? this.asString(record.body),
      eventType: this.asString(record.type) ?? 'task',
      registeredAt:
        this.asDate(record.created_at) ?? this.asDate(record.registered_at),
      rdUpdatedAt: this.asDate(record.updated_at),
      normalizedData: record,
      rawData: record,
      syncedAt: new Date(),
    };
  }

  private normalizeDealNote(
    item: unknown,
    parentDealRdStationId: string,
  ): Partial<RdHistoricalEventEntity> {
    const record = this.asObject(item);
    return {
      sourceType: 'deal_note',
      rdStationId: this.getId(record),
      parentDealRdStationId,
      title: 'Deal note',
      description:
        this.asString(record.content) ??
        this.asString(record.description) ??
        this.asString(record.note),
      eventType: 'deal_note',
      registeredAt:
        this.asDate(record.created_at) ?? this.asDate(record.registered_at),
      rdUpdatedAt: this.asDate(record.updated_at),
      normalizedData: record,
      rawData: record,
      syncedAt: new Date(),
    };
  }

  private getLatestCursor(items: unknown[], fieldName: string) {
    let latest: Date | null = null;

    for (const item of items) {
      const candidate = this.asDate(this.asObject(item)[fieldName]);

      if (candidate && (!latest || candidate > latest)) {
        latest = candidate;
      }
    }

    return latest;
  }

  private registerIncrementalSyncInterval() {
    const enabled = process.env.RD_STATION_SYNC_INTERVAL_ENABLED !== 'false';

    if (!enabled) {
      return;
    }

    const interval = setInterval(() => {
      void this.syncAll('incremental');
    }, this.getIncrementalSyncIntervalMs());

    this.schedulerRegistry.addInterval(this.intervalName, interval);
  }

  private getIncrementalSyncIntervalMs() {
    const rawValue = Number(process.env.RD_STATION_SYNC_INTERVAL_MS);

    if (Number.isFinite(rawValue) && rawValue > 0) {
      return rawValue;
    }

    return 15 * 60 * 1000;
  }

  private getPageLimit() {
    const rawValue = Number(process.env.RD_STATION_SYNC_PAGE_LIMIT);

    if (Number.isFinite(rawValue) && rawValue > 0) {
      return rawValue;
    }

    return 200;
  }

  private isApiError(value: {
    items?: unknown[];
    error?: unknown;
  }): value is { ok: false; statusCode: number; error: unknown; path: string } {
    return 'ok' in value && value.ok === false;
  }

  private buildSummary(
    resource: SyncResource,
    mode: SyncMode,
    fetched: number,
    saved: number,
    cursorAt: Date | null,
  ): SyncSummary {
    return {
      resource,
      mode,
      fetched,
      saved,
      cursorAt: cursorAt?.toISOString() ?? null,
      status: 'success',
    };
  }

  private asObject(value: unknown) {
    return value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};
  }

  private getId(record: Record<string, unknown>) {
    const id = record.id;

    if (typeof id === 'string' && id.length > 0) {
      return id;
    }

    if (typeof id === 'number') {
      return String(id);
    }

    throw new Error('RD Station payload is missing a valid id');
  }

  private asString(value: unknown) {
    if (typeof value === 'string') {
      return value;
    }

    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }

    return null;
  }

  private asNumber(value: unknown) {
    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'string' && value.trim().length > 0) {
      const parsed = Number(value);
      return Number.isNaN(parsed) ? null : parsed;
    }

    return null;
  }

  private asDate(value: unknown) {
    if (value instanceof Date) {
      return value;
    }

    if (typeof value !== 'string' || value.length === 0) {
      return null;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  private getFirstArrayObjectValue(value: unknown, field: string) {
    if (!Array.isArray(value) || value.length === 0) {
      return null;
    }

    const first = value[0];

    if (!first || typeof first !== 'object') {
      return null;
    }

    return (first as Record<string, unknown>)[field] ?? null;
  }

  private getNestedObjectValue(value: unknown, field: string) {
    if (!value || typeof value !== 'object') {
      return null;
    }

    return (value as Record<string, unknown>)[field] ?? null;
  }
}
