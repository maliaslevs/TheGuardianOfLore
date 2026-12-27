import base44 from "@base44/vite-plugin"
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Shrinking the code gives variables short names, and now and then one is called
// "of". Vite then reads "of/x" (a division) as the start of a regular expression
// and stops with "Parse error @:1:1". Brackets round the name keep it readable.
const namedOf = {
  name: 'named-of',
  apply: 'build',
  generateBundle: {
    order: 'pre',
    handler(_, bundle) {
      for (const chunk of Object.values(bundle)) if (chunk.type === 'chunk') chunk.code = chunk.code.replace(/([=(,;:?+\-*%|&<>![{}]|\breturn )of\/(?=[\w$(])/g, '$1(of)/')
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  // keeps the build's memory down: no gzip size report, and the big
  // dictionary file is kept as plain JSON instead of being turned into code
  build: { reportCompressedSize: false },
  json: { stringify: true },
  plugins: [
    base44({
      // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.
      // can be removed if the code has been updated to use the new SDK imports from @base44/sdk
      legacySDKImports: process.env.BASE44_LEGACY_SDK_IMPORTS === 'true',
      hmrNotifier: true,
      navigationNotifier: true,
      analyticsTracker: true,
      visualEditAgent: true
    }),
    react(),
    namedOf,
  ]
});