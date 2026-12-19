import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify'

import { verifyAuthToken } from '../lib/security.js'

export interface AuthenticatedUser {
  id: string
  username: string
  email: string
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthenticatedUser
  }
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const authorization = request.headers.authorization

  if (
    !authorization ||
    !authorization.startsWith('Bearer ')
  ) {
    return reply.status(401).send({
      statusCode: 401,
      error: 'Unauthorized',
      message:
        'Token de autenticação ausente ou inválido.',
    })
  }

  const token = authorization.slice('Bearer '.length).trim()
  const payload = verifyAuthToken(token)

  if (!payload) {
    return reply.status(401).send({
      statusCode: 401,
      error: 'Unauthorized',
      message:
        'Sessão expirada ou inválida. Faça login novamente.',
    })
  }

  request.authUser = {
    id: payload.sub,
    username: payload.username,
    email: payload.email,
  }
}
