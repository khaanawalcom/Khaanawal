#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/2fca9175681d922d55214067e40b329a3544717663648ec86e08ece3f4d1c6e1/contract';
import startContract from '../../snapshots/2fca9175681d922d55214067e40b329a3544717663648ec86e08ece3f4d1c6e1/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bb8a3e35e3cf45716e4a59b6923bee338463e6a9f552be789433dc70aa061ebf/contract';
import endContract from '../../snapshots/bb8a3e35e3cf45716e4a59b6923bee338463e6a9f552be789433dc70aa061ebf/contract.json' with { type: 'json' };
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
        table: 'City',
        columns: [
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('defaultArea', 'text', {
            notNull: true,
            default: lit(''),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('lat', 'float8', {
            notNull: true,
            default: lit(18.5074),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('lng', 'float8', {
            notNull: true,
            default: lit(73.8077),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('sortOrder', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'City',
        index: 'City_name_key',
        columns: ['name'],
        extras: { unique: true },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
