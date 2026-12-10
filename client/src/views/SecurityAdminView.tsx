import { useCallback, useEffect, useState } from 'react';
import { Bot, CheckCircle2, Eye, Lock, ShieldAlert, XCircle } from 'lucide-react';
import { getVenueEnvironment, type EnvironmentId } from '@shared/venues';
import { vaultApi, type AdminVaultResponse, type AuthUser } from '../lib/api';

interface SecurityAdminViewProps {
  environmentId: EnvironmentId;
  user: AuthUser | null;
  onSwitchToAdmin: () => void;
  onRefreshGlobal: () => void;
}

export default function SecurityAdminView({
  environmentId,
  user,
  onSwitchToAdmin,
  onRefreshGlobal,
}: SecurityAdminViewProps) {
  const [vaultData, setVaultData] = useState<AdminVaultResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [botChannel, setBotChannel] = useState<'TELEGRAM_BOT' | 'WHATSAPP_BOT'>('TELEGRAM_BOT');
  const [botStatus, setBotStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  const loadAdminVault = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await vaultApi.getAdminVault();
      setVaultData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Security Desk Vault.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAdminVault();
  }, [loadAdminVault]);

  const handleReviewClaim = async (claimId: string, decision: 'APPROVE' | 'REJECT') => {
    try {
      await vaultApi.reviewClaim(claimId, decision);
      await loadAdminVault();
      onRefreshGlobal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record review decision.');
    }
  };

  const handleSimulateBot = async () => {
    setError(null);
    setBotStatus(null);
    const env = getVenueEnvironment(environmentId);
    const zone = env.zones[0];
    try {
      const res = await vaultApi.simulateBotWebhook({
        channel: botChannel,
        environmentId,
        zoneId: zone.id,
        senderHandle: botChannel === 'TELEGRAM_BOT' ? 'campus_patrol_tg' : 'concierge_wa',
        messageText: `Found silver Apple iPad Air with blue folio case near ${zone.name}`,
        mockPhotoCategory: 'Electronics',
      });
      setBotStatus(
        `${botChannel} webhook ingested "${res.item.publicSummary}" into Blind Vault (${res.matchesTriggered} match alerts triggered).`,
      );
      if (isAdmin) {
        await loadAdminVault();
      }
      onRefreshGlobal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bot webhook simulation failed.');
    }
  };

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="bot-intake-heading"
        className="rounded-2xl border border-cyan-500/40 bg-[#0F172A] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <h2 id="bot-intake-heading" className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Bot className="h-5 w-5 text-cyan-400" aria-hidden="true" />
            Omnichannel Bot Webhook Intake (`/api/webhook/bot`)
          </h2>
          <p className="text-xs text-slate-300">
            Test automated Agent 1 intake &amp; Agent 2 matching from Telegram or WhatsApp patrols.
          </p>
          {botStatus && (
            <p role="status" aria-live="polite" className="text-xs text-emerald-300 font-medium pt-1">
              {botStatus}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="bot-channel-select" className="sr-only">
            Messaging bot channel
          </label>
          <select
            id="bot-channel-select"
            value={botChannel}
            onChange={(e) => setBotChannel(e.target.value as 'TELEGRAM_BOT' | 'WHATSAPP_BOT')}
            className="rounded-xl border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <option value="TELEGRAM_BOT">Telegram Bot</option>
            <option value="WHATSAPP_BOT">WhatsApp Bot</option>
          </select>
          <button
            type="button"
            onClick={handleSimulateBot}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Bot className="h-4 w-4" aria-hidden="true" />
            Simulate Telegram/WhatsApp Bot Intake
          </button>
        </div>
      </section>

      {!isAdmin ? (
        <section
          aria-labelledby="admin-locked-heading"
          className="rounded-2xl border border-amber-500/40 bg-[#0F172A] p-8 text-center space-y-4"
        >
          <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="admin-locked-heading" className="text-lg font-bold text-slate-100">
            Security Desk Admin Console (Role-Protected)
          </h2>
          <p className="text-sm text-slate-300 max-w-lg mx-auto">
            Unredacted evidence photos, sealed `hiddenDetails`, and Manual Review escalation
            queues are restricted to `ADMIN` accounts.
          </p>
          <button
            type="button"
            onClick={onSwitchToAdmin}
            className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            Switch to Security Admin Role
          </button>
        </section>
      ) : (
        <div className="space-y-6">
          {error && (
            <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
              {error}
            </p>
          )}

          {loading && (
            <p role="status" aria-live="polite" className="text-xs text-slate-300">
              Decrypting unredacted Security Desk vault...
            </p>
          )}

          {vaultData && (
            <>
              <section
                aria-labelledby="manual-review-heading"
                className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 id="manual-review-heading" className="text-lg font-bold text-slate-100 flex items-center gap-2">
                    <ShieldAlert className="h-5 w-5 text-amber-400" aria-hidden="true" />
                    Manual Review Escalation Queue ({vaultData.pendingReviews.length})
                  </h2>
                </div>

                {vaultData.pendingReviews.length === 0 ? (
                  <p className="text-xs text-slate-300">
                    All borderline ownership claims (50–74% confidence) have been resolved.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {vaultData.pendingReviews.map((claim) => (
                      <div
                        key={claim.id}
                        className="rounded-xl border border-amber-500/30 bg-[#0B1220] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5 text-xs text-slate-200">
                          <p className="font-semibold text-sm text-slate-100">
                            Claimant: {claim.claimantName} · Item {claim.foundItemId} · Score{' '}
                            <span className="text-amber-300">{claim.score}%</span>
                          </p>
                          <p className="text-slate-300">{claim.aiReasoning}</p>
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-200">
                            {claim.answers.map((ans, idx) => (
                              <li key={`${claim.id}-${idx}`}>
                                <span className="text-slate-300">A{idx + 1}:</span> {ans}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReviewClaim(claim.id, 'APPROVE')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Approve Claim
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewClaim(claim.id, 'REJECT')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section
                aria-labelledby="unredacted-vault-heading"
                className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 space-y-4"
              >
                <h2 id="unredacted-vault-heading" className="text-lg font-bold text-slate-100 flex items-center gap-2">
                  <Eye className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                  Unredacted Evidence Vault ({vaultData.items.length} Items)
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {vaultData.items.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-slate-800 bg-[#0B1220] p-4 flex gap-4"
                    >
                      <img
                        src={item.rawImageUrl}
                        alt={`Unredacted evidence for ${item.publicSummary}`}
                        loading="lazy"
                        className="h-24 w-28 rounded-lg object-cover border border-slate-700 shrink-0"
                      />
                      <div className="text-xs text-slate-200 space-y-1 min-w-0">
                        <p className="font-semibold text-slate-100 truncate">
                          {item.publicSummary}
                        </p>
                        <p className="text-cyan-300">
                          {item.environmentId.toUpperCase()} · {item.zoneName} · Status:{' '}
                          {item.status}
                        </p>
                        <p>
                          <strong>Brand/Color:</strong> {item.hiddenDetails.brand} (
                          {item.hiddenDetails.primaryColor})
                        </p>
                        <p className="truncate">
                          <strong>Marks:</strong> {item.hiddenDetails.distinguishingMarks}
                        </p>
                        <p className="font-mono text-amber-300">
                          Recovery PIN: {item.recoveryPin}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
}
