import { defineConfig } from 'vitest/config';

// Frontend unit tests run in Node: they cover pure logic (format detection,
// validation rules, file-name sanitising). Browser-only APIs used by the
// code under test (createImageBitmap) are stubbed inside the test files.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
