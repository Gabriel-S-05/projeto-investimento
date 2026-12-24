import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  closeDatabasePool,
  getDatabasePool,
} from './connection.js'
import { rebuildInstallmentPurchasesForConnection } from '../services/installments-rebuild.service.js'

export async function rebuildAllInstallments(): Promise<void> {
  const pool = await getDatabasePool()

  const connections = await pool.request().query<{
    id: string
    user_id: string
    bank_code: string
  }>(`
    SELECT id, user_id, bank_code
    FROM dbo.bank_connections
    ORDER BY created_at ASC;
  `)

  for (const conn of connections.recordset) {
    const count = await rebuildInstallmentPurchasesForConnection(
      conn.user_id,
      conn.id,
    )
    console.log(
      `[rebuild] ${conn.bank_code} (${conn.id}): ${count} compra(s) parcelada(s) consolidada(s).`,
    )
  }

  const rows = await pool.request().query<{
    bank_code: string
    description: string
    status: string
    current_installment: number
    total_installments: number
    installment_amount_in_cents: string | number
    next_due_date: Date | null
  }>(`
    SELECT
      c.bank_code,
      ip.description,
      ip.status,
      ip.current_installment,
      ip.total_installments,
      ip.installment_amount_in_cents,
      ip.next_due_date
    FROM dbo.installment_purchases ip
    INNER JOIN dbo.bank_connections c
      ON c.id = ip.bank_connection_id
    ORDER BY
      CASE WHEN ip.status = 'active' THEN 0 ELSE 1 END,
      c.bank_code ASC,
      ip.purchase_date ASC;
  `)

  console.log('\n=== Parcelamentos consolidados ===')
  for (const row of rows.recordset) {
    const nextStr = row.next_due_date
      ? row.next_due_date.toISOString().slice(0, 10)
      : 'null'
    console.log(
      `${row.bank_code} | ${row.description} | ${row.status} | ${row.current_installment}/${row.total_installments} | ${row.installment_amount_in_cents} cents | next=${nextStr}`,
    )
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  rebuildAllInstallments()
    .then(async () => {
      await closeDatabasePool()
      process.exit(0)
    })
    .catch(async (error: unknown) => {
      console.error('Rebuild failed:', error)
      await closeDatabasePool()
      process.exit(1)
    })
}
