import {
  createHmac,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'

import { env } from '../env/index.js'

const scrypt = promisify(scryptCallback)

const KEY_LENGTH = 64
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

export interface AuthTokenPayload {
  sub: string
  username: string
  email: string
  iat: number
  exp: number
}

export async function hashPassword(
  plainPassword: string,
): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const derivedKey = (await scrypt(
    plainPassword,
    salt,
    KEY_LENGTH,
  )) as Buffer

  return `${salt}:${derivedKey.toString('hex')}`
}

export async function verifyPassword(
  plainPassword: string,
  storedHash: string,
): Promise<boolean> {
  const [salt, keyHex] = storedHash.split(':')

  if (!salt || !keyHex) {
    return false
  }

  const keyBuffer = Buffer.from(keyHex, 'hex')
  const derivedKey = (await scrypt(
    plainPassword,
    salt,
    KEY_LENGTH,
  )) as Buffer

  if (keyBuffer.length !== derivedKey.length) {
    return false
  }

  return timingSafeEqual(keyBuffer, derivedKey)
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

function base64UrlDecode(input: string): string {
  const normalized = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
  const paddingLength = (4 - (normalized.length % 4)) % 4
  const padded = normalized + '='.repeat(paddingLength)

  return Buffer.from(padded, 'base64').toString('utf-8')
}

export function signAuthToken(user: {
  id: string
  username: string
  email: string
}): string {
  const nowInSeconds = Math.floor(Date.now() / 1000)

  const header = base64UrlEncode(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
  )

  const payload: AuthTokenPayload = {
    sub: user.id,
    username: user.username,
    email: user.email,
    iat: nowInSeconds,
    exp: nowInSeconds + TOKEN_TTL_SECONDS,
  }

  const encodedPayload = base64UrlEncode(
    JSON.stringify(payload),
  )

  const signature = createHmac('sha256', env.JWT_SECRET)
    .update(`${header}.${encodedPayload}`)
    .digest()

  return `${header}.${encodedPayload}.${base64UrlEncode(signature)}`
}

export function verifyAuthToken(
  token: string,
): AuthTokenPayload | null {
  const parts = token.split('.')

  if (parts.length !== 3) {
    return null
  }

  const [header, encodedPayload, providedSignature] = parts

  if (!header || !encodedPayload || !providedSignature) {
    return null
  }

  const expectedSignature = base64UrlEncode(
    createHmac('sha256', env.JWT_SECRET)
      .update(`${header}.${encodedPayload}`)
      .digest(),
  )

  const providedBuffer = Buffer.from(providedSignature)
  const expectedBuffer = Buffer.from(expectedSignature)

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null
  }

  try {
    const parsed = JSON.parse(
      base64UrlDecode(encodedPayload),
    ) as AuthTokenPayload

    const nowInSeconds = Math.floor(Date.now() / 1000)

    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowInSeconds
    ) {
      return null
    }

    return parsed
  } catch {
    return null
  }
}
