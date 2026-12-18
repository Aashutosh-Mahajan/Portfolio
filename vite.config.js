import { platform } from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Some Windows editors truncate a file before writing its contents.
  // Wait for the save to finish before caching an updated module.
  server: {
    watch: {
      awaitWriteFinish:
        platform === 'win32'
          ? { stabilityThreshold: 150, pollInterval: 25 }
          : false,
    },
  },
  build: {
    rolldownOptions: {
      input: ['index.html', 'experience/index.html'],
      output: {
        codeSplitting: {
          groups: [{ name: 'three-core', test: /three\.core\.js$/ }],
        },
      },
    },
  },
})
