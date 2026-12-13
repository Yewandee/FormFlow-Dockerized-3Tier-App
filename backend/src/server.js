import { createApp } from './app.js'
import { config } from './config.js'
import { createSubmissionStore } from './submission-store.js'

async function start() {
  const submissionStore = createSubmissionStore()
  await submissionStore.initialize()

  const app = createApp(submissionStore)
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`FormFlow API listening on port ${config.port} using ${submissionStore.type} storage`)
  })

  async function shutdown(signal) {
    console.log(`${signal} received; shutting down gracefully`)
    server.close(async () => {
      await submissionStore.close()
      process.exit(0)
    })
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

start().catch((error) => {
  console.error('Failed to start FormFlow API', error)
  process.exit(1)
})

