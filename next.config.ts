import type {NextConfig} from 'next';
const config: NextConfig = {output: process.env.STATIC_PREVIEW === '1' ? 'export' : undefined};
export default config;
