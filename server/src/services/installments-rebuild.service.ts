import {
  getDatabasePool,
  sql,
} from '../database/connection.js'
import type { InstallmentCategory } from '../types/domain.js'

export function mapInstallmentCategory(
  rawCategory: string,
): InstallmentCategory {
  const normalized = rawCategory.toLowerCase()

  if (
    normalized.includes('electr') ||
    normalized.includes('eletron')
  ) {
    return 'electronics'
  }
  if (normalized.includes('home') || normalized.includes('casa')) {
    return 'home'
  }
  if (normalized.includes('educ')) return 'education'
  if (normalized.includes('health') || normalized.includes('saude')) {
    return 'health'
  }
  if (
    normalized.includes('transp') ||
    normalized.includes('uber') ||
    normalized.includes('auto')
  ) {
    return 'transport'
  }
  if (normalized.includes('travel') || normalized.includes('viag')) {
    return 'travel'
  }
  if (normalized.includes('cloth') || normalized.includes('vest')) {
    return 'clothing'
  }
  if (normalized.includes('serv')) return 'services'
  if (normalized.includes('subscr') || normalized.includes('assin')) {
    return 'subscriptions'
  }

  return 'other'
}

export function getTodayIsoInBrazil(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(new Date())
}

export function addMonthsIso(iso: string, months: number): string {
  const [yStr, mStr, dStr] = iso.slice(0, 10).split('-')
  const year = Number(yStr)
  const monthIndex = Number(mStr) - 1
  const day = Number(dStr)

  const totalMonths = year * 12 + monthIndex + months
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12

  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0),
  ).getUTCDate()

  const clampedDay = Math.min(day, lastDayOfTargetMonth)
  const result = new Date(
    Date.UTC(targetYear, targetMonthIndex, clampedDay),
  )

  return result.toISOString().slice(0, 10)
}

export function advanceInstallmentAsOf(
  row: {
    status: string
    currentInstallment: number
    totalInstallments: number
    nextDueDate: string | null
    origin: string
  },
  todayIso: string,
): {
  status: string
  currentInstallment: number
  nextDueDate: string | null
  remainingInstallments: number
  lastDueDate: string | null
} {
  if (row.status !== 'active') {
    const remaining = Math.max(
      0,
      row.totalInstallments - row.currentInstallment,
    )
    return {
      status: row.status,
      currentInstallment: row.currentInstallment,
      nextDueDate: row.nextDueDate,
      remainingInstallments: remaining,
      lastDueDate: null,
    }
  }

  let current = row.currentInstallment
  let nextDue = row.nextDueDate
  const total = row.totalInstallments

  while (nextDue && nextDue <= todayIso && current < total) {
    current += 1
    nextDue = current >= total ? null : addMonthsIso(nextDue, 1)
  }

  let status = row.status
  if (current >= total) {
    status = 'completed'
    nextDue = null
  }

  const remaining = Math.max(0, total - current)
  const lastDueDate =
    status === 'active' && nextDue && remaining > 0
      ? addMonthsIso(nextDue, remaining - 1)
      : null

  return {
    status,
    currentInstallment: current,
    nextDueDate: nextDue,
    remainingInstallments: remaining,
    lastDueDate,
  }
}

interface RawInstallmentTxRow {
  pluggy_transaction_id: string | null
  credit_card_id: string
  description: string
  category: string
  amount_in_cents: string | number
  occurred_on: Date | string
  installment_number: number | null
  total_installments: number
}

interface NormalizedTx {
  pluggyTransactionId: string | null
  creditCardId: string
  baseDescription: string
  category: string
  amountInCents: number
  occurredOn: string
  installmentNumber: number
  totalInstallments: number
}

interface InstallmentChain {
  creditCardId: string
  baseDescription: string
  totalInstallments: number
  referenceAmountInCents: number
  byNumber: Map<number, NormalizedTx>
  orderedTxs: NormalizedTx[]
}

function toIsoDate(val: Date | string): string {
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10)
  }
  return String(val).slice(0, 10)
}

function extractBaseDescription(description: string): string {
  return description
    .replace(/\s*\d{1,2}\s*\/\s*\d{1,2}\s*$/, '')
    .trim()
    .toUpperCase()
}

