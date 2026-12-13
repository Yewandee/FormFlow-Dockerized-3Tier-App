import { config } from './config.js'
import { createPostgresSubmissionStore } from './db.js'
import { createMemorySubmissionStore } from './memory-store.js'

export function createSubmissionStore() {
  if (config.storageDriver === 'postgres') {
    return createPostgresSubmissionStore()
  }

  return createMemorySubmissionStore()
}
