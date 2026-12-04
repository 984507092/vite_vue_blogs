console.log('before import');
const first = await import('./feature.mjs');
const second = await import('./feature.mjs');
console.log(first.describe(), first === second);
try { await import('./not-exist.mjs'); } catch (error) { console.log('load failed'); }
