import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

// eslint-config-next 16 ships native flat config, so it is spread directly.
// (No FlatCompat / @eslint/eslintrc shim needed — that is only for eslintrc-style
// shareable configs, and wrapping a flat config in it fails schema validation.)
const config = [
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'public/mock-files/**',
      'next-env.d.ts',
    ],
  },
  ...nextCoreWebVitals,
];

export default config;
