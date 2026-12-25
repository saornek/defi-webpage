// Vite plugin that rewrites the app's Turkish wording to English while the demo is built.
import { phrases } from './english.js';

const LETTER = /\p{L}/u;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One-file pairs first, then longest first. Never inside a longer word ("Sil" must not touch "Silindi").
const rules = [...phrases]
  .sort(([a, , fileA], [b, , fileB]) => !!fileB - !!fileA || b.length - a.length)
  .map(([from, to, file]) => {
    const before = LETTER.test(from[0]) ? '(?<!\\p{L})' : '';
    const after = LETTER.test(from.at(-1)) ? '(?!\\p{L})' : '';
    return { from, to, file, pattern: new RegExp(before + escape(from) + after, 'gu') };
  });

export function translate() {
  const used = new Set();
  return {
    name: 'demo-translate',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/src\/.*\.jsx?$/.test(id)) return null;
      let out = code;
      for (const rule of rules) {
        if (rule.file && !id.endsWith('/' + rule.file)) continue;
        out = out.replace(rule.pattern, () => { used.add(rule); return rule.to; });
      }
      return { code: out, map: null };
    },
    buildEnd() {
      for (const rule of rules) {
        if (!used.has(rule)) this.warn('Demo translation no longer matches the app: ' + rule.from);
      }
    },
  };
}
