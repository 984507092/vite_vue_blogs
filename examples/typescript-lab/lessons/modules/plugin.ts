import './theme.js';
import type { Theme } from './theme.js';

declare module './theme.js' {
  interface Theme { accent?: string }
}

export function enhance(theme: Theme): Theme { return { ...theme, accent: 'blue' }; }
