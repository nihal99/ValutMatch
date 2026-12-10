import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import type { ClaimAttemptRecord } from '@shared/schema';
import type { PublicVaultItemDTO } from '@shared/security';
import { vaultApi } from '../lib/api';
import { ConfidenceRing } from './ConfidenceRing';

interface ClaimGatekeeperModalProps {
  item: PublicVaultItemDTO | null;
  onClose: () => void;
  onApproved: (itemId: string) => void;
}

/**
 * Agent 3 Ownership Verification Gatekeeper Modal.
 * Loads 3 dynamically generated questions without leaking ground truth,
 * enforces the strict 3-attempt limit, and displays graded verdicts.
 */
export function ClaimGatekeeperModal({
  item,
  onClose,
  onApproved,
}: ClaimGatekeeperModalProps) {
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>(['', '', '']);
  const [attemptsRemaining, setAttemptsRemaining] = useState(3);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClaimAttemptRecord | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!item) return;
    closeButtonRef.current?.focus();
    let active = true;
    setLoading(true);
    setError(null);
    setResult(null);
    setAnswers(['', '', '']);

    vaultApi
      .getClaimQuestions(item.id)
      .then((res) => {
        if (!active) return;
        setQuestions(res.questions);
        setAttemptsRemaining(res.attemptsRemaining);
        if (res.latestAttempt) {
          setResult(res.latestAttempt);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load security questions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [item, onClose]);

  if (!item) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await vaultApi.submitClaimAnswers(item.id, answers);
      setResult(res.attempt);
      setAttemptsRemaining(res.attemptsRemaining);
      if (res.approved) {
        onApproved(item.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gatekeeper-modal-title"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0F172A] p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Agent 3 · Ownership Verification Gatekeeper
            </p>
            <h2 id="gatekeeper-modal-title" className="text-lg font-bold text-slate-100">
              {item.publicSummary}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close ownership verification dialog"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0B1220] px-4 py-3 flex items-center justify-between text-xs text-slate-200">
          <span>Blind-Vault Challenge · Answer 3 private attribute questions</span>
          <span className="font-semibold text-amber-300">
            {attemptsRemaining} attempt{attemptsRemaining === 1 ? '' : 's'} remaining
          </span>
        </div>

        {loading ? (
          <div role="status" aria-live="polite" className="py-8 text-center text-sm text-slate-200">
            Generating dynamic security challenges from sealed vault attributes...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {questions.map((question, idx) => (
              <div key={question}>
                <label
                  htmlFor={`claim-q-${idx}`}
                  className="block text-sm font-medium text-slate-100 mb-1.5"
                >
                  {idx + 1}. {question}
                </label>
                <input
                  id={`claim-q-${idx}`}
                  type="text"
                  required
                  disabled={attemptsRemaining === 0 || result?.verdict === 'APPROVED'}
                  value={answers[idx]}
                  onChange={(e) => {
                    const next = [...answers];
                    next[idx] = e.target.value;
                    setAnswers(next);
                  }}
                  placeholder="Provide specific visual or content details..."
                  className="w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                />
              </div>
            ))}

            {error && (
              <p
                role="alert"
                className="text-xs text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-xl p-3"
              >
                {error}
              </p>
            )}

            {result && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-xl border p-4 flex items-center gap-4 ${
                  result.verdict === 'APPROVED'
                    ? 'border-emerald-500/50 bg-emerald-950/30'
                    : result.verdict === 'MANUAL_REVIEW'
                      ? 'border-amber-500/50 bg-amber-950/30'
                      : 'border-rose-500/50 bg-rose-950/30'
                }`}
              >
                <ConfidenceRing score={result.score} label="Ownership confidence" />
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
                    {result.verdict === 'APPROVED' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    )}
                    Verdict: {result.verdict.replace('_', ' ')}
                  </p>
                  <p className="text-slate-200">{result.aiReasoning}</p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Close
              </button>
              {result?.verdict !== 'APPROVED' && (
                <button
                  type="submit"
                  disabled={submitting || attemptsRemaining === 0}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Grading Answers...' : 'Submit for Verification'}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
