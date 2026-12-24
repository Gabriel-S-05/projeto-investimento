import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { getBankByCode } from '../data/banks-catalog.js'
import {
  getDatabasePool,
  sql,
} from '../database/connection.js'
import { env } from '../env/index.js'
import {
  hashPassword,
  signAuthToken,
  verifyPassword,
} from '../lib/security.js'
import { requireAuth } from '../plugins/auth.js'

const registerBodySchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Utilize pelo menos 3 caracteres.')
    .max(30, 'Utilize no máximo 30 caracteres.')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'Utilize letras, números, ponto, hífen ou underline.',
    ),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Informe um e-mail válido.'),

  password: z
    .string()
    .min(8, 'A senha precisa ter pelo menos 8 caracteres.')
    .regex(
      /[A-Z]/,
      'Inclua pelo menos uma letra maiúscula.',
    )
    .regex(
      /[a-z]/,
      'Inclua pelo menos uma letra minúscula.',
    )
    .regex(/[0-9]/, 'Inclua pelo menos um número.'),

  profession: z
    .string()
    .trim()
    .max(100)
    .nullable()
    .optional(),

  jobRole: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .optional(),

  monthlySalaryInCents: z
    .number()
    .int()
    .nonnegative()
    .nullable()
    .optional(),

  banks: z
    .array(z.string().trim().min(1))
    .max(
      env.OPEN_FINANCE_MAX_BANKS,
      `Você pode conectar no máximo ${env.OPEN_FINANCE_MAX_BANKS} bancos.`,
    )
    .optional()
    .default([]),
})

const loginBodySchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Informe seu usuário ou e-mail.'),

  password: z
    .string()
    .min(8, 'A senha precisa ter pelo menos 8 caracteres.'),
})

const updateProfileSchema = z.object({
  profession: z
    .string()
    .trim()
    .max(100)
    .nullable()
    .optional(),
  jobRole: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .optional(),
  monthlySalaryInCents: z
    .number()
    .int()
    .nonnegative()
    .nullable()
    .optional(),
})

interface UserRow {
  id: string
  username: string
  email: string
  password_hash: string
  profession: string | null
  job_role: string | null
  monthly_salary_in_cents: string | number | null
  max_bank_connections: number
  created_at: Date
}

interface BankConnectionSummaryRow {
  id: string
  bank_code: string
  bank_name: string
  provider: string
  status: string
  pluggy_item_id: string | null
  last_synced_at: Date | null
}

function toNullableNumber(
  val: string | number | null | undefined,
): number | null {
  if (val == null) return null
  return typeof val === 'number' ? val : Number(val)
}

function serializeUser(
  user: UserRow,
  connectionsCount?: number,
) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    profession: user.profession ?? null,
    jobRole: user.job_role ?? null,
    monthlySalaryInCents: toNullableNumber(
      user.monthly_salary_in_cents,
    ),
    maxBankConnections: user.max_bank_connections,
    ...(connectionsCount !== undefined
      ? {
          connectedBanksCount: connectionsCount,
          remainingBankSlots: Math.max(
            0,
            user.max_bank_connections - connectionsCount,
          ),
        }
      : {}),
    createdAt: user.created_at,
  }
}

