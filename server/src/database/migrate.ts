import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  closeDatabasePool,
  getDatabasePool,
} from './connection.js'

const currentDir = path.dirname(fileURLToPath(import.meta.url))

async function loadSchemaSql(): Promise<string> {
  const candidates = [
    path.resolve(currentDir, './schema.sql'),
    path.resolve(currentDir, '../../src/database/schema.sql'),
  ]

  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate, 'utf-8')
    } catch {
      // Try next path
    }
  }

  throw new Error('Could not locate schema.sql')
}

export async function runMigrations(): Promise<string[]> {
  const sqlScript = await loadSchemaSql()
  const pool = await getDatabasePool()

  await pool.request().query(sqlScript)

  const tablesResult = await pool.request().query<{ name: string }>(`
    SELECT name
    FROM sys.tables
    WHERE is_ms_shipped = 0
    ORDER BY name ASC;
  `)

  return tablesResult.recordset.map((row) => row.name)
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  runMigrations()
    .then(async (tables) => {
      console.log('Database migrations applied successfully!')
      console.log('Active tables:', tables.join(', '))
      await closeDatabasePool()
      process.exit(0)
    })
    .catch(async (error: unknown) => {
      console.error('Migration failed:', error)
      await closeDatabasePool()
      process.exit(1)
    })
}
