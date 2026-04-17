import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('rd_deals')
export class RdDealEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255 })
  rdStationId!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  name?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  status?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  organizationRdStationId?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  contactRdStationId?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  userRdStationId?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  pipelineRdStationId?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  stageRdStationId?: string | null;

  @Column({ type: 'numeric', nullable: true })
  amount?: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  rdCreatedAt?: Date | null;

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
