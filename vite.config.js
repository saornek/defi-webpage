import { copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { translate } from './demo/translate.js'

const local = (path) => fileURLToPath(new URL(path, import.meta.url))

// `vite --mode demo` builds the public demo: Firebase is swapped for in-browser stand-ins
// and the Turkish wording for English.
const demoPlugin = {
  name: 'demo',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => ({
      html: html.replace('<html lang="tr">', '<html lang="en">'),
      tags: [{ tag: 'script', attrs: { type: 'module', src: '/demo/banner.js' }, injectTo: 'body' }],
    }),
  },
}

// GitHub Pages serves 404.html for unknown paths, which lets /schedule etc. load directly.
const pagesFallback = {
  name: 'pages-fallback',
  apply: 'build',
  closeBundle: () => copyFileSync(local('./dist-demo/index.html'), local('./dist-demo/404.html')),
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  if (mode !== 'demo') return { plugins: [react()] }
  return {
    base: '/',
    // Hides every VITE_* value, so real Firebase settings can never end up in the demo.
    envPrefix: 'DEMO_',
    plugins: [translate(), react(), demoPlugin, pagesFallback],
    resolve: {
      alias: {
        'firebase/app': local('./demo/app.js'),
        'firebase/auth': local('./demo/auth.js'),
        'firebase/firestore': local('./demo/firestore.js'),
      },
    },
    // Separate folder so `firebase deploy` (which ships dist/) can never publish the demo.
    build: { outDir: 'dist-demo' },
  }
})
