import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('rd_sync_states')
export class RdSyncStateEntity {
  @PrimaryColumn({ type: 'varchar', length: 100 })
  resource!: string;

  @Column({ type: 'timestamptz', nullable: true })
  lastCursorAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastFullSyncAt?: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastIncrementalSyncAt?: Date | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  lastStatus?: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
