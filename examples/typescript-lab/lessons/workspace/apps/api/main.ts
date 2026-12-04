import { parseArticle } from '@lesson/contracts';

const value = parseArticle({ id: 'api', title: 'Server contract' });
let rejected = false;
try { parseArticle({ id: 3 }); } catch { rejected = true; }
if (!rejected) throw new Error('Invalid external data was accepted');
console.log(value.id, value.title);
