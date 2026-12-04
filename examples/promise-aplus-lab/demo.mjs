import { createRequire } from 'node:module';
import { delay, withDeadline, mapLimit } from './src/control.mjs';
const require = createRequire(import.meta.url);
const { CoursePromise } = require('./src/promise.cjs');

const events = [];
const adopted = CoursePromise.resolve({ then(resolve) { events.push('adopt'); resolve(7); } });
events.push('sync');
console.log('adopted', await adopted, events);
console.log('all', await CoursePromise.all([1, CoursePromise.resolve(2)]));
console.log('settled', await CoursePromise.allSettled([1, CoursePromise.reject('offline failure')]));
console.log('pool', await mapLimit([3, 1, 2], 2, async (value, index, signal) =>
  delay(value, { signal, value: value * 2 })));
try {
  await withDeadline(signal => delay(100, { signal }), { timeoutMs: 5 });
} catch (error) {
  console.log('deadline', error.name);
}
