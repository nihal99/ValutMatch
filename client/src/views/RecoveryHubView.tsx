import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Award, CheckCircle2, KeyRound, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import type { DeliveryLedgerRecord, MaskedMessageRecord } from '@shared/schema';
import type { PublicVaultItemDTO } from '@shared/security';
import { vaultApi, type AuthUser, type RecoveryPassResponse } from '../lib/api';
import { CustomRecoveryQR } from '../components/CustomRecoveryQR';

interface RecoveryHubViewProps {
  user: AuthUser | null;
  items: PublicVaultItemDTO[];
  ledger: DeliveryLedgerRecord[];
  initialSelectedItemId?: string | null;
  onRequireAuth: () => void;
  onHandoverComplete: () => void;
}

export default function RecoveryHubView({
  user,
  items,
  ledger,
  initialSelectedItemId,
  onRequireAuth,
  onHandoverComplete,
}: RecoveryHubViewProps) {
  const eligibleItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.status === 'CLAIM_IN_PROGRESS' &&
          user &&
          (item.approvedOwnerId === user.id || item.finderId === user.id || user.role === 'ADMIN'),
      ),
    [items, user],
  );

  const [selectedItemId, setSelectedItemId] = useState<string>(
    initialSelectedItemId ?? eligibleItems[0]?.id ?? '',
  );
  const [pass, setPass] = useState<RecoveryPassResponse | null>(null);
  const [messages, setMessages] = useState<MaskedMessageRecord[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialSelectedItemId) {
      setSelectedItemId(initialSelectedItemId);
    } else if (!selectedItemId && eligibleItems[0]) {
      setSelectedItemId(eligibleItems[0].id);
    }
  }, [initialSelectedItemId, eligibleItems, selectedItemId]);

  const loadCoordinationData = useCallback(async (itemId: string) => {
    if (!itemId || !user) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [passRes, msgRes] = await Promise.all([
        vaultApi.getRecoveryPass(itemId),
        vaultApi.getMessages(itemId),
      ]);
      setPass(passRes);
      setMessages(msgRes.messages);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load recovery pass.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (selectedItemId && user) {
      void loadCoordinationData(selectedItemId);
    } else {
      setPass(null);
      setMessages([]);
    }
  }, [selectedItemId, user, loadCoordinationData]);

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedItemId || !chatInput.trim()) return;
    try {
      const res = await vaultApi.sendMessage(selectedItemId, chatInput.trim());
      setMessages((prev) => [...prev, res.message]);
      setChatInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send masked message.');
    }
  };

  const handleConfirmHandover = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedItemId) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await vaultApi.confirmHandover(selectedItemId, pinInput.trim());
      setStatusMsg(
        `Handover verified! Item marked RECOVERED, linked lost report marked RECEIVED, and +${res.karmaAwarded} Good Samaritan Karma awarded.`,
      );
      setPinInput('');
      onHandoverComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Handover PIN verification failed.');
    }
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="recovery-coordination-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              Agent 4 · Coordination, Masked Chat &amp; Recovery Pass
            </p>
            <h2 id="recovery-coordination-heading" className="text-xl font-bold text-slate-100">
              Verified Handoff &amp; Anonymous Coordination
            </h2>
          </div>

          {eligibleItems.length > 0 && (
            <div className="flex items-center gap-2">
              <label htmlFor="recovery-item-select" className="text-xs font-medium text-slate-200">
                Active Handoff:
              </label>
              <select
                id="recovery-item-select"
                value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {eligibleItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.publicSummary}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!user ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-center space-y-3">
            <p className="text-sm text-slate-200">
              Sign in (or click 1-Click Demo Student) to inspect your active Recovery Pass and
              Anonymous Masked Chat.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              Sign In to Recovery Hub
            </button>
          </div>
        ) : eligibleItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-sm text-slate-200">
            No active claims in progress for your account right now. Verify ownership on any vaulted
            item in the Overview tab to unlock your QR Recovery Pass and Masked Chat.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 space-y-4">
              {loading && (
                <div role="status" aria-live="polite" className="text-xs text-slate-300">
                  Loading sealed Recovery Pass...
                </div>
              )}

              {pass && (
                <>
                  <CustomRecoveryQR
                    qrPayload={pass.qrPayload}
                    recoveryPin={pass.recoveryPin}
                    safeHandoffDesk={pass.safeHandoffDesk}
                    deskHours={pass.deskHours}
                    zoneName={pass.zoneName}
                    lat={pass.lat}
                    lng={pass.lng}
                  />

                  <form
                    onSubmit={handleConfirmHandover}
                    className="rounded-2xl border border-slate-800 bg-[#0F172A] p-4 space-y-3"
                  >
                    <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      Confirm Physical Handoff with 6-Digit PIN
                    </h3>
                    <p className="text-xs text-slate-300">{pass.instructions}</p>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <label htmlFor="handover-pin-input" className="sr-only">
                        6-Digit Handover PIN
                      </label>
                      <input
                        id="handover-pin-input"
                        type="text"
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value)}
                        placeholder="Enter 6-digit PIN"
                        className="flex-1 rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2 font-mono text-sm text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        Complete Handoff
                      </button>
                    </div>
                  </form>
                </>
              )}

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200"
                >
                  {errorMsg}
                </p>
              )}

              {statusMsg && (
                <p
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-200 flex items-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span>{statusMsg}</span>
                </p>
              )}
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0F172A] p-4 flex flex-col justify-between min-h-[340px]">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                    Anonymous Masked Chat (Zero PII Exposed)
                  </h3>
                  <span className="text-xs text-emerald-300 font-medium">Encrypted Relay</span>
                </div>

                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1" aria-live="polite">
                  {messages.length === 0 ? (
                    <p className="text-xs text-slate-300 py-6 text-center">
                      No messages yet. Coordinate pickup time at the Safe Handoff Desk without
                      sharing personal phone numbers or emails.
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl p-3 text-xs space-y-1 ${
                          m.senderId === user.id
                            ? 'bg-cyan-500/15 border border-cyan-500/30 ml-6'
                            : 'bg-[#0B1220] border border-slate-800 mr-6'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-300">
                          <span className="font-semibold text-cyan-200">{m.senderAlias}</span>
                          <span>{new Date(m.createdAt).toLocaleTimeString()}</span>
                        </div>
                        <p className="text-slate-100 leading-relaxed">{m.body}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <form onSubmit={handleSendMessage} className="pt-3 border-t border-slate-800 flex gap-2">
                <label htmlFor="masked-chat-input" className="sr-only">
                  Send masked message
                </label>
                <input
                  id="masked-chat-input"
                  type="text"
                  required
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Message finder / owner anonymously..."
                  className="flex-1 rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2 text-xs text-slate-100 placeholder-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Send
                </button>
              </form>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="delivery-ledger-heading" className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="delivery-ledger-heading" className="text-lg font-bold text-slate-100 flex items-center gap-2">
              <Award className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              Verified Delivery &amp; Receipt Ledger
            </h2>
            <p className="text-xs text-slate-300">
              Immutable audit log of all QR + 6-Digit PIN verified deliveries and Good Samaritan
              Karma awards.
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">
            {ledger.length} Confirmed Recoveries
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-200">
            <thead className="border-b border-slate-800 text-slate-300 uppercase tracking-wider">
              <tr>
                <th scope="col" className="py-2.5 pr-4">Item Summary</th>
                <th scope="col" className="py-2.5 pr-4">Zone &amp; Desk</th>
                <th scope="col" className="py-2.5 pr-4">Finder → Owner</th>
                <th scope="col" className="py-2.5 pr-4">Verification</th>
                <th scope="col" className="py-2.5">Delivered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {ledger.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-3 pr-4 font-medium text-slate-100">
                    {entry.itemSummary}
                    <span className="ml-2 rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-cyan-200">
                      {entry.category}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <p>{entry.zoneName}</p>
                    <p className="text-[11px] text-slate-300">{entry.handedOverBy}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <span>{entry.finderAlias}</span> →{' '}
                    <span className="text-emerald-300">{entry.ownerAlias}</span>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                      {entry.verifiedMethod} · +{entry.karmaAwarded} Karma
                    </span>
                  </td>
                  <td className="py-3 text-slate-300">
                    {new Date(entry.deliveredAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
