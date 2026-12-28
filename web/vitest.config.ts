import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: { environment: 'node', include: ['src/api/**/*.test.ts', 'src/catalog/**/*.test.tsx', 'src/workspace/dashboard/revenue-column.logic.test.ts', 'src/workspace/dashboard/r7-reference.logic.test.ts'], clearMocks: true },
})
