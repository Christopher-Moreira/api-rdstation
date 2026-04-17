import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RdStationController } from './rd-station.controller';
import { RdStationService } from './rd-station.service';
import { RdStationSyncService } from './rd-station-sync.service';
import { RdContactEntity } from './entities/rd-contact.entity';
import { RdOrganizationEntity } from './entities/rd-organization.entity';
import { RdDealEntity } from './entities/rd-deal.entity';
import { RdCustomFieldEntity } from './entities/rd-custom-field.entity';
import { RdHistoricalEventEntity } from './entities/rd-historical-event.entity';
import { RdSyncStateEntity } from './entities/rd-sync-state.entity';
import { RdSyncRunEntity } from './entities/rd-sync-run.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RdContactEntity,
      RdOrganizationEntity,
      RdDealEntity,
      RdCustomFieldEntity,
      RdHistoricalEventEntity,
      RdSyncStateEntity,
      RdSyncRunEntity,
    ]),
  ],
  controllers: [RdStationController],
  providers: [RdStationService, RdStationSyncService],
  exports: [RdStationService, RdStationSyncService],
})
export class RdStationModule {}
