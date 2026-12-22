// Component tests render without main.ts, so the page gets its theme here.
import { DEFAULT_THEME, applyTheme } from './themes.js';

applyTheme(document.documentElement, DEFAULT_THEME);
