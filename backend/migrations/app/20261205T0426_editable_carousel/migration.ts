#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0268b6a41abc04968b8d70e68d418de00906f4544211ae8ecb955b936e5db9af/contract';
import endContract from '../../snapshots/0268b6a41abc04968b8d70e68d418de00906f4544211ae8ecb955b936e5db9af/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/bb8a3e35e3cf45716e4a59b6923bee338463e6a9f552be789433dc70aa061ebf/contract';
import startContract from '../../snapshots/bb8a3e35e3cf45716e4a59b6923bee338463e6a9f552be789433dc70aa061ebf/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('badge', 'text', {
          notNull: true,
          default: lit('Featured Kitchen'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('ctaLabel', 'text', {
          notNull: true,
          default: lit('Visit Khanawal'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('ctaType', 'text', {
          notNull: true,
          default: lit('KHANAWAL'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('imageUrl', 'text', {
          notNull: true,
          default: lit('/images/carousel-veg-thali.jpg'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('isCutout', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('line2', 'text', {
          notNull: true,
          default: lit(''),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('mealType', 'text', {
          notNull: true,
          default: lit('all'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('sortOrder', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.setDefault({
        schema: 'public',
        table: 'AdCampaign',
        column: col('city', 'text', { default: lit('All'), codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dropNotNull({ schema: 'public', table: 'AdCampaign', column: 'khanawalId' }),
      this.setDefault({
        schema: 'public',
        table: 'AdCampaign',
        column: col('planType', 'text', {
          default: lit('FEATURED_DISH'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.setDefault({
        schema: 'public',
        table: 'AdCampaign',
        column: col('subtext', 'text', { default: lit(''), codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
