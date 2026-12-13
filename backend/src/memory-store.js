export function createMemorySubmissionStore() {
  const submissions = []
  let nextId = 1

  return {
    type: 'memory',

    async initialize() {},

    async check() {},

    async list() {
      return submissions.slice(0, 50)
    },

    async create({ name, email, subject, message }) {
      const submission = {
        id: String(nextId),
        name,
        email: email.toLowerCase(),
        subject,
        message,
        createdAt: new Date().toISOString(),
      }

      nextId += 1
      submissions.unshift(submission)

      return submission
    },

    async close() {},
  }
}
