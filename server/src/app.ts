import Fastify from 'fastify'

import { registerCors } from './plugins/cors.js'
import { aiProxyRoutes } from './routes/ai-proxy.routes.js'
import { authRoutes } from './routes/auth.routes.js'
import { databaseHealthRoutes } from './routes/database-health.routes.js'
import { financeRoutes } from './routes/finance.routes.js'
import { healthRoutes } from './routes/health.routes.js'
import { openFinanceRoutes } from './routes/open-finance.routes.js'

export function buildApp() {
  const app = Fastify({
    logger: true,
  })

  registerCors(app)

  app.register(healthRoutes)
  app.register(databaseHealthRoutes)
  app.register(authRoutes)
  app.register(openFinanceRoutes)
  app.register(financeRoutes)
  app.register(aiProxyRoutes)

  app.setNotFoundHandler(async (request, reply) => {
    return reply.status(404).send({
      statusCode: 404,
      error: 'Not Found',
      message: `Route ${request.method} ${request.url} not found`,
    })
  })

  app.setErrorHandler(async (error, request, reply) => {
    request.log.error(error)

    return reply.status(500).send({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'An unexpected error occurred',
    })
  })

  return app
}
