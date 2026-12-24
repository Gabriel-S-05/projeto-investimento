import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import {
  getDatabasePool,
  sql,
} from '../database/connection.js'
import { requireAuth } from '../plugins/auth.js'
import {
  advanceInstallmentAsOf,
  getTodayIsoInBrazil,
} from '../services/installments-rebuild.service.js'

const createManualTransactionSchema = z.object({
  bankCode: z.string().trim().optional(),
  direction: z.enum(['INCOME', 'EXPENSE']),
  description: z.string().trim().min(2).max(255),
  category: z.string().trim().min(2).max(80).default('other'),
  amountInCents: z.number().int().positive(),
  occurredOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato YYYY-MM-DD'),
  notes: z.string().trim().max(500).nullable().optional(),
})

const upsertAccountSchema = z.object({
  accountType: z.string().trim().min(2).max(30),
  nickname: z.string().trim().min(1).max(120),
  currentBalanceInCents: z.number().int(),
  referenceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
})

const incomeBodySchema = z.object({
  description: z.string().trim().min(1).max(160),
  type: z.string().trim().min(1).max(30),
  amountInCents: z.number().int().nonnegative(),
  frequency: z.string().trim().min(1).max(30),
  paymentDay: z.number().int().min(1).max(31).nullable(),
  isVariableAmount: z.boolean(),
})

const cardBodySchema = z.object({
  nickname: z.string().trim().min(1).max(120),
  type: z.string().trim().min(1).max(20),
  category: z.string().trim().min(1).max(30),
  kind: z.string().trim().min(1).max(20),
  totalLimitInCents: z.number().int().nonnegative().nullable(),
  usedLimitInCents: z.number().int().nonnegative().nullable(),
  currentInvoiceInCents: z
    .number()
    .int()
    .nonnegative()
    .nullable(),
  closingDay: z.number().int().min(1).max(31).nullable(),
  dueDay: z.number().int().min(1).max(31).nullable(),
})

const installmentBodySchema = z.object({
  cardId: z.string().uuid(),
  description: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(40),
  totalAmountInCents: z.number().int().positive(),
  totalInstallments: z.number().int().min(2).max(120),
  currentInstallment: z.number().int().min(1).max(120),
  purchaseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  nextDueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .nullable(),
})

const investmentBodySchema = z.object({
  name: z.string().trim().min(1).max(180),
  category: z.string().trim().min(1).max(40),
  liquidity: z.string().trim().min(1).max(30),
  investedAmountInCents: z.number().int().nonnegative(),
  currentAmountInCents: z.number().int().nonnegative(),
  applicationDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  referenceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD'),
  maturityDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .nullable(),
  notes: z.string().trim().max(500).nullable(),
})

const fixedExpenseBodySchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(50).default('other'),
  amountInCents: z.number().int().positive(),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  notes: z.string().trim().max(400).nullable().optional(),
})

async function findUserBankConnectionId(
  userId: string,
  bankCode: string,
): Promise<string | null> {
  const pool = await getDatabasePool()
  const res = await pool
    .request()
    .input('userId', sql.UniqueIdentifier, userId)
    .input(
      'bankCode',
      sql.NVarChar(60),
      bankCode.trim().toLowerCase(),
    )
    .query<{ id: string }>(`
      SELECT id
      FROM dbo.bank_connections
      WHERE user_id = @userId
        AND LOWER(bank_code) = @bankCode;
    `)

  return res.recordset[0]?.id ?? null
}

function toNumber(val: number | string | null): number {
  if (val == null) return 0
  return typeof val === 'number' ? val : Number(val)
}

function toNullableNumber(
  val: number | string | null,
): number | null {
  if (val == null) return null
  return typeof val === 'number' ? val : Number(val)
}

function formatDateOnly(val: Date | string | null): string | null {
  if (!val) return null
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10)
  }
  return String(val).slice(0, 10)
}

