import { PostgresRepository } from './postgres.mjs'
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL required')
const repository = new PostgresRepository(process.env.DATABASE_URL)
try { await repository.initialize(); console.log('teaching schema initialized') } finally { await repository.close() }
