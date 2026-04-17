import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('rd_organizations')
export class RdOrganizationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255 })
  rdStationId!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  name?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  legalName?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  phone?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  segment?: string | null;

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
