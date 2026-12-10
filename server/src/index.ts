import { APP_CONFIG } from './config';
import { createApp } from './app';
import { initDatabase } from './db';

async function bootstrap(): Promise<void> {
  const { mode } = await initDatabase();
  const app = createApp();

  app.listen(APP_CONFIG.port, () => {
    console.log(
      `[VaultMatch AI] Server running on http://localhost:${APP_CONFIG.port} | DB=${mode} | Gemini=${
        APP_CONFIG.isGeminiConfigured ? 'LIVE' : 'SIMULATION_FALLBACK'
      }`,
    );
  });
}

bootstrap().catch((err) => {
  console.error('[VaultMatch AI] Failed to start server:', err);
  process.exit(1);
});
