import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemorySubmissionStore } from '../src/memory-store.js'

test('memory store creates and lists submissions newest first', async () => {
  const store = createMemorySubmissionStore()

  const first = await store.create({
    name: 'Ada Lovelace',
    email: 'ADA@example.com',
    subject: 'First request',
    message: 'This is the first request in the test.',
  })
  const second = await store.create({
    name: 'Grace Hopper',
    email: 'grace@example.com',
    subject: 'Second request',
    message: 'This is the second request in the test.',
  })

  const submissions = await store.list()

  assert.equal(first.email, 'ada@example.com')
  assert.deepEqual(submissions.map(({ id }) => id), [second.id, first.id])
})
