const { TextDecoder } = require('node:util');
const { AppError, fail } = require('./errors.cjs');
const BODY_LIMIT = 16 * 1024;
function readJson(request) {
  if (!/^application\/json(?:\s*;.*)?$/i.test(request.headers['content-type'] || '')) { request.resume(); fail(415, 'MEDIA_TYPE', 'Use application/json'); }
  return new Promise((resolve, reject) => {
    let size = 0, chunks = [], tooLarge = false;
    request.on('data', chunk => {
      size += chunk.length;
      if (size > BODY_LIMIT && !tooLarge) { tooLarge = true; chunks = []; reject(new AppError(413, 'BODY_LIMIT', 'JSON body exceeds 16 KiB')); }
      else if (!tooLarge) chunks.push(chunk);
    });
    request.on('aborted', () => reject(new Error('Request aborted')));
    request.on('error', reject);
    request.on('end', () => {
      try {
        if (tooLarge) return;
        let text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)); }
        catch { fail(422, 'VALIDATION', 'Body must contain valid UTF-8'); }
        try { resolve(JSON.parse(text)); } catch { fail(422, 'VALIDATION', 'Malformed JSON'); }
      } catch (error) { reject(error); }
    });
  });
}
module.exports = { readJson, BODY_LIMIT };
