import { loadFont as loadSans } from '@remotion/google-fonts/BeVietnamPro';
import { loadFont as loadSerif } from '@remotion/google-fonts/Literata';

/** The app's own typefaces: Literata for display, Be Vietnam Pro for UI and captions. */
export const serif = loadSerif('normal', { weights: ['400', '500'], subsets: ['vietnamese', 'latin'] }).fontFamily;
export const serifItalic = loadSerif('italic', { weights: ['300', '400'], subsets: ['vietnamese', 'latin'] }).fontFamily;
export const sans = loadSans('normal', { weights: ['400', '500', '600'], subsets: ['vietnamese', 'latin'] }).fontFamily;
