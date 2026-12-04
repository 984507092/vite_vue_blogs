import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from './generated/client.js';

const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: 'file:./lesson.db' }) });
const identifier = randomUUID();
try {
  const article = await prisma.$transaction(async transaction => {
    const created = await transaction.article.create({ data: { id: identifier, ownerId: 'alice', title: 'Prisma transaction' } });
    await transaction.audit.create({ data: { id: randomUUID(), articleId: created.id, action: 'created' } });
    return created;
  });
  assert.equal(article.ownerId, 'alice');
  assert.equal(await prisma.article.count({ where: { id: identifier, ownerId: 'bob' } }), 0);
  const rollbackId = randomUUID();
  await assert.rejects(() => prisma.$transaction(async transaction => {
    await transaction.article.create({ data: { id: rollbackId, ownerId: 'alice', title: 'must rollback' } });
    throw new Error('audit failed');
  }), /audit failed/);
  assert.equal(await prisma.article.count({ where: { id: rollbackId } }), 0);
  console.log('Prisma CRUD, owner isolation and transaction rollback passed');
  await prisma.audit.deleteMany({ where: { articleId: identifier } });
  await prisma.article.delete({ where: { id: identifier } });
} finally { await prisma.$disconnect(); }
