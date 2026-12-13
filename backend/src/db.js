import pg from 'pg'
import { config } from './config.js'

const { Pool } = pg

const connection = config.databaseUrl
  ? { connectionString: config.databaseUrl }
  : {
      host: config.database.host,
      port: config.database.port,
      database: config.database.name,
      user: config.database.user,
      password: config.database.password,
    }

function serializeSubmission(row) {
  return {
    id: String(row.id),
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    createdAt: row.created_at,
  }
}

export function createPostgresSubmissionStore() {
  const pool = new Pool({
    ...connection,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  })

  return {
    type: 'postgres',

    async initialize() {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS submissions (
          id BIGSERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          email VARCHAR(254) NOT NULL,
          subject VARCHAR(160) NOT NULL,
          message TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS submissions_created_at_idx
          ON submissions (created_at DESC);
      `)
    },

    async check() {
      await pool.query('SELECT 1')
    },

    async list() {
      const result = await pool.query(`
        SELECT id, name, email, subject, message, created_at
        FROM submissions
        ORDER BY created_at DESC
        LIMIT 50
      `)

      return result.rows.map(serializeSubmission)
    },

    async create({ name, email, subject, message }) {
      const result = await pool.query(
        `INSERT INTO submissions (name, email, subject, message)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, subject, message, created_at`,
        [name, email.toLowerCase(), subject, message],
      )

      return serializeSubmission(result.rows[0])
    },

    async close() {
      await pool.end()
    },
  }
}

