const { issueToken } = require('../shared/auth.cjs');
try { console.log(issueToken(process.argv[2] || 'buyer-a', process.env.TOKEN_SECRET)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
