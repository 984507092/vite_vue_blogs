import { DatabaseSync } from 'node:sqlite';

const database = new DatabaseSync('./lesson.db');
database.close();
