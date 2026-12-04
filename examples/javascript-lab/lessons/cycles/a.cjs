exports.name = 'A-start';
const other = require('./b.cjs');
exports.observed = other.observed;
exports.name = 'A-done';
