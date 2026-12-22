import { defineConfig } from 'vitest/config'

// Só funções puras (cálculos e formatação), sem navegador
export default defineConfig({
  resolve: {
    tsconfigPaths: true
  },
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'node'
  }
})
