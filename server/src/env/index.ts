import path from 'node:path'
import { fileURLToPath } from 'node:url'

import dotenv from 'dotenv'
import { z } from 'zod'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const serverRootEnvPath = path.resolve(currentDir, '../../.env')

dotenv.config({ path: serverRootEnvPath })

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  HOST: z.string().min(1).default('127.0.0.1'),

  PORT: z.coerce
    .number()
    .int()
    .positive()
    .max(65535)
    .default(3333),

  DB_SERVER: z.string().min(1),

  DB_DATABASE: z.string().min(1),

  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters'),

  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),

  OPEN_FINANCE_MAX_BANKS: z.coerce
    .number()
    .int()
    .min(1)
    .max(10)
    .default(5),

  PLUGGY_API_URL: z
    .string()
    .url()
    .default('https://api.pluggy.ai'),

  PLUGGY_CLIENT_ID: z.string().optional().default(''),

  PLUGGY_CLIENT_SECRET: z.string().optional().default(''),

  PLUGGY_PASSPORT_ITEMS: z.string().optional().default(''),

  AI_AGENT_URL: z
    .string()
    .url()
    .default('http://127.0.0.1:8000'),
})

const parsedEnvironment = environmentSchema.safeParse(process.env)

if (!parsedEnvironment.success) {
  console.error(
    'Invalid environment variables:',
    parsedEnvironment.error.flatten().fieldErrors,
  )

  throw new Error('Invalid environment variables')
}

export const env = parsedEnvironment.data

export function isPluggyConfigured(): boolean {
  return Boolean(
    env.PLUGGY_CLIENT_ID.trim() && env.PLUGGY_CLIENT_SECRET.trim(),
  )
}

export function getPluggyPassportItemsMap(): Map<string, string> {
  const map = new Map<string, string>()
  const raw = env.PLUGGY_PASSPORT_ITEMS.trim()
  if (!raw) {
    return map
  }

  for (const entry of raw.split(',')) {
    const trimmed = entry.trim()
    if (!trimmed) continue

    const parts = trimmed.split(':')
    if (parts.length === 2 && parts[0] && parts[1]) {
      map.set(parts[0].trim().toLowerCase(), parts[1].trim())
    }
  }

  return map
}
