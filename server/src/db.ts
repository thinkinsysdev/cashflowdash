import { Pool } from 'pg'
import { readFileSync } from 'fs'
import { join } from 'path'
import dotenv from 'dotenv'

dotenv.config({ path: process.env.NODE_ENV === 'production' ? '.env.production' : '.env.development' })

export const pool = new Pool({
  host:     process.env.PGHOST     ?? 'localhost',
  port:     parseInt(process.env.PGPORT ?? '5432'),
  database: process.env.PGDATABASE ?? 'cashflow',
  user:     process.env.PGUSER     ?? process.env.USER,
  password: process.env.PGPASSWORD,
})

import { readdirSync } from 'fs'

export async function runMigrations() {
  const migrationsDir = join(__dirname, '../migrations')
  const files = readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort()

  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), 'utf8')
    await pool.query(sql)
    console.log(`✓ Migration applied: ${file}`)
  }
}