export async function authRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.post('/auth/register', async (request, reply) => {
    const parsed = registerBodySchema.safeParse(
      request.body,
    )

    if (!parsed.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message:
          parsed.error.issues[0]?.message ??
          'Dados de cadastro inválidos.',
        issues: parsed.error.flatten().fieldErrors,
      })
    }

    const {
      username,
      email,
      password,
      profession,
      jobRole,
      monthlySalaryInCents,
      banks,
    } = parsed.data
    const uniqueBankCodes = [
      ...new Set(
        banks.map((code) => code.toLowerCase()),
      ),
    ]

    if (
      uniqueBankCodes.length > env.OPEN_FINANCE_MAX_BANKS
    ) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: `Limite máximo de ${env.OPEN_FINANCE_MAX_BANKS} bancos por conta.`,
      })
    }

    for (const code of uniqueBankCodes) {
      if (!getBankByCode(code)) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: `Banco não reconhecido no catálogo: ${code}`,
        })
      }
    }

    const pool = await getDatabasePool()

    const existingCheck = await pool
      .request()
      .input('username', sql.NVarChar(30), username)
      .input('email', sql.NVarChar(255), email)
      .query<{ username: string; email: string }>(`
        SELECT username, email
        FROM dbo.users
        WHERE LOWER(username) = LOWER(@username)
           OR LOWER(email) = LOWER(@email);
      `)

    const conflictUser = existingCheck.recordset[0]

    if (conflictUser) {
      const isUsernameConflict =
        conflictUser.username.toLowerCase() ===
        username.toLowerCase()

      return reply.status(409).send({
        statusCode: 409,
        error: 'Conflict',
        message: isUsernameConflict
          ? 'Este nome de usuário já está em uso.'
          : 'Este e-mail já está cadastrado.',
      })
    }

    const passwordHash = await hashPassword(password)

    const insertedUserResult = await pool
      .request()
      .input('username', sql.NVarChar(30), username)
      .input('email', sql.NVarChar(255), email)
      .input(
        'passwordHash',
        sql.NVarChar(255),
        passwordHash,
      )
      .input(
        'profession',
        sql.NVarChar(100),
        profession?.trim() || null,
      )
      .input(
        'jobRole',
        sql.NVarChar(80),
        jobRole?.trim() || null,
      )
      .input(
        'salary',
        sql.BigInt,
        monthlySalaryInCents ?? null,
      )
      .input(
        'maxBanks',
        sql.Int,
        env.OPEN_FINANCE_MAX_BANKS,
      )
      .query<UserRow>(`
        INSERT INTO dbo.users (
          username,
          email,
          password_hash,
          profession,
          job_role,
          monthly_salary_in_cents,
          max_bank_connections
        )
        OUTPUT
          INSERTED.id,
          INSERTED.username,
          INSERTED.email,
          INSERTED.password_hash,
          INSERTED.profession,
          INSERTED.job_role,
          INSERTED.monthly_salary_in_cents,
          INSERTED.max_bank_connections,
          INSERTED.created_at
        VALUES (
          @username,
          @email,
          @passwordHash,
          @profession,
          @jobRole,
          @salary,
          @maxBanks
        );
      `)

    const createdUser = insertedUserResult.recordset[0]

    if (!createdUser) {
      throw new Error('Falha ao criar usuário.')
    }

    const createdConnections: BankConnectionSummaryRow[] =
      []

    for (const bankCode of uniqueBankCodes) {
      const catalogEntry = getBankByCode(bankCode)

      if (!catalogEntry) {
        continue
      }

      const insertedConnection = await pool
        .request()
        .input(
          'userId',
          sql.UniqueIdentifier,
          createdUser.id,
        )
        .input(
          'bankCode',
          sql.NVarChar(60),
          catalogEntry.code,
        )
        .input(
          'bankName',
          sql.NVarChar(120),
          catalogEntry.name,
        )
        .query<BankConnectionSummaryRow>(`
          INSERT INTO dbo.bank_connections (
            user_id,
            bank_code,
            bank_name,
            provider,
            status
          )
          OUTPUT
            INSERTED.id,
            INSERTED.bank_code,
            INSERTED.bank_name,
            INSERTED.provider,
            INSERTED.status,
            INSERTED.pluggy_item_id,
            INSERTED.last_synced_at
          VALUES (
            @userId,
            @bankCode,
            @bankName,
            'PENDING_OPEN_FINANCE',
            'PENDING_CONSENT'
          );
        `)

      const row = insertedConnection.recordset[0]
      if (row) {
        createdConnections.push(row)
      }
    }

    const token = signAuthToken({
      id: createdUser.id,
      username: createdUser.username,
      email: createdUser.email,
    })

    return reply.status(201).send({
      token,
      user: serializeUser(createdUser),
      banks: createdConnections.map((conn) => ({
        id: conn.id,
        bankCode: conn.bank_code,
        bankName: conn.bank_name,
        provider: conn.provider,
        status: conn.status,
        pluggyItemId: conn.pluggy_item_id,
        lastSyncedAt: conn.last_synced_at,
      })),
    })
  })

  app.post('/auth/login', async (request, reply) => {
    const parsed = loginBodySchema.safeParse(request.body)

    if (!parsed.success) {
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message:
          parsed.error.issues[0]?.message ??
          'Dados de login inválidos.',
      })
    }

    const { username: identifier, password } = parsed.data
    const pool = await getDatabasePool()

    const userResult = await pool
      .request()
      .input('identifier', sql.NVarChar(255), identifier)
      .query<UserRow>(`
        SELECT
          id,
          username,
          email,
          password_hash,
          profession,
          job_role,
          monthly_salary_in_cents,
          max_bank_connections,
          created_at
        FROM dbo.users
        WHERE LOWER(username) = LOWER(@identifier)
           OR LOWER(email) = LOWER(@identifier);
      `)

    const user = userResult.recordset[0]

    if (!user) {
      return reply.status(401).send({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Usuário ou senha inválidos.',
      })
    }

    const isPasswordValid = await verifyPassword(
      password,
      user.password_hash,
    )

    if (!isPasswordValid) {
      return reply.status(401).send({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Usuário ou senha inválidos.',
      })
    }

    const connectionsResult = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, user.id)
      .query<BankConnectionSummaryRow>(`
        SELECT
          id,
          bank_code,
          bank_name,
          provider,
          status,
          pluggy_item_id,
          last_synced_at
        FROM dbo.bank_connections
        WHERE user_id = @userId
        ORDER BY created_at ASC;
      `)

    const token = signAuthToken({
      id: user.id,
      username: user.username,
      email: user.email,
    })

    return reply.status(200).send({
      token,
      user: serializeUser(user),
      banks: connectionsResult.recordset.map((conn) => ({
        id: conn.id,
        bankCode: conn.bank_code,
        bankName: conn.bank_name,
        provider: conn.provider,
        status: conn.status,
        pluggyItemId: conn.pluggy_item_id,
        lastSyncedAt: conn.last_synced_at,
      })),
    })
  })

  app.get(
    '/auth/me',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const authUser = request.authUser!
      const pool = await getDatabasePool()

      const userResult = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, authUser.id)
        .query<UserRow>(`
          SELECT
            id,
            username,
            email,
            password_hash,
            profession,
            job_role,
            monthly_salary_in_cents,
            max_bank_connections,
            created_at
          FROM dbo.users
          WHERE id = @userId;
        `)

      const user = userResult.recordset[0]

      if (!user) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Usuário não encontrado.',
        })
      }

      const connectionsResult = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, user.id)
        .query<BankConnectionSummaryRow>(`
          SELECT
            id,
            bank_code,
            bank_name,
            provider,
            status,
            pluggy_item_id,
            last_synced_at
          FROM dbo.bank_connections
          WHERE user_id = @userId
          ORDER BY created_at ASC;
        `)

      const connections = connectionsResult.recordset

      return reply.status(200).send({
        user: serializeUser(user, connections.length),
        banks: connections.map((conn) => ({
          id: conn.id,
          bankCode: conn.bank_code,
          bankName: conn.bank_name,
          provider: conn.provider,
          status: conn.status,
          pluggyItemId: conn.pluggy_item_id,
          lastSyncedAt: conn.last_synced_at,
        })),
      })
    },
  )

  app.patch(
    '/auth/profile',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const authUser = request.authUser!
      const parsed = updateProfileSchema.safeParse(
        request.body,
      )

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Dados de perfil inválidos.',
        })
      }

      const {
        profession,
        jobRole,
        monthlySalaryInCents,
      } = parsed.data

      const pool = await getDatabasePool()
      const updatedRes = await pool
        .request()
        .input('userId', sql.UniqueIdentifier, authUser.id)
        .input(
          'profession',
          sql.NVarChar(100),
          profession?.trim() || null,
        )
        .input(
          'jobRole',
          sql.NVarChar(80),
          jobRole?.trim() || null,
        )
        .input(
          'salary',
          sql.BigInt,
          monthlySalaryInCents ?? null,
        )
        .query<UserRow>(`
          UPDATE dbo.users
          SET
            profession = @profession,
            job_role = @jobRole,
            monthly_salary_in_cents = @salary,
            updated_at = SYSUTCDATETIME()
          OUTPUT
            INSERTED.id,
            INSERTED.username,
            INSERTED.email,
            INSERTED.password_hash,
            INSERTED.profession,
            INSERTED.job_role,
            INSERTED.monthly_salary_in_cents,
            INSERTED.max_bank_connections,
            INSERTED.created_at
          WHERE id = @userId;
        `)

      const updatedUser = updatedRes.recordset[0]
      if (!updatedUser) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Usuário não encontrado.',
        })
      }

      return reply.status(200).send({
        user: serializeUser(updatedUser),
      })
    },
  )
}
