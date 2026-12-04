import { randomUUID } from 'node:crypto';
import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Injectable, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from './auth.js';
import { JwtAuthGuard } from './auth.js';
import { DatabaseService } from './database.js';
import { CreateArticleDto, ListArticlesDto, UpdateArticleDto } from './dto.js';

interface ArticleRow {
  id: string;
  owner_id: string;
  title: string;
  body: string;
  tags_json: string;
  created_at: string;
  updated_at: string;
}

function present(row: ArticleRow) {
  return { id: row.id, title: row.title, body: row.body, tags: JSON.parse(row.tags_json) as string[], createdAt: row.created_at, updatedAt: row.updated_at };
}

@Injectable()
export class ArticlesService {
  constructor(private readonly database: DatabaseService) {}

  list(ownerId: string, input: ListArticlesDto) {
    const where = `owner_id = ? AND (? = '' OR instr(lower(title || char(10) || body), lower(?)) > 0) AND (? = '' OR EXISTS (SELECT 1 FROM json_each(articles.tags_json) WHERE value = ?))`;
    const values = [ownerId, input.q, input.q, input.tag, input.tag];
    const total = this.database.connection.prepare(`SELECT COUNT(*) AS total FROM articles WHERE ${where}`).get(...values) as { total: number };
    const rows = this.database.connection.prepare(`SELECT * FROM articles WHERE ${where} ORDER BY created_at DESC, id ASC LIMIT ? OFFSET ?`)
      .all(...values, input.limit, (input.page - 1) * input.limit) as unknown as ArticleRow[];
    return { items: rows.map(present), total: total.total, page: input.page, limit: input.limit };
  }

  get(ownerId: string, identifier: string) {
    const row = this.database.connection.prepare('SELECT * FROM articles WHERE id = ? AND owner_id = ?').get(identifier, ownerId) as unknown as ArticleRow | undefined;
    if (!row) throw new NotFoundException('文章不存在');
    return present(row);
  }

  private audit(identifier: string, ownerId: string, event: string) {
    this.database.connection.prepare('INSERT INTO audit_events(article_id, owner_id, event, created_at) VALUES (?, ?, ?, ?)').run(identifier, ownerId, event, new Date().toISOString());
  }

  create(ownerId: string, input: CreateArticleDto) {
    return this.database.transaction(() => {
      const identifier = randomUUID();
      const timestamp = new Date().toISOString();
      this.database.connection.prepare('INSERT INTO articles(id, owner_id, title, body, tags_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(identifier, ownerId, input.title, input.body ?? '', JSON.stringify([...new Set(input.tags ?? [])]), timestamp, timestamp);
      this.audit(identifier, ownerId, 'created');
      return this.get(ownerId, identifier);
    });
  }

  update(ownerId: string, identifier: string, input: UpdateArticleDto) {
    if (Object.keys(input).length === 0) throw new BadRequestException('至少修改一个字段');
    return this.database.transaction(() => {
      const previous = this.get(ownerId, identifier);
      this.database.connection.prepare('UPDATE articles SET title = ?, body = ?, tags_json = ?, updated_at = ? WHERE id = ? AND owner_id = ?')
        .run(input.title ?? previous.title, input.body ?? previous.body, JSON.stringify([...new Set(input.tags ?? previous.tags)]), new Date().toISOString(), identifier, ownerId);
      this.audit(identifier, ownerId, 'updated');
      return this.get(ownerId, identifier);
    });
  }

  delete(ownerId: string, identifier: string) {
    this.database.transaction(() => {
      this.get(ownerId, identifier);
      this.database.connection.prepare('DELETE FROM articles WHERE id = ? AND owner_id = ?').run(identifier, ownerId);
      this.audit(identifier, ownerId, 'deleted');
    });
  }
}

@ApiTags('知识文章')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('articles')
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @Get()
  list(@Req() request: AuthenticatedRequest, @Query() input: ListArticlesDto) { return this.articles.list(request.user.id, input); }

  @Post()
  create(@Req() request: AuthenticatedRequest, @Body() input: CreateArticleDto) { return this.articles.create(request.user.id, input); }

  @Get(':id')
  get(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) identifier: string) { return this.articles.get(request.user.id, identifier); }

  @Patch(':id')
  update(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) identifier: string, @Body() input: UpdateArticleDto) { return this.articles.update(request.user.id, identifier, input); }

  @Delete(':id')
  @HttpCode(204)
  delete(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) identifier: string) { return this.articles.delete(request.user.id, identifier); }
}
