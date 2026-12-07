const { scrypt, scryptSync, randomBytes } = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(scrypt);
const SCRYPT = Object.freeze({ N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 });
function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return { salt, passwordHash: scryptSync(password, salt, 64, SCRYPT).toString('hex') };
}
async function derivePassword(password, salt) { return derive(password, salt, 64, SCRYPT); }
module.exports = { hashPassword, derivePassword };
