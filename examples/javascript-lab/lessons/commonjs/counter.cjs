let count = 0;
exports.next = () => ++count;
exports.current = () => count;
exports = { wrong: true };
