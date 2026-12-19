import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import {
  BANKS_CATALOG,
  getBankByCode,
} from '../data/banks-catalog.js'
import {
  getDatabasePool,
  sql,
} from '../database/connection.js'
import {
  getPluggyPassportItemsMap,
  isPluggyConfigured,
} from '../env/index.js'
import { requireAuth } from '../plugins/auth.js'
import {
  assertUserCanConnectBank,
  BankLimitExceededError,
  disconnectUserBank,
  persistOpenFinanceSnapshot,
  type SyncedBankResult,
} from '../services/open-finance-sync.service.js'
import {
  createOpenFinanceConnectToken,
  deletePluggyItemIfApplicable,
  fetchRealPluggySnapshot,
  generateSimulatedSnapshot,
} from '../services/pluggy.client.js'

const connectTokenSchema = z.object({
  bankCode: z.string().trim().optional(),
  itemId: z.string().trim().optional(),
})

const createConnectionSchema = z.object({
  bankCode: z.string().trim().min(1).optional(),
  pluggyItemId: z.string().trim().min(1).optional(),
  simulate: z.boolean().optional().default(false),
})

export async function openFinanceRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get(
    '/open-finance/status',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const pool = await getDatabasePool()

      const userRes = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .query<{ max_bank_connections: number }>(`
          SELECT max_bank_connections
          FROM dbo.users
          WHERE id = @userId;
        `)

      const maxBanks =
        userRes.recordset[0]?.max_bank_connections ?? 5

      const connectionsRes = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .query<{
          id: string
          bank_code: string
          bank_name: string
          provider: string
          pluggy_item_id: string | null
          status: string
          last_synced_at: Date | null
        }>(`
          SELECT
            id,
            bank_code,
            bank_name,
            provider,
            pluggy_item_id,
            status,
            last_synced_at
          FROM dbo.bank_connections
          WHERE user_id = @userId
          ORDER BY created_at ASC;
        `)

      const connections = connectionsRes.recordset
      const pluggyReady = isPluggyConfigured()
      const passportMap = getPluggyPassportItemsMap()

      return reply.status(200).send({
        pluggyConfigured: pluggyReady,
        mode: pluggyReady
          ? 'PLUGGY_LIVE'
          : 'LOCAL_SIMULATOR',
        passportAvailableBanks: Array.from(
          passportMap.keys(),
        ),
        maxBanks,
        connectedCount: connections.length,
        remainingSlots: Math.max(
          0,
          maxBanks - connections.length,
        ),
        connections: connections.map((c) => ({
          id: c.id,
          bankCode: c.bank_code,
          bankName: c.bank_name,
          provider: c.provider,
          pluggyItemId: c.pluggy_item_id,
          status: c.status,
          lastSyncedAt: c.last_synced_at,
        })),
        catalog: BANKS_CATALOG.map((b) => ({
          code: b.code,
          name: b.name,
          shortName: b.shortName,
        })),
      })
    },
  )

  app.post(
    '/open-finance/connect-token',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const parsed = connectTokenSchema.safeParse(
        request.body ?? {},
      )

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Parâmetros inválidos.',
        })
      }

      try {
        await assertUserCanConnectBank(
          userId,
          parsed.data.bankCode,
        )

        const tokenData =
          await createOpenFinanceConnectToken({
            clientUserId: userId,
            itemId: parsed.data.itemId,
          })

        return reply.status(200).send(tokenData)
      } catch (error) {
        if (error instanceof BankLimitExceededError) {
          return reply.status(403).send({
            statusCode: 403,
            error: 'Forbidden',
            message: error.message,
            maxBanks: error.maxBanks,
          })
        }

        throw error
      }
    },
  )

  // Importa/sincroniza automaticamente todos os bancos autorizados no Pluggy Passport (respeitando o limite de 5)
  app.post(
    '/open-finance/passport/sync',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id

      if (!isPluggyConfigured()) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message:
            'Credenciais da Pluggy não configuradas no server/.env.',
        })
      }

      const passportMap = getPluggyPassportItemsMap()
      if (passportMap.size === 0) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message:
            'Nenhum itemId configurado em PLUGGY_PASSPORT_ITEMS.',
        })
      }

      const synced: SyncedBankResult[] = []

      for (const [bankCode, itemId] of passportMap.entries()) {
        try {
          await assertUserCanConnectBank(userId, bankCode)
          const snapshot = await fetchRealPluggySnapshot(
            itemId,
            bankCode,
          )
          const result = await persistOpenFinanceSnapshot(
            userId,
            snapshot,
          )
          synced.push(result)
        } catch (error) {
          if (error instanceof BankLimitExceededError) {
            break
          }
          throw error
        }
      }

      return reply.status(200).send({
        syncedCount: synced.length,
        results: synced,
      })
    },
  )

  app.post(
    '/open-finance/connections',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const parsed = createConnectionSchema.safeParse(
        request.body,
      )

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message:
            'Informe o pluggyItemId ou o bankCode para conectar.',
        })
      }

      const { bankCode, pluggyItemId, simulate } =
        parsed.data
      const normalizedCode = bankCode?.toLowerCase()
      const passportMap = getPluggyPassportItemsMap()
      const mappedPassportItemId = normalizedCode
        ? passportMap.get(normalizedCode)
        : undefined

      const effectivePluggyItemId =
        pluggyItemId ??
        (!simulate ? mappedPassportItemId : undefined)

      try {
        if (effectivePluggyItemId && isPluggyConfigured()) {
          const snapshot = await fetchRealPluggySnapshot(
            effectivePluggyItemId,
            normalizedCode,
          )
          const result = await persistOpenFinanceSnapshot(
            userId,
            snapshot,
          )

          return reply.status(201).send(result)
        }

        if (!normalizedCode) {
          return reply.status(400).send({
            statusCode: 400,
            error: 'Bad Request',
            message:
              'Informe o código do banco (bankCode) ou o itemId do Pluggy Passport.',
          })
        }

        if (!getBankByCode(normalizedCode)) {
          return reply.status(400).send({
            statusCode: 400,
            error: 'Bad Request',
            message: `Banco não suportado no catálogo: ${normalizedCode}`,
          })
        }

        const pool = await getDatabasePool()
        const existingItem = await pool
          .request()
          .input('userId', sql.UniqueIdentifier, userId)
          .input(
            'bankCode',
            sql.NVarChar(60),
            normalizedCode,
          )
          .query<{ pluggy_item_id: string | null }>(`
            SELECT pluggy_item_id
            FROM dbo.bank_connections
            WHERE user_id = @userId
              AND LOWER(bank_code) = @bankCode;
          `)

        const snapshot = generateSimulatedSnapshot(
          normalizedCode,
          existingItem.recordset[0]?.pluggy_item_id,
        )

        const result = await persistOpenFinanceSnapshot(
          userId,
          snapshot,
        )

        return reply.status(201).send(result)
      } catch (error) {
        if (error instanceof BankLimitExceededError) {
          return reply.status(403).send({
            statusCode: 403,
            error: 'Forbidden',
            message: error.message,
            maxBanks: error.maxBanks,
          })
        }

        throw error
      }
    },
  )

  app.post<{ Params: { bankCode: string } }>(
    '/open-finance/connections/:bankCode/sync',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const bankCode =
        request.params.bankCode.trim().toLowerCase()

      const pool = await getDatabasePool()
      const connRes = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input('bankCode', sql.NVarChar(60), bankCode)
        .query<{
          pluggy_item_id: string | null
          provider: string
        }>(`
          SELECT pluggy_item_id, provider
          FROM dbo.bank_connections
          WHERE user_id = @userId
            AND LOWER(bank_code) = @bankCode;
        `)

      const connection = connRes.recordset[0]

      if (!connection) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message:
            'Conexão bancária não encontrada para este usuário.',
        })
      }

      const passportItemId =
        getPluggyPassportItemsMap().get(bankCode)
      const realItemId =
        connection.provider === 'PLUGGY' &&
        connection.pluggy_item_id
          ? connection.pluggy_item_id
          : passportItemId

      if (realItemId && isPluggyConfigured()) {
        const snapshot = await fetchRealPluggySnapshot(
          realItemId,
          bankCode,
        )
        const result = await persistOpenFinanceSnapshot(
          userId,
          snapshot,
        )

        return reply.status(200).send(result)
      }

      const snapshot = generateSimulatedSnapshot(
        bankCode,
        connection.pluggy_item_id,
      )
      const result = await persistOpenFinanceSnapshot(
        userId,
        snapshot,
      )

      return reply.status(200).send(result)
    },
  )

  app.delete<{ Params: { bankCode: string } }>(
    '/open-finance/connections/:bankCode',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const bankCode = request.params.bankCode

      const outcome = await disconnectUserBank(
        userId,
        bankCode,
      )

      if (!outcome.deleted) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Banco não encontrado na sua conta.',
        })
      }

      await deletePluggyItemIfApplicable(
        outcome.pluggyItemId,
        outcome.provider ?? '',
      )

      return reply.status(200).send({
        disconnected: true,
        bankCode: bankCode.toLowerCase(),
      })
    },
  )
}
