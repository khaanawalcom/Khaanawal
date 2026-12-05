#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0268b6a41abc04968b8d70e68d418de00906f4544211ae8ecb955b936e5db9af/contract';
import startContract from '../../snapshots/0268b6a41abc04968b8d70e68d418de00906f4544211ae8ecb955b936e5db9af/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/424fcf331910ec7c9ae83437ac258e28225135d8b129cf5355353e2bce3353c3/contract';
import endContract from '../../snapshots/424fcf331910ec7c9ae83437ac258e28225135d8b129cf5355353e2bce3353c3/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'AdCampaign',
        column: col('translationsJson', 'text', {
          notNull: true,
          default: lit('{}'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