export async function financeRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get(
    '/finance/overview',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const pool = await getDatabasePool()

      const [
        connectionsRes,
        accountsRes,
        cardsRes,
        incomesRes,
        installmentsRes,
        investmentsRes,
        reservedRes,
        transactionsRes,
        fixedExpensesRes,
      ] = await Promise.all([
        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            bank_code: string
            bank_name: string
            provider: string
            status: string
            last_synced_at: Date | null
          }>(`
            SELECT
              id,
              bank_code,
              bank_name,
              provider,
              status,
              last_synced_at
            FROM dbo.bank_connections
            WHERE user_id = @userId
            ORDER BY created_at ASC;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            bank_code: string
            account_type: string
            nickname: string
            current_balance_in_cents: string | number
            reference_date: Date
            origin: string
            updated_at: Date
          }>(`
            SELECT
              a.id,
              c.bank_code,
              a.account_type,
              a.nickname,
              a.current_balance_in_cents,
              a.reference_date,
              a.origin,
              a.updated_at
            FROM dbo.bank_accounts a
            INNER JOIN dbo.bank_connections c
              ON c.id = a.bank_connection_id
            WHERE a.user_id = @userId;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            bank_code: string
            nickname: string
            card_type: string
            category: string
            kind: string
            total_limit_in_cents: string | number | null
            used_limit_in_cents: string | number | null
            current_invoice_in_cents: string | number | null
            closing_day: number | null
            due_day: number | null
            origin: string
            created_at: Date
            updated_at: Date
          }>(`
            SELECT
              cc.id,
              c.bank_code,
              cc.nickname,
              cc.card_type,
              cc.category,
              cc.kind,
              cc.total_limit_in_cents,
              cc.used_limit_in_cents,
              cc.current_invoice_in_cents,
              cc.closing_day,
              cc.due_day,
              cc.origin,
              cc.created_at,
              cc.updated_at
            FROM dbo.credit_cards cc
            INNER JOIN dbo.bank_connections c
              ON c.id = cc.bank_connection_id
            WHERE cc.user_id = @userId;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            bank_code: string
            description: string
            income_type: string
            amount_in_cents: string | number
            frequency: string
            payment_day: number | null
            is_variable_amount: boolean
            origin: string
            created_at: Date
            updated_at: Date
          }>(`
            SELECT
              inc.id,
              c.bank_code,
              inc.description,
              inc.income_type,
              inc.amount_in_cents,
              inc.frequency,
              inc.payment_day,
              inc.is_variable_amount,
              inc.origin,
              inc.created_at,
              inc.updated_at
            FROM dbo.income_sources inc
            INNER JOIN dbo.bank_connections c
              ON c.id = inc.bank_connection_id
            WHERE inc.user_id = @userId;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            bank_code: string
            credit_card_id: string
            description: string
            category: string
            status: string
            total_amount_in_cents: string | number
            installment_amount_in_cents: string | number
            total_installments: number
            current_installment: number
            purchase_date: Date
            next_due_date: Date | null
            origin: string
            created_at: Date
            updated_at: Date
          }>(`
            SELECT
              ip.id,
              c.bank_code,
              ip.credit_card_id,
              ip.description,
              ip.category,
              ip.status,
              ip.total_amount_in_cents,
              ip.installment_amount_in_cents,
              ip.total_installments,
              ip.current_installment,
              ip.purchase_date,
              ip.next_due_date,
              ip.origin,
              ip.created_at,
              ip.updated_at
            FROM dbo.installment_purchases ip
            INNER JOIN dbo.bank_connections c
              ON c.id = ip.bank_connection_id
            WHERE ip.user_id = @userId
            ORDER BY ip.purchase_date DESC;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            bank_code: string
            name: string
            raw_type: string | null
            subtype: string | null
            issuer: string | null
            rate_description: string | null
            code: string | null
            category: string
            liquidity: string
            status: string
            invested_amount_in_cents: string | number
            current_amount_in_cents: string | number
            application_date: Date
            reference_date: Date
            maturity_date: Date | null
            notes: string | null
            origin: string
            created_at: Date
            updated_at: Date
          }>(`
            SELECT
              inv.id,
              c.bank_code,
              inv.name,
              inv.raw_type,
              inv.subtype,
              inv.issuer,
              inv.rate_description,
              inv.code,
              inv.category,
              inv.liquidity,
              inv.status,
              inv.invested_amount_in_cents,
              inv.current_amount_in_cents,
              inv.application_date,
              inv.reference_date,
              inv.maturity_date,
              inv.notes,
              inv.origin,
              inv.created_at,
              inv.updated_at
            FROM dbo.investments inv
            INNER JOIN dbo.bank_connections c
              ON c.id = inv.bank_connection_id
            WHERE inv.user_id = @userId
            ORDER BY inv.current_amount_in_cents DESC, inv.name ASC;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            bank_code: string
            name: string
            currency_code: string
            amount_in_cents: string | number
            rate_description: string | null
            updated_at: Date
          }>(`
            SELECT
              rb.id,
              c.bank_code,
              rb.name,
              rb.currency_code,
              rb.amount_in_cents,
              rb.rate_description,
              rb.updated_at
            FROM dbo.reserved_balances rb
            INNER JOIN dbo.bank_connections c
              ON c.id = rb.bank_connection_id
            WHERE rb.user_id = @userId
            ORDER BY rb.amount_in_cents DESC, rb.name ASC;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            bank_code: string | null
            credit_card_id: string | null
            direction: 'INCOME' | 'EXPENSE'
            description: string
            category: string
            amount_in_cents: string | number
            occurred_on: Date
            installment_number: number | null
            total_installments: number | null
            origin: string
            notes: string | null
          }>(`
            SELECT TOP (450)
              t.id,
              c.bank_code,
              t.credit_card_id,
              t.direction,
              t.description,
              t.category,
              t.amount_in_cents,
              t.occurred_on,
              t.installment_number,
              t.total_installments,
              t.origin,
              t.notes
            FROM dbo.transactions t
            LEFT JOIN dbo.bank_connections c
              ON c.id = t.bank_connection_id
            WHERE t.user_id = @userId
            ORDER BY t.occurred_on DESC, t.created_at DESC;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            id: string
            title: string
            category: string
            amount_in_cents: string | number
            due_day: number | null
            status: 'active' | 'completed'
            notes: string | null
            created_at: Date
            updated_at: Date
          }>(`
            SELECT
              id,
              title,
              category,
              amount_in_cents,
              due_day,
              status,
              notes,
              created_at,
              updated_at
            FROM dbo.fixed_expenses
            WHERE user_id = @userId
            ORDER BY
              CASE WHEN status = 'active' THEN 0 ELSE 1 END ASC,
              amount_in_cents DESC;
          `),
      ])

      const accounts = accountsRes.recordset.map((a) => ({
        id: a.id,
        bankId: a.bank_code,
        accountType: a.account_type,
        nickname: a.nickname,
        currentBalanceInCents: toNumber(
          a.current_balance_in_cents,
        ),
        referenceDate: formatDateOnly(a.reference_date),
        origin: a.origin,
        updatedAt: a.updated_at,
      }))

      const cards = cardsRes.recordset.map((cc) => ({
        id: cc.id,
        bankId: cc.bank_code,
        nickname: cc.nickname,
        type: cc.card_type,
        category: cc.category,
        kind: cc.kind,
        totalLimitInCents: toNullableNumber(
          cc.total_limit_in_cents,
        ),
        usedLimitInCents: toNullableNumber(
          cc.used_limit_in_cents,
        ),
        currentInvoiceInCents: toNullableNumber(
          cc.current_invoice_in_cents,
        ),
        closingDay: cc.closing_day,
        dueDay: cc.due_day,
        origin: cc.origin,
        createdAt: cc.created_at,
        updatedAt: cc.updated_at,
      }))

      const incomes = incomesRes.recordset.map((inc) => ({
        id: inc.id,
        bankId: inc.bank_code,
        description: inc.description,
        type: inc.income_type,
        amountInCents: toNumber(inc.amount_in_cents),
        frequency: inc.frequency,
        paymentDay: inc.payment_day,
        isVariableAmount: inc.is_variable_amount,
        origin: inc.origin,
        createdAt: inc.created_at,
        updatedAt: inc.updated_at,
      }))

      const todayIso = getTodayIsoInBrazil()
      const installments = installmentsRes.recordset.map(
        (ip) => {
          const nextDue = formatDateOnly(ip.next_due_date)
          const advanced = advanceInstallmentAsOf(
            {
              status: ip.status,
              currentInstallment: ip.current_installment,
              totalInstallments: ip.total_installments,
              nextDueDate: nextDue,
              origin: ip.origin,
            },
            todayIso,
          )

          return {
            id: ip.id,
            bankId: ip.bank_code,
            cardId: ip.credit_card_id,
            description: ip.description,
            category: ip.category,
            status: advanced.status,
            totalAmountInCents: toNumber(
              ip.total_amount_in_cents,
            ),
            installmentAmountInCents: toNumber(
              ip.installment_amount_in_cents,
            ),
            totalInstallments: ip.total_installments,
            currentInstallment: advanced.currentInstallment,
            remainingInstallments: advanced.remainingInstallments,
            purchaseDate: formatDateOnly(ip.purchase_date),
            nextDueDate: advanced.nextDueDate,
            lastDueDate: advanced.lastDueDate,
            origin: ip.origin,
            createdAt: ip.created_at,
            updatedAt: ip.updated_at,
          }
        },
      )

      const investments = investmentsRes.recordset.map(
        (inv) => ({
          id: inv.id,
          bankId: inv.bank_code,
          name: inv.name,
          rawType: inv.raw_type,
          subtype: inv.subtype,
          issuer: inv.issuer,
          rateDescription: inv.rate_description,
          code: inv.code,
          category: inv.category,
          liquidity: inv.liquidity,
          status: inv.status,
          investedAmountInCents: toNumber(
            inv.invested_amount_in_cents,
          ),
          currentAmountInCents: toNumber(
            inv.current_amount_in_cents,
          ),
          applicationDate: formatDateOnly(
            inv.application_date,
          ),
          referenceDate: formatDateOnly(inv.reference_date),
          maturityDate: formatDateOnly(inv.maturity_date),
          notes: inv.notes,
          origin: inv.origin,
          createdAt: inv.created_at,
          updatedAt: inv.updated_at,
        }),
      )

      const reservedBalances = reservedRes.recordset.map(
        (rb) => ({
          id: rb.id,
          bankId: rb.bank_code,
          name: rb.name,
          currencyCode: rb.currency_code,
          amountInCents: toNumber(rb.amount_in_cents),
          rateDescription: rb.rate_description,
          updatedAt: rb.updated_at,
        }),
      )

      const recentTransactions =
        transactionsRes.recordset.map((t) => ({
          id: t.id,
          bankId: t.bank_code,
          sourceType: t.credit_card_id
            ? ('CARD' as const)
            : ('ACCOUNT' as const),
          direction: t.direction,
          description: t.description,
          category: t.category,
          amountInCents: toNumber(t.amount_in_cents),
          occurredOn: formatDateOnly(t.occurred_on),
          installmentNumber: t.installment_number,
          totalInstallments: t.total_installments,
          origin: t.origin,
          notes: t.notes,
        }))

      const totalBalanceInCents = accounts.reduce(
        (sum, a) => sum + a.currentBalanceInCents,
        0,
      )
      const totalReservedInCents = reservedBalances.reduce(
        (sum, rb) => sum + rb.amountInCents,
        0,
      )
      const totalInvestedInCents = investments
        .filter((i) => i.status === 'active')
        .reduce(
          (sum, i) => sum + i.investedAmountInCents,
          0,
        )
      const totalInvestmentsCurrentInCents = investments
        .filter((i) => i.status === 'active')
        .reduce((sum, i) => sum + i.currentAmountInCents, 0)

      const totalCreditLimitInCents = cards.reduce(
        (sum, c) => sum + (c.totalLimitInCents ?? 0),
        0,
      )
      const totalCreditUsedInCents = cards.reduce(
        (sum, c) => sum + (c.usedLimitInCents ?? 0),
        0,
      )
      const totalCurrentInvoicesInCents = cards.reduce(
        (sum, c) => sum + (c.currentInvoiceInCents ?? 0),
        0,
      )

      const totalIncomeTransactionsInCents =
        recentTransactions
          .filter((t) => t.direction === 'INCOME')
          .reduce((sum, t) => sum + t.amountInCents, 0)

      const totalExpenseTransactionsInCents =
        recentTransactions
          .filter((t) => t.direction === 'EXPENSE')
          .reduce((sum, t) => sum + t.amountInCents, 0)

      const activeInstallmentsMonthlyInCents = installments
        .filter((i) => i.status === 'active')
        .reduce(
          (sum, i) => sum + i.installmentAmountInCents,
          0,
        )

      const fixedExpenses = fixedExpensesRes.recordset.map(
        (fe) => ({
          id: fe.id,
          title: fe.title,
          category: fe.category,
          amountInCents: toNumber(fe.amount_in_cents),
          dueDay: fe.due_day,
          status: fe.status,
          notes: fe.notes,
          createdAt: fe.created_at,
          updatedAt: fe.updated_at,
        }),
      )

      const activeFixedExpensesMonthlyInCents =
        fixedExpenses
          .filter((fe) => fe.status === 'active')
          .reduce((sum, fe) => sum + fe.amountInCents, 0)

      return reply.status(200).send({
        banks: connectionsRes.recordset.map((c) => ({
          id: c.id,
          bankCode: c.bank_code,
          bankName: c.bank_name,
          provider: c.provider,
          status: c.status,
          lastSyncedAt: c.last_synced_at,
        })),
        summary: {
          connectedBanksCount:
            connectionsRes.recordset.length,
          totalBalanceInCents,
          totalReservedInCents,
          totalInvestedInCents,
          totalInvestmentsCurrentInCents,
          investmentsProfitLossInCents:
            totalInvestmentsCurrentInCents -
            totalInvestedInCents,
          netWorthInCents:
            totalBalanceInCents +
            totalReservedInCents +
            totalInvestmentsCurrentInCents,
          totalCreditLimitInCents,
          totalCreditUsedInCents,
          totalCurrentInvoicesInCents,
          totalIncomeTransactionsInCents,
          totalExpenseTransactionsInCents,
          activeInstallmentsMonthlyInCents,
          activeFixedExpensesMonthlyInCents,
        },
        accounts,
        reservedBalances,
        cards,
        incomes,
        installments,
        investments,
        fixedExpenses,
        recentTransactions,
      })
    },
  )

  // Endpoint para registrar despesas ou receitas avulsas/planejadas (complemento para o futuro Agente de IA)
  app.post(
    '/finance/transactions',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const parsed = createManualTransactionSchema.safeParse(
        request.body,
      )

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message:
            parsed.error.issues[0]?.message ??
            'Dados da movimentação inválidos.',
        })
      }

      const {
        bankCode,
        direction,
        description,
        category,
        amountInCents,
        occurredOn,
        notes,
      } = parsed.data

      const pool = await getDatabasePool()
      let bankConnectionId: string | null = null

      if (bankCode) {
        const connRes = await pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .input(
            'bankCode',
            sql.NVarChar(60),
            bankCode.toLowerCase(),
          )
          .query<{ id: string }>(`
            SELECT id
            FROM dbo.bank_connections
            WHERE user_id = @userId
              AND LOWER(bank_code) = @bankCode;
          `)

        bankConnectionId =
          connRes.recordset[0]?.id ?? null
      }

      const inserted = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input(
          'connectionId',
          sql.UniqueIdentifier,
          bankConnectionId,
        )
        .input('direction', sql.NVarChar(10), direction)
        .input(
          'description',
          sql.NVarChar(255),
          description,
        )
        .input('category', sql.NVarChar(80), category)
        .input('amount', sql.BigInt, amountInCents)
        .input('occurredOn', sql.Date, occurredOn)
        .input('notes', sql.NVarChar(500), notes ?? null)
        .query<{ id: string; created_at: Date }>(`
          INSERT INTO dbo.transactions (
            user_id,
            bank_connection_id,
            direction,
            description,
            category,
            amount_in_cents,
            occurred_on,
            origin,
            notes
          )
          OUTPUT INSERTED.id, INSERTED.created_at
          VALUES (
            @userId,
            @connectionId,
            @direction,
            @description,
            @category,
            @amount,
            @occurredOn,
            'MANUAL',
            @notes
          );
        `)

      return reply.status(201).send({
        id: inserted.recordset[0]?.id,
        bankId: bankCode ?? null,
        direction,
        description,
        category,
        amountInCents,
        occurredOn,
        origin: 'MANUAL',
        notes: notes ?? null,
      })
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/finance/transactions/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const txId = request.params.id

      const pool = await getDatabasePool()
      const deleted = await pool
        .request()
        .input('id', sql.UniqueIdentifier, txId)
        .input('userId', sql.UniqueIdentifier, userId)
        .query(`
          DELETE FROM dbo.transactions
          WHERE id = @id
            AND user_id = @userId
            AND origin = 'MANUAL';
        `)

      if ((deleted.rowsAffected[0] ?? 0) === 0) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message:
            'Movimentação manual não encontrada (itens do Open Finance são gerenciados pela sincronização).',
        })
      }

      return reply.status(200).send({ deleted: true })
    },
  )

  // Persistência complementar por banco (saldo, recebimentos, cartões, parcelas e investimentos)
  app.put<{ Params: { bankCode: string } }>(
    '/finance/banks/:bankCode/account',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const bankCode = request.params.bankCode.toLowerCase()
      const parsed = upsertAccountSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados de saldo inválidos.',
        })
      }

      const connectionId = await findUserBankConnectionId(
        userId,
        bankCode,
      )
      if (!connectionId) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Banco não conectado.',
        })
      }

      const pool = await getDatabasePool()
      const existing = await pool
        .request()
        .input('connectionId', sql.UniqueIdentifier, connectionId)
        .query<{ id: string }>(`
          SELECT TOP (1) id
          FROM dbo.bank_accounts
          WHERE bank_connection_id = @connectionId
          ORDER BY updated_at DESC;
        `)

      const {
        accountType,
        nickname,
        currentBalanceInCents,
        referenceDate,
      } = parsed.data

      if (existing.recordset[0]) {
        await pool
          .request()
          .input('id', sql.UniqueIdentifier, existing.recordset[0].id)
          .input('accountType', sql.NVarChar(30), accountType)
          .input('nickname', sql.NVarChar(120), nickname)
          .input('balance', sql.BigInt, currentBalanceInCents)
          .input('refDate', sql.Date, referenceDate)
          .query(`
            UPDATE dbo.bank_accounts
            SET
              account_type = @accountType,
              nickname = @nickname,
              current_balance_in_cents = @balance,
              reference_date = @refDate,
              updated_at = SYSUTCDATETIME()
            WHERE id = @id;
          `)
      } else {
        await pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .input('connectionId', sql.UniqueIdentifier, connectionId)
          .input('accountType', sql.NVarChar(30), accountType)
          .input('nickname', sql.NVarChar(120), nickname)
          .input('balance', sql.BigInt, currentBalanceInCents)
          .input('refDate', sql.Date, referenceDate)
          .query(`
            INSERT INTO dbo.bank_accounts (
              user_id,
              bank_connection_id,
              account_type,
              nickname,
              current_balance_in_cents,
              reference_date,
              origin
            )
            VALUES (
              @userId,
              @connectionId,
              @accountType,
              @nickname,
              @balance,
              @refDate,
              'MANUAL'
            );
          `)
      }

      return reply.status(200).send({
        bankId: bankCode,
        accountType,
        nickname,
        currentBalanceInCents,
        referenceDate,
        updatedAt: new Date().toISOString(),
      })
    },
  )

  app.post<{ Params: { bankCode: string } }>(
    '/finance/banks/:bankCode/incomes',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const bankCode = request.params.bankCode.toLowerCase()
      const parsed = incomeBodySchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados de recebimento inválidos.',
        })
      }

      const connectionId = await findUserBankConnectionId(
        userId,
        bankCode,
      )
      if (!connectionId) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Banco não conectado.',
        })
      }

      const pool = await getDatabasePool()
      const d = parsed.data
      const res = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input('connectionId', sql.UniqueIdentifier, connectionId)
        .input('description', sql.NVarChar(160), d.description)
        .input('incomeType', sql.NVarChar(30), d.type)
        .input('amount', sql.BigInt, d.amountInCents)
        .input('frequency', sql.NVarChar(30), d.frequency)
        .input('paymentDay', sql.TinyInt, d.paymentDay)
        .input('isVar', sql.Bit, d.isVariableAmount)
        .query<{ id: string; created_at: Date; updated_at: Date }>(`
          INSERT INTO dbo.income_sources (
            user_id,
            bank_connection_id,
            description,
            income_type,
            amount_in_cents,
            frequency,
            payment_day,
            is_variable_amount,
            origin
          )
          OUTPUT INSERTED.id, INSERTED.created_at, INSERTED.updated_at
          VALUES (
            @userId,
            @connectionId,
            @description,
            @incomeType,
            @amount,
            @frequency,
            @paymentDay,
            @isVar,
            'MANUAL'
          );
        `)

      const row = res.recordset[0]!
      return reply.status(201).send({
        id: row.id,
        bankId: bankCode,
        ...d,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })
    },
  )

  app.put<{ Params: { bankCode: string; id: string } }>(
    '/finance/banks/:bankCode/incomes/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const { bankCode, id } = request.params
      const parsed = incomeBodySchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados inválidos.',
        })
      }

      const d = parsed.data
      const pool = await getDatabasePool()
      await pool
        .request()
        .input('id', sql.UniqueIdentifier, id)
        .input('userId', sql.UniqueIdentifier, userId)
        .input('description', sql.NVarChar(160), d.description)
        .input('incomeType', sql.NVarChar(30), d.type)
        .input('amount', sql.BigInt, d.amountInCents)
        .input('frequency', sql.NVarChar(30), d.frequency)
        .input('paymentDay', sql.TinyInt, d.paymentDay)
        .input('isVar', sql.Bit, d.isVariableAmount)
        .query(`
          UPDATE dbo.income_sources
          SET
            description = @description,
            income_type = @incomeType,
            amount_in_cents = @amount,
            frequency = @frequency,
            payment_day = @paymentDay,
            is_variable_amount = @isVar,
            updated_at = SYSUTCDATETIME()
          WHERE id = @id AND user_id = @userId;
        `)

      return reply.status(200).send({
        id,
        bankId: bankCode.toLowerCase(),
        ...d,
        updatedAt: new Date().toISOString(),
      })
    },
  )

  app.delete<{ Params: { bankCode: string; id: string } }>(
    '/finance/banks/:bankCode/incomes/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const pool = await getDatabasePool()
      await pool
        .request()
        .input('id', sql.UniqueIdentifier, request.params.id)
        .input('userId', sql.UniqueIdentifier, userId)
        .query(`
          DELETE FROM dbo.income_sources
          WHERE id = @id AND user_id = @userId;
        `)
      return reply.status(200).send({ deleted: true })
    },
  )

  app.post<{ Params: { bankCode: string } }>(
    '/finance/banks/:bankCode/cards',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const bankCode = request.params.bankCode.toLowerCase()
      const parsed = cardBodySchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados do cartão inválidos.',
        })
      }

      const connectionId = await findUserBankConnectionId(
        userId,
        bankCode,
      )
      if (!connectionId) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Banco não conectado.',
        })
      }

      const d = parsed.data
      const pool = await getDatabasePool()
      const res = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input('connectionId', sql.UniqueIdentifier, connectionId)
        .input('nickname', sql.NVarChar(120), d.nickname)
        .input('cardType', sql.NVarChar(20), d.type)
        .input('category', sql.NVarChar(30), d.category)
        .input('kind', sql.NVarChar(20), d.kind)
        .input('totalLimit', sql.BigInt, d.totalLimitInCents)
        .input('usedLimit', sql.BigInt, d.usedLimitInCents)
        .input('currentInvoice', sql.BigInt, d.currentInvoiceInCents)
        .input('closingDay', sql.TinyInt, d.closingDay)
        .input('dueDay', sql.TinyInt, d.dueDay)
        .query<{ id: string; created_at: Date; updated_at: Date }>(`
          INSERT INTO dbo.credit_cards (
            user_id,
            bank_connection_id,
            nickname,
            card_type,
            category,
            kind,
            total_limit_in_cents,
            used_limit_in_cents,
            current_invoice_in_cents,
            closing_day,
            due_day,
            origin
          )
          OUTPUT INSERTED.id, INSERTED.created_at, INSERTED.updated_at
          VALUES (
            @userId,
            @connectionId,
            @nickname,
            @cardType,
            @category,
            @kind,
            @totalLimit,
            @usedLimit,
            @currentInvoice,
            @closingDay,
            @dueDay,
            'MANUAL'
          );
        `)

      const row = res.recordset[0]!
      return reply.status(201).send({
        id: row.id,
        bankId: bankCode,
        ...d,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })
    },
  )

  app.put<{ Params: { bankCode: string; id: string } }>(
    '/finance/banks/:bankCode/cards/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const { bankCode, id } = request.params
      const parsed = cardBodySchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados do cartão inválidos.',
        })
      }

      const d = parsed.data
      const pool = await getDatabasePool()
      await pool
        .request()
        .input('id', sql.UniqueIdentifier, id)
        .input('userId', sql.UniqueIdentifier, userId)
        .input('nickname', sql.NVarChar(120), d.nickname)
        .input('cardType', sql.NVarChar(20), d.type)
        .input('category', sql.NVarChar(30), d.category)
        .input('kind', sql.NVarChar(20), d.kind)
        .input('totalLimit', sql.BigInt, d.totalLimitInCents)
        .input('usedLimit', sql.BigInt, d.usedLimitInCents)
        .input('currentInvoice', sql.BigInt, d.currentInvoiceInCents)
        .input('closingDay', sql.TinyInt, d.closingDay)
        .input('dueDay', sql.TinyInt, d.dueDay)
        .query(`
          UPDATE dbo.credit_cards
          SET
            nickname = @nickname,
            card_type = @cardType,
            category = @category,
            kind = @kind,
            total_limit_in_cents = @totalLimit,
            used_limit_in_cents = @usedLimit,
            current_invoice_in_cents = @currentInvoice,
            closing_day = @closingDay,
            due_day = @dueDay,
            updated_at = SYSUTCDATETIME()
          WHERE id = @id AND user_id = @userId;
        `)

      return reply.status(200).send({
        id,
        bankId: bankCode.toLowerCase(),
        ...d,
        updatedAt: new Date().toISOString(),
      })
    },
  )

  app.delete<{ Params: { bankCode: string; id: string } }>(
    '/finance/banks/:bankCode/cards/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const pool = await getDatabasePool()
      await pool
        .request()
        .input('id', sql.UniqueIdentifier, request.params.id)
        .input('userId', sql.UniqueIdentifier, userId)
        .query(`
          DELETE FROM dbo.installment_purchases
          WHERE credit_card_id = @id AND user_id = @userId;

          DELETE FROM dbo.credit_cards
          WHERE id = @id AND user_id = @userId;
        `)
      return reply.status(200).send({ deleted: true })
    },
  )

  app.post<{ Params: { bankCode: string } }>(
    '/finance/banks/:bankCode/installments',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const bankCode = request.params.bankCode.toLowerCase()
      const parsed = installmentBodySchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados do parcelamento inválidos.',
        })
      }

      const connectionId = await findUserBankConnectionId(
        userId,
        bankCode,
      )
      if (!connectionId) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Banco não conectado.',
        })
      }

      const d = parsed.data
      const installmentAmountInCents = Math.round(
        d.totalAmountInCents / d.totalInstallments,
      )
      const status =
        d.currentInstallment >= d.totalInstallments
          ? 'completed'
          : 'active'

      const pool = await getDatabasePool()
      const res = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input('connectionId', sql.UniqueIdentifier, connectionId)
        .input('cardId', sql.UniqueIdentifier, d.cardId)
        .input('description', sql.NVarChar(200), d.description)
        .input('category', sql.NVarChar(40), d.category)
        .input('status', sql.NVarChar(20), status)
        .input('totalAmount', sql.BigInt, d.totalAmountInCents)
        .input(
          'installmentAmount',
          sql.BigInt,
          installmentAmountInCents,
        )
        .input('totalInst', sql.Int, d.totalInstallments)
        .input('currentInst', sql.Int, d.currentInstallment)
        .input('purchaseDate', sql.Date, d.purchaseDate)
        .input('nextDueDate', sql.Date, d.nextDueDate)
        .query<{ id: string; created_at: Date; updated_at: Date }>(`
          INSERT INTO dbo.installment_purchases (
            user_id,
            bank_connection_id,
            credit_card_id,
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
          OUTPUT INSERTED.id, INSERTED.created_at, INSERTED.updated_at
          VALUES (
            @userId,
            @connectionId,
            @cardId,
            @description,
            @category,
            @status,
            @totalAmount,
            @installmentAmount,
            @totalInst,
            @currentInst,
            @purchaseDate,
            @nextDueDate,
            'MANUAL'
          );
        `)

      const row = res.recordset[0]!
      return reply.status(201).send({
        id: row.id,
        bankId: bankCode,
        ...d,
        installmentAmountInCents,
        status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })
    },
  )

  app.patch<{ Params: { bankCode: string; id: string } }>(
    '/finance/banks/:bankCode/installments/:id/progress',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const { id } = request.params
      const body = z
        .object({
          currentInstallment: z.number().int().min(1),
        })
        .safeParse(request.body)

      if (!body.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Parcela inválida.',
        })
      }

      const pool = await getDatabasePool()
      await pool
        .request()
        .input('id', sql.UniqueIdentifier, id)
        .input('userId', sql.UniqueIdentifier, userId)
        .input(
          'currentInst',
          sql.Int,
          body.data.currentInstallment,
        )
        .query(`
          UPDATE dbo.installment_purchases
          SET
            current_installment = CASE
              WHEN @currentInst > total_installments THEN total_installments
              ELSE @currentInst
            END,
            status = CASE
              WHEN @currentInst >= total_installments THEN 'completed'
              ELSE 'active'
            END,
            updated_at = SYSUTCDATETIME()
          WHERE id = @id AND user_id = @userId;
        `)

      return reply.status(200).send({ updated: true })
    },
  )

  app.post<{ Params: { bankCode: string } }>(
    '/finance/banks/:bankCode/investments',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const bankCode = request.params.bankCode.toLowerCase()
      const parsed = investmentBodySchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados do investimento inválidos.',
        })
      }

      const connectionId = await findUserBankConnectionId(
        userId,
        bankCode,
      )
      if (!connectionId) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Banco não conectado.',
        })
      }

      const d = parsed.data
      const pool = await getDatabasePool()
      const res = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input('connectionId', sql.UniqueIdentifier, connectionId)
        .input('name', sql.NVarChar(180), d.name)
        .input('category', sql.NVarChar(40), d.category)
        .input('liquidity', sql.NVarChar(30), d.liquidity)
        .input(
          'investedAmount',
          sql.BigInt,
          d.investedAmountInCents,
        )
        .input(
          'currentAmount',
          sql.BigInt,
          d.currentAmountInCents,
        )
        .input('appDate', sql.Date, d.applicationDate)
        .input('refDate', sql.Date, d.referenceDate)
        .input('matDate', sql.Date, d.maturityDate)
        .input('notes', sql.NVarChar(500), d.notes)
        .query<{ id: string; created_at: Date; updated_at: Date }>(`
          INSERT INTO dbo.investments (
            user_id,
            bank_connection_id,
            name,
            category,
            liquidity,
            status,
            invested_amount_in_cents,
            current_amount_in_cents,
            application_date,
            reference_date,
            maturity_date,
            notes,
            origin
          )
          OUTPUT INSERTED.id, INSERTED.created_at, INSERTED.updated_at
          VALUES (
            @userId,
            @connectionId,
            @name,
            @category,
            @liquidity,
            'active',
            @investedAmount,
            @currentAmount,
            @appDate,
            @refDate,
            @matDate,
            @notes,
            'MANUAL'
          );
        `)

      const row = res.recordset[0]!
      return reply.status(201).send({
        id: row.id,
        bankId: bankCode,
        status: 'active',
        ...d,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })
    },
  )

  // Endpoint estruturado pronto para alimentar o futuro Agente de IA Financeiro
  app.get(
    '/finance/ai-context',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const pool = await getDatabasePool()

      const [
        expensesByCategoryRes,
        incomeSummaryRes,
        installmentsRes,
        cardsSummaryRes,
        investmentsSummaryRes,
      ] = await Promise.all([
        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            category: string
            total_in_cents: string | number
            tx_count: number
          }>(`
            SELECT
              category,
              SUM(amount_in_cents) AS total_in_cents,
              COUNT(*) AS tx_count
            FROM dbo.transactions
            WHERE user_id = @userId
              AND direction = 'EXPENSE'
            GROUP BY category
            ORDER BY SUM(amount_in_cents) DESC;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            total_income_in_cents: string | number | null
            income_tx_count: number
          }>(`
            SELECT
              SUM(amount_in_cents) AS total_income_in_cents,
              COUNT(*) AS income_tx_count
            FROM dbo.transactions
            WHERE user_id = @userId
              AND direction = 'INCOME';
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            description: string
            installment_amount_in_cents: string | number
            current_installment: number
            total_installments: number
            next_due_date: Date | null
            status: string
            origin: string
            bank_name: string
          }>(`
            SELECT
              ip.description,
              ip.installment_amount_in_cents,
              ip.current_installment,
              ip.total_installments,
              ip.next_due_date,
              ip.status,
              ip.origin,
              c.bank_name
            FROM dbo.installment_purchases ip
            INNER JOIN dbo.bank_connections c
              ON c.id = ip.bank_connection_id
            WHERE ip.user_id = @userId
              AND ip.status = 'active'
            ORDER BY ip.installment_amount_in_cents DESC;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            nickname: string
            bank_name: string
            total_limit_in_cents: string | number | null
            used_limit_in_cents: string | number | null
            current_invoice_in_cents: string | number | null
            due_day: number | null
          }>(`
            SELECT
              cc.nickname,
              c.bank_name,
              cc.total_limit_in_cents,
              cc.used_limit_in_cents,
              cc.current_invoice_in_cents,
              cc.due_day
            FROM dbo.credit_cards cc
            INNER JOIN dbo.bank_connections c
              ON c.id = cc.bank_connection_id
            WHERE cc.user_id = @userId;
          `),

        pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .query<{
            category: string
            invested_in_cents: string | number
            current_in_cents: string | number
          }>(`
            SELECT
              category,
              SUM(invested_amount_in_cents) AS invested_in_cents,
              SUM(current_amount_in_cents) AS current_in_cents
            FROM dbo.investments
            WHERE user_id = @userId
              AND status = 'active'
            GROUP BY category;
          `),
      ])

      return reply.status(200).send({
        generatedAt: new Date().toISOString(),
        user: {
          username: request.authUser!.username,
        },
        incomeSummary: {
          totalReceivedInCents: toNumber(
            incomeSummaryRes.recordset[0]
              ?.total_income_in_cents ?? 0,
          ),
          transactionsCount:
            incomeSummaryRes.recordset[0]
              ?.income_tx_count ?? 0,
        },
        expensesByCategory:
          expensesByCategoryRes.recordset.map((row) => ({
            category: row.category,
            totalInCents: toNumber(row.total_in_cents),
            count: row.tx_count,
          })),
        activeInstallments: installmentsRes.recordset
          .map((inst) => {
            const advanced = advanceInstallmentAsOf(
              {
                status: inst.status,
                currentInstallment: inst.current_installment,
                totalInstallments: inst.total_installments,
                nextDueDate: formatDateOnly(inst.next_due_date),
                origin: inst.origin,
              },
              getTodayIsoInBrazil(),
            )
            return {
              bankName: inst.bank_name,
              description: inst.description,
              monthlyAmountInCents: toNumber(
                inst.installment_amount_in_cents,
              ),
              status: advanced.status,
              progress: `${advanced.currentInstallment}/${inst.total_installments}`,
              remainingInstallments: advanced.remainingInstallments,
            }
          })
          .filter((inst) => inst.status === 'active'),
        creditCards: cardsSummaryRes.recordset.map(
          (card) => ({
            bankName: card.bank_name,
            nickname: card.nickname,
            totalLimitInCents: toNullableNumber(
              card.total_limit_in_cents,
            ),
            usedLimitInCents: toNullableNumber(
              card.used_limit_in_cents,
            ),
            currentInvoiceInCents: toNullableNumber(
              card.current_invoice_in_cents,
            ),
            dueDay: card.due_day,
          }),
        ),
        investmentsAllocation:
          investmentsSummaryRes.recordset.map((inv) => ({
            category: inv.category,
            investedInCents: toNumber(
              inv.invested_in_cents,
            ),
            currentInCents: toNumber(inv.current_in_cents),
          })),
      })
    },
  )

  // CRUD de Despesas Fixas Mensais (ex: Faculdade, Inglês, Material, Internet)
  app.post(
    '/finance/fixed-expenses',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const parsed = fixedExpenseBodySchema.safeParse(
        request.body,
      )

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message:
            parsed.error.issues[0]?.message ??
            'Dados da despesa inválidos.',
        })
      }

      const d = parsed.data
      const pool = await getDatabasePool()
      const res = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input('title', sql.NVarChar(160), d.title)
        .input('category', sql.NVarChar(50), d.category)
        .input('amount', sql.BigInt, d.amountInCents)
        .input('dueDay', sql.TinyInt, d.dueDay ?? null)
        .input('notes', sql.NVarChar(400), d.notes ?? null)
        .query<{
          id: string
          created_at: Date
          updated_at: Date
        }>(`
          INSERT INTO dbo.fixed_expenses (
            user_id,
            title,
            category,
            amount_in_cents,
            due_day,
            status,
            notes
          )
          OUTPUT INSERTED.id, INSERTED.created_at, INSERTED.updated_at
          VALUES (
            @userId,
            @title,
            @category,
            @amount,
            @dueDay,
            'active',
            @notes
          );
        `)

      const row = res.recordset[0]!
      return reply.status(201).send({
        id: row.id,
        title: d.title,
        category: d.category,
        amountInCents: d.amountInCents,
        dueDay: d.dueDay ?? null,
        status: 'active',
        notes: d.notes ?? null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })
    },
  )

  app.put<{ Params: { id: string } }>(
    '/finance/fixed-expenses/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const { id } = request.params
      const parsed = fixedExpenseBodySchema.safeParse(
        request.body,
      )

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados da despesa inválidos.',
        })
      }

      const d = parsed.data
      const pool = await getDatabasePool()
      const updated = await pool
        .request()
        .input('id', sql.UniqueIdentifier, id)
        .input('userId', sql.UniqueIdentifier, userId)
        .input('title', sql.NVarChar(160), d.title)
        .input('category', sql.NVarChar(50), d.category)
        .input('amount', sql.BigInt, d.amountInCents)
        .input('dueDay', sql.TinyInt, d.dueDay ?? null)
        .input('notes', sql.NVarChar(400), d.notes ?? null)
        .query(`
          UPDATE dbo.fixed_expenses
          SET
            title = @title,
            category = @category,
            amount_in_cents = @amount,
            due_day = @dueDay,
            notes = @notes,
            updated_at = SYSUTCDATETIME()
          WHERE id = @id AND user_id = @userId;
        `)

      if ((updated.rowsAffected[0] ?? 0) === 0) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Despesa não encontrada.',
        })
      }

      return reply.status(200).send({
        id,
        ...d,
        dueDay: d.dueDay ?? null,
        notes: d.notes ?? null,
        updatedAt: new Date().toISOString(),
      })
    },
  )

  app.patch<{ Params: { id: string } }>(
    '/finance/fixed-expenses/:id/status',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const { id } = request.params
      const parsed = z
        .object({
          status: z.enum(['active', 'completed']),
        })
        .safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Status inválido.',
        })
      }

      const pool = await getDatabasePool()
      await pool
        .request()
        .input('id', sql.UniqueIdentifier, id)
        .input('userId', sql.UniqueIdentifier, userId)
        .input(
          'status',
          sql.NVarChar(20),
          parsed.data.status,
        )
        .query(`
          UPDATE dbo.fixed_expenses
          SET
            status = @status,
            updated_at = SYSUTCDATETIME()
          WHERE id = @id AND user_id = @userId;
        `)

      return reply.status(200).send({
        id,
        status: parsed.data.status,
      })
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/finance/fixed-expenses/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const pool = await getDatabasePool()
      await pool
        .request()
        .input('id', sql.UniqueIdentifier, request.params.id)
        .input('userId', sql.UniqueIdentifier, userId)
        .query(`
          DELETE FROM dbo.fixed_expenses
          WHERE id = @id AND user_id = @userId;
        `)

      return reply.status(200).send({ deleted: true })
    },
  )
}
