function readNumber(value, fallback) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function resolveStorageDriver() {
  const configuredDriver = process.env.DATA_STORE?.toLowerCase()

  if (configuredDriver) {
    if (!['memory', 'postgres'].includes(configuredDriver)) {
      throw new Error('DATA_STORE must be either "memory" or "postgres".')
    }

    return configuredDriver
  }

  return process.env.DATABASE_URL || process.env.DB_HOST ? 'postgres' : 'memory'
}

export const config = {
  port: readNumber(process.env.PORT, 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  storageDriver: resolveStorageDriver(),
  databaseUrl: process.env.DATABASE_URL,
  database: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: readNumber(process.env.DB_PORT, 5432),
    name: process.env.POSTGRES_DB || 'formflow',
    user: process.env.POSTGRES_USER || 'formflow',
    password: process.env.POSTGRES_PASSWORD,
  },
}

