import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { loadEnvFile } from './common/config/env-loader';
import { HealthModule } from './modules/health/health.module';
import { RdStationModule } from './modules/rd-station/rd-station.module';

loadEnvFile();

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DATABASE_HOST ?? 'localhost',
      port: Number(process.env.DATABASE_PORT ?? 5432),
      username: process.env.DATABASE_USERNAME ?? 'postgres',
      password: process.env.DATABASE_PASSWORD ?? 'postgres',
      database: process.env.DATABASE_NAME ?? 'api_rdstation',
      autoLoadEntities: true,
      synchronize: process.env.DATABASE_SYNCHRONIZE !== 'false',
      ssl:
        process.env.DATABASE_SSL === 'true'
          ? {
              rejectUnauthorized:
                process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === 'true',
            }
          : false,
    }),
    HealthModule,
    RdStationModule,
  ],
})
export class AppModule {}
