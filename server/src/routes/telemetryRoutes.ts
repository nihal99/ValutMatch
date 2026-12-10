import { Router } from 'express';
import type { EnvironmentId } from '../../../shared/venues';
import { APP_CONFIG } from '../config';
import { getDbMode, getRepo } from '../db';
import { computeTelemetrySummary } from '../db/repository';
import type { AuthenticatedRequest } from '../middleware/auth';

export const telemetryRouter = Router();

telemetryRouter.get('/', async (req: AuthenticatedRequest, res) => {
  const repo = getRepo();
  const envParam = req.query.environmentId as string | undefined;
  const environmentId: EnvironmentId | undefined =
    envParam === 'campus' || envParam === 'transit' || envParam === 'event'
      ? envParam
      : undefined;

  const [summary, ledger] = await Promise.all([
    computeTelemetrySummary(repo, environmentId, req.user?.id),
    repo.listDeliveryLedger(environmentId),
  ]);

  res.json({
    telemetry: summary,
    ledger,
    system: {
      geminiConfigured: APP_CONFIG.isGeminiConfigured,
      engineMode: APP_CONFIG.isGeminiConfigured ? 'gemini-2.5-flash' : 'simulation',
      dbMode: getDbMode(),
    },
  });
});
