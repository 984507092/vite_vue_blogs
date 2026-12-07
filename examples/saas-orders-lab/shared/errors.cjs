class AppError extends Error {
  constructor(status, code, message) { super(message); this.name = 'AppError'; this.status = status; this.code = code; }
}
function fail(status, code, message) { throw new AppError(status, code, message); }
function publicError(error) {
  if (error instanceof AppError) return { status: error.status, body: { error: { code: error.code, message: error.message } } };
  return { status: 500, body: { error: { code: 'INTERNAL', message: 'Internal server error' } } };
}
module.exports = { AppError, fail, publicError };
