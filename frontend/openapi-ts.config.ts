import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: '../spec/openapi.yaml',
  output: './src/generated',
  plugins: [
    '@hey-api/typescript',
    '@hey-api/sdk',
    '@hey-api/client-fetch',
  ],
});