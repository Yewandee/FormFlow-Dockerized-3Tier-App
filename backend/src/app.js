import express from 'express'
import helmet from 'helmet'
import { z } from 'zod'

const submissionSchema = z.object({
  name: z.string().trim().min(2, 'Name must contain at least 2 characters.').max(100),
  email: z.string().trim().email('Enter a valid email address.').max(254),
  subject: z.string().trim().min(3, 'Subject must contain at least 3 characters.').max(160),
  message: z.string().trim().min(10, 'Message must contain at least 10 characters.').max(5000),
})

export function createApp(submissionStore) {
  const app = express()

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(express.json({ limit: '32kb' }))

  app.get('/api/health/live', (_request, response) => {
    response.json({ status: 'ok', service: 'formflow-backend' })
  })

  app.get('/api/health/ready', async (_request, response, next) => {
    try {
      await submissionStore.check()
      response.json({ status: 'ready', storage: submissionStore.type })
    } catch (error) {
      next(error)
    }
  })

  app.get('/api/submissions', async (_request, response, next) => {
    try {
      const submissions = await submissionStore.list()
      response.json({ data: submissions })
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/submissions', async (request, response, next) => {
    const parsed = submissionSchema.safeParse(request.body)

    if (!parsed.success) {
      return response.status(400).json({
        message: parsed.error.issues[0].message,
        errors: parsed.error.flatten().fieldErrors,
      })
    }

    const { name, email, subject, message } = parsed.data

    try {
      const submission = await submissionStore.create({ name, email, subject, message })
      return response.status(201).json({ data: submission })
    } catch (error) {
      return next(error)
    }
  })

  app.use((_request, response) => {
    response.status(404).json({ message: 'Route not found.' })
  })

  app.use((error, _request, response, _next) => {
    console.error(error)

    if (error instanceof SyntaxError && error.status === 400) {
      return response.status(400).json({ message: 'Request body must contain valid JSON.' })
    }

    return response.status(500).json({ message: 'The server encountered an unexpected error.' })
  })

  return app
}

