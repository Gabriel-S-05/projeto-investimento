import type { FastifyInstance } from 'fastify'

import { env } from '../env/index.js'

export function registerCors(app: FastifyInstance): void {
  const allowedOrigins = new Set(
    env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )

  app.addHook('onRequest', async (request, reply) => {
    const requestOrigin = request.headers.origin

    if (
      requestOrigin &&
      (allowedOrigins.has('*') ||
        allowedOrigins.has(requestOrigin))
    ) {
      reply.header(
        'Access-Control-Allow-Origin',
        requestOrigin,
      )
      reply.header('Vary', 'Origin')
      reply.header(
        'Access-Control-Allow-Credentials',
        'true',
      )
    } else if (allowedOrigins.has('*')) {
      reply.header('Access-Control-Allow-Origin', '*')
    }

    reply.header(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    )
    reply.header(
      'Access-Control-Allow-Headers',
      'Origin, X-Requested-With, Content-Type, Accept, Authorization',
    )

    if (request.method === 'OPTIONS') {
      return reply.status(204).send()
    }
  })
}