export async function rebuildInstallmentPurchasesForConnection(
  userId: string,
  connectionId: string,
): Promise<number> {
  const pool = await getDatabasePool()
  const todayIso = getTodayIsoInBrazil()

  const txResult = await pool
    .request()
    .input('connectionId', sql.UniqueIdentifier, connectionId)
    .query<RawInstallmentTxRow>(`
      SELECT
        pluggy_transaction_id,
        credit_card_id,
        description,
        category,
        amount_in_cents,
        occurred_on,
        installment_number,
        total_installments
      FROM dbo.transactions
      WHERE bank_connection_id = @connectionId
        AND credit_card_id IS NOT NULL
        AND total_installments > 1
      ORDER BY occurred_on ASC, created_at ASC;
    `)

  const groups = new Map<string, InstallmentChain[]>()

  for (const row of txResult.recordset) {
    const baseDescription = extractBaseDescription(row.description)
    const totalInstallments = Number(row.total_installments)
    const installmentNumber = row.installment_number
      ? Number(row.installment_number)
      : 1
    const amountInCents = Math.abs(Number(row.amount_in_cents))
    const occurredOn = toIsoDate(row.occurred_on)

    const tx: NormalizedTx = {
      pluggyTransactionId: row.pluggy_transaction_id,
      creditCardId: row.credit_card_id,
      baseDescription,
      category: row.category,
      amountInCents,
      occurredOn,
      installmentNumber,
      totalInstallments,
    }

    const groupKey = `${row.credit_card_id}|${baseDescription}|${totalInstallments}`
    const chains = groups.get(groupKey) ?? []

    let targetChain: InstallmentChain | undefined
    for (const chain of chains) {
      if (chain.byNumber.has(installmentNumber)) {
        continue
      }
      const tolerance = Math.max(
        2,
        Math.round(chain.referenceAmountInCents * 0.01),
      )
      if (
        Math.abs(amountInCents - chain.referenceAmountInCents) <=
        tolerance
      ) {
        targetChain = chain
        break
      }
    }

    if (!targetChain) {
      targetChain = {
        creditCardId: row.credit_card_id,
        baseDescription,
        totalInstallments,
        referenceAmountInCents: amountInCents,
        byNumber: new Map(),
        orderedTxs: [],
      }
      chains.push(targetChain)
      groups.set(groupKey, chains)
    }

    targetChain.byNumber.set(installmentNumber, tx)
    targetChain.orderedTxs.push(tx)
  }

  await pool
    .request()
    .input('connectionId', sql.UniqueIdentifier, connectionId)
    .query(`
      DELETE FROM dbo.installment_purchases
      WHERE bank_connection_id = @connectionId
        AND origin = 'OPEN_FINANCE';
    `)

  let insertedChains = 0

  for (const chains of groups.values()) {
    for (const chain of chains) {
      const total = chain.totalInstallments
      const knownNumbers = Array.from(chain.byNumber.keys()).sort(
        (a, b) => a - b,
      )
      const latestTx =
        chain.byNumber.get(knownNumbers[knownNumbers.length - 1]!) ??
        chain.orderedTxs[chain.orderedTxs.length - 1]!
      const earliestTx = chain.orderedTxs[0]!
      const installmentAmount = latestTx.amountInCents

      const scheduleDates: string[] = []
      for (let n = 1; n <= total; n++) {
        const known = chain.byNumber.get(n)
        if (known) {
          scheduleDates.push(known.occurredOn)
        } else {
          const lowerOrEqual = knownNumbers.filter((k) => k <= n)
          const anchorNum =
            lowerOrEqual.length > 0
              ? lowerOrEqual[lowerOrEqual.length - 1]!
              : knownNumbers[0]!
          const anchorDate = chain.byNumber.get(anchorNum)!.occurredOn
          scheduleDates.push(addMonthsIso(anchorDate, n - anchorNum))
        }
      }

      const paidCount = scheduleDates.filter(
        (d) => d <= todayIso,
      ).length
      const status = paidCount >= total ? 'completed' : 'active'
      const currentInstallment = Math.min(total, Math.max(paidCount, 1))
      const nextDueDate =
        scheduleDates.find((d) => d > todayIso) ?? null
      const purchaseDate = scheduleDates[0]!

      const knownSum = Array.from(chain.byNumber.values()).reduce(
        (sum, t) => sum + t.amountInCents,
        0,
      )
      const unknownCount = Math.max(0, total - chain.byNumber.size)
      const totalAmount = knownSum + installmentAmount * unknownCount

      await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input('connectionId', sql.UniqueIdentifier, connectionId)
        .input('cardId', sql.UniqueIdentifier, chain.creditCardId)
        .input(
          'externalId',
          sql.NVarChar(120),
          earliestTx.pluggyTransactionId,
        )
        .input(
          'description',
          sql.NVarChar(200),
          chain.baseDescription.slice(0, 200),
        )
        .input(
          'category',
          sql.NVarChar(40),
          mapInstallmentCategory(latestTx.category),
        )
        .input('status', sql.NVarChar(20), status)
        .input('totalAmount', sql.BigInt, totalAmount)
        .input('installmentAmount', sql.BigInt, installmentAmount)
        .input('totalInstallments', sql.Int, total)
        .input('currentInstallment', sql.Int, currentInstallment)
        .input('purchaseDate', sql.Date, purchaseDate)
        .input('nextDueDate', sql.Date, nextDueDate)
        .query(`
          INSERT INTO dbo.installment_purchases (
            user_id,
            bank_connection_id,
            credit_card_id,
            pluggy_transaction_id,
            description,
            category,
            status,
            total_amount_in_cents,
            installment_amount_in_cents,
            total_installments,
            current_installment,
            purchase_date,
            next_due_date,
            origin
          )
          VALUES (
            @userId,
            @connectionId,
            @cardId,
            @externalId,
            @description,
            @category,
            @status,
            @totalAmount,
            @installmentAmount,
            @totalInstallments,
            @currentInstallment,
            @purchaseDate,
            @nextDueDate,
            'OPEN_FINANCE'
          );
        `)

      insertedChains += 1
    }
  }

  return insertedChains
}
