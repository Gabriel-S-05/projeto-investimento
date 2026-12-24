import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { env } from '../env/index.js'
import { requireAuth } from '../plugins/auth.js'

const chatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
})

export async function aiProxyRoutes(
  app: FastifyInstance,
): Promise<void> {
  app.get(
    '/ai/dashboard',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id

      try {
        const res = await fetch(
          `${env.AI_AGENT_URL}/agent/dashboard?user_id=${encodeURIComponent(userId)}`,
        )

        if (!res.ok) {
          const text = await res.text()
          return reply.status(res.status).send({
            statusCode: res.status,
            error: 'AI Agent Error',
            message:
              text ||
              'Erro ao consultar o microsserviço Python do Agente de IA.',
          })
        }

        const data = await res.json()
        return reply.status(200).send(data)
      } catch {
        return reply.status(503).send({
          statusCode: 503,
          error: 'Service Unavailable',
          message:
            'O microsserviço Python do Agente de IA (porta 8000) está iniciando ou offline.',
        })
      }
    },
  )

  app.post(
    '/ai/chat',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const parsed = chatSchema.safeParse(request.body)

      if (!parsed.success) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Digite uma mensagem válida.',
        })
      }

      try {
        const res = await fetch(
          `${env.AI_AGENT_URL}/agent/chat`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_id: userId,
              message: parsed.data.message,
            }),
          },
        )

        if (!res.ok) {
          const text = await res.text()
          return reply.status(res.status).send({
            statusCode: res.status,
            error: 'AI Agent Error',
            message:
              text ||
              'Falha ao processar resposta no Agente Python.',
          })
        }

        const data = await res.json()
        return reply.status(200).send(data)
      } catch {
        return reply.status(503).send({
          statusCode: 503,
          error: 'Service Unavailable',
          message:
            'O microsserviço Python do Agente de IA (porta 8000) não está respondendo.',
        })
      }
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/ai/memories/:id',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id
      const memoryId = request.params.id

      const res = await fetch(
        `${env.AI_AGENT_URL}/agent/memories/${encodeURIComponent(memoryId)}?user_id=${encodeURIComponent(userId)}`,
        { method: 'DELETE' },
      )

      const data = await res.json()
      return reply.status(res.status).send(data)
    },
  )

  app.delete(
    '/ai/history',
    { preHandler: [requireAuth] },
    async (request, reply) => {
      const userId = request.authUser!.id

      const res = await fetch(
        `${env.AI_AGENT_URL}/agent/history?user_id=${encodeURIComponent(userId)}`,
        { method: 'DELETE' },
      )

      const data = await res.json()
      return reply.status(res.status).send(data)
    },
  )
}
