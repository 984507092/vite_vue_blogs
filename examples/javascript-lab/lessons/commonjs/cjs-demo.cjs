const first = require('./counter.cjs');
const second = require('./counter.cjs');
console.log(first === second, first.next(), second.current());
console.log(first.wrong);
