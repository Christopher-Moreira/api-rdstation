import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('rd_historical_events')
@Index(['sourceType', 'rdStationId'], { unique: true })
export class RdHistoricalEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 100 })
  sourceType!: string;

  @Column({ type: 'varchar', length: 255 })
  rdStationId!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  parentDealRdStationId?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  parentContactRdStationId?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  title?: string | null;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  eventType?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  registeredAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  rdUpdatedAt?: Date | null;

  @Column({ type: 'jsonb' })
  normalizedData!: Record<string, unknown>;

  @Column({ type: 'jsonb' })
  rawData!: Record<string, unknown>;

  @Column({ type: 'timestamptz' })
  syncedAt!: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
