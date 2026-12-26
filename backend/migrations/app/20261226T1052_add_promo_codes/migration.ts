#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/2fa65df3a1467c4fb8b91131f652ddb5c64e496e5b29d974cdd5038ebe2bfa48/contract';
import endContract from '../../snapshots/2fa65df3a1467c4fb8b91131f652ddb5c64e496e5b29d974cdd5038ebe2bfa48/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/4588ed36bdcdd361947ae82e488ddb1e1a270a17327d05ede27a691dcf97fc0f/contract';
import startContract from '../../snapshots/4588ed36bdcdd361947ae82e488ddb1e1a270a17327d05ede27a691dcf97fc0f/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'PromoCode',
        columns: [
          col('assignedPhone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('assignedToLabel', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('expiresAt', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('maxUses', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('planType', 'text', {
            notNull: true,
            default: lit('FIRST_6M'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('redemptionsJson', 'text', {
            notNull: true,
            default: lit('[]'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('usedCount', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Khanawal',
        column: col('promoCodeUsed', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'PromoCode',
        index: 'PromoCode_code_key',
        columns: ['code'],
        extras: { unique: true },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
