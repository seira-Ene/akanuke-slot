// src/data/sampleData.ts から supabase/seed.sql を生成する（npm run db:seed）
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SAMPLE_CATEGORIES } from '../src/data/sampleData';
import { buildSeedSql } from '../src/data/seedSql';

const out = fileURLToPath(new URL('../supabase/seed.sql', import.meta.url));
writeFileSync(out, buildSeedSql(SAMPLE_CATEGORIES), 'utf8');
console.log(`wrote ${out}`);
