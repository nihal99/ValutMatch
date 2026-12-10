import { memo } from 'react';
import {
  CheckCircle2,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  MessageSquare,
  ShieldAlert,
} from 'lucide-react';
import type { PublicVaultItemDTO } from '@shared/security';

interface VaultItemCardProps {
  item: PublicVaultItemDTO;
  currentUserId?: string;
  onClaimClick: (item: PublicVaultItemDTO) => void;
  onRecoveryClick: (item: PublicVaultItemDTO) => void;
}

const STATUS_BADGES: Record<
  PublicVaultItemDTO['status'],
  { label: string; classes: string }
> = {
  VAULTED: {
    label: 'Sealed in Vault',
    classes: 'bg-cyan-500/15 text-cyan-200 border-cyan-500/40',
  },
  CLAIM_IN_PROGRESS: {
    label: 'Claim Approved · Ready for Handoff',
    classes: 'bg-amber-500/15 text-amber-200 border-amber-500/40',
  },
  RECOVERED: {
    label: 'Delivered & Recovered',
    classes: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40',
  },
};

/**
 * Memoized Vault item card enforcing strict Blind-Vault privacy presentation.
 */
export const VaultItemCard = memo(function VaultItemCard({
  item,
  currentUserId,
  onClaimClick,
  onRecoveryClick,
}: VaultItemCardProps) {
  const statusInfo = STATUS_BADGES[item.status];
  const isApprovedOwner = Boolean(currentUserId && item.approvedOwnerId === currentUserId);
  const isFinder = Boolean(currentUserId && item.finderId === currentUserId);

  return (
    <article className="rounded-2xl border border-slate-800 bg-[#0F172A] overflow-hidden flex flex-col shadow-lg transition-colors hover:border-cyan-500/40">
      <div className="relative h-44 bg-[#0B1220] flex items-center justify-center overflow-hidden border-b border-slate-800">
        {item.isImageSealed || !item.imageUrl ? (
          <div className="px-4 text-center space-y-2">
            <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <EyeOff className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-200">
              Blind-Vault Sealed Photo
            </p>
            <p className="text-xs text-slate-300 max-w-xs">
              High-sensitivity evidence hidden until Agent 3 verifies ownership.
            </p>
          </div>
        ) : (
          <img
            src={item.imageUrl}
            alt={`Redacted preview of ${item.publicSummary}`}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        )}

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-slate-950/90 border border-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-100">
            {item.category}
          </span>
          {item.sourceChannel !== 'WEB' && (
            <span className="rounded-full bg-emerald-950/90 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-medium text-emerald-200 inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3" aria-hidden="true" />
              {item.sourceChannel === 'TELEGRAM_BOT' ? 'Telegram' : 'WhatsApp'}
            </span>
          )}
        </div>

        <span
          className={`absolute top-3 right-3 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            item.sensitivityLevel === 'HIGH'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
              : 'bg-slate-900/90 border-slate-700 text-slate-200'
          }`}
        >
          {item.sensitivityLevel} Privacy
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.classes}`}
            >
              {item.status === 'RECOVERED' ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {statusInfo.label}
            </span>
          </div>

          <h3 className="text-base font-semibold text-slate-100 leading-snug">
            {item.publicSummary}
          </h3>

          <div className="text-xs text-slate-300 space-y-1">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>Zone: {item.zoneName}</span>
            </p>
            <p>
              Logged by <span className="text-slate-100 font-medium">{item.finderAlias}</span> ·{' '}
              {new Date(item.foundTimestamp).toLocaleString()}
            </p>
            {item.deliveredAt && (
              <p className="text-emerald-300 font-medium">
                Delivered {new Date(item.deliveredAt).toLocaleDateString()} to{' '}
                {item.receivedBy ?? 'Verified Owner'}
              </p>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800/80 flex items-center gap-2">
          {item.status === 'VAULTED' && (
            <button
              type="button"
              onClick={() => onClaimClick(item)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              Verify Ownership (Agent 3)
            </button>
          )}

          {item.status === 'CLAIM_IN_PROGRESS' && (isApprovedOwner || isFinder) && (
            <button
              type="button"
              onClick={() => onRecoveryClick(item)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Open Recovery Pass &amp; Chat
            </button>
          )}

          {item.status === 'CLAIM_IN_PROGRESS' && !isApprovedOwner && !isFinder && (
            <span className="w-full text-center text-xs text-amber-200 py-2 font-medium">
              Claim approved · Handoff pending at Security Desk
            </span>
          )}

          {item.status === 'RECOVERED' && (
            <span className="w-full text-center text-xs text-emerald-300 py-2 font-semibold">
              Verified Handoff Complete (+50 Karma Awarded)
            </span>
          )}
        </div>
      </div>
    </article>
  );
});
