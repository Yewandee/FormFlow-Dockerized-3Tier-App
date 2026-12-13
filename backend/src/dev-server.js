// Local development deliberately uses temporary memory storage so the API can
// be learned and tested without PostgreSQL or Docker. Production starts
// server.js directly and selects PostgreSQL through DATA_STORE=postgres.
process.env.DATA_STORE = 'memory'

await import('./server.js')
