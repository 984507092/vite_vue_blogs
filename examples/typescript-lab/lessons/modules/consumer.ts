import { formatTitle } from './format.js';
import { createTheme } from './theme.js';
import { enhance } from './plugin.js';

const title = formatTitle('  declaration lesson  ', { maximum: 11 });
const theme = enhance(createTheme());
if (title !== 'declaration' || theme.accent !== 'blue') throw new Error('Declaration and runtime implementation diverged');
console.log(title, theme.base, theme.accent);
