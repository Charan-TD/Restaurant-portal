import type { NextConfig } from 'next';
const config: NextConfig = { reactStrictMode: true, distDir: process.env.NEXT_TEST_DIST_DIR || '.next', turbopack: { root: process.cwd() } };
export default config;
