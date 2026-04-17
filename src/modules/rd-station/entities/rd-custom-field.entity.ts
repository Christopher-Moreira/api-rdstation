import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('rd_custom_fields')
export class RdCustomFieldEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255 })
  rdStationId!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  label?: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  apiIdentifier?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  fieldType?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  entityType?: string | null;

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
