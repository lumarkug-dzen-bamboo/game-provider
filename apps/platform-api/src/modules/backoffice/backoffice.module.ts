import { Module } from '@nestjs/common';

/**
 * Back-office API for apps/backoffice: players, payments and withdrawal queue,
 * bonuses, games, staff roles (rbac.ts), append-only audit log, GGR/NGR and
 * cohort reports (from ClickHouse), regulator reports per jurisdiction.
 */
@Module({})
export class BackofficeModule {}
