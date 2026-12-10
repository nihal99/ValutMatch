import dotenv from 'dotenv';

dotenv.config();

const rawGeminiKey = (process.env.GEMINI_API_KEY ?? '').trim();
const isTestEnv = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';

export const APP_CONFIG = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/vaultmatch',
  jwtSecret:
    process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16
      ? process.env.JWT_SECRET
      : 'vaultmatch-dev-fallback-secret-key-2026',
  geminiApiKey: rawGeminiKey,
  isGeminiConfigured: rawGeminiKey.length > 10 && !isTestEnv,
} as const;
