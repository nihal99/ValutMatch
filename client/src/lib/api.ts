import type {
  ClaimAttemptRecord,
  DeliveryLedgerRecord,
  FoundItemRecord,
  LostReportRecord,
  MaskedMessageRecord,
  MatchRecord,
  UserRole,
} from '@shared/schema';
import type { PublicVaultItemDTO } from '@shared/security';
import type { EnvironmentId } from '@shared/venues';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  karma: number;
  authProvider: string;
}

export interface TelemetryResponse {
  telemetry: {
    environmentId: EnvironmentId | 'all';
    totalFound: number;
    itemsDelivered: number;
    deliveryRatePercent: number;
    totalLostReports: number;
    lostItemsReceivedBack: number;
    activeVaultedCount: number;
    personal: {
      itemsIFound: number;
      foundAndDelivered: number;
      lostItemsReceived: number;
      karma: number;
    };
  };
  ledger: DeliveryLedgerRecord[];
  system: {
    geminiConfigured: boolean;
    engineMode: string;
    dbMode: 'postgres' | 'memory';
  };
}

export interface EnrichedMatch extends MatchRecord {
  foundItem: PublicVaultItemDTO | null;
}

export interface QuestionsResponse {
  itemId: string;
  questions: string[];
  attemptsUsed: number;
  attemptsRemaining: number;
  maxAttempts: number;
  alreadyApproved: boolean;
  latestAttempt: ClaimAttemptRecord | null;
}

export interface RecoveryPassResponse {
  itemId: string;
  status: string;
  publicSummary: string;
  rawImageUrl: string | null;
  recoveryPin: string | null;
  safeHandoffDesk: string;
  deskHours: string;
  zoneName: string;
  lat: number;
  lng: number;
  qrPayload: string;
  instructions: string;
}

export interface AdminVaultResponse {
  items: FoundItemRecord[];
  claims: ClaimAttemptRecord[];
  pendingReviews: ClaimAttemptRecord[];
  lostReportsCount: number;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const headers: Record<string, string> = isFormData
    ? {}
    : { 'Content-Type': 'application/json' };

  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...headers,
      ...(init?.headers as Record<string, string> | undefined),
    },
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export const vaultApi = {
  getMe: () => requestJson<{ user: AuthUser | null }>('/api/auth/me'),

  login: (email: string, password: string) =>
    requestJson<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (email: string, name: string, password: string) =>
    requestJson<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, name, password }),
    }),

  demoLogin: (role: UserRole) =>
    requestJson<{ user: AuthUser }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  syncSupabaseSession: (accessToken: string, email: string, name: string) =>
    requestJson<{ user: AuthUser }>('/api/auth/supabase', {
      method: 'POST',
      body: JSON.stringify({ accessToken, email, name }),
    }),

  logout: () => requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  listItems: (params: {
    environmentId?: EnvironmentId;
    category?: string;
    status?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.environmentId) qs.set('environmentId', params.environmentId);
    if (params.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    return requestJson<{ items: PublicVaultItemDTO[] }>(`/api/items?${qs.toString()}`);
  },

  createFoundItem: (formData: FormData) =>
    requestJson<{
      item: PublicVaultItemDTO;
      engineMode: 'gemini' | 'simulation';
      matchesTriggered: number;
    }>('/api/items', {
      method: 'POST',
      body: formData,
    }),

  getClaimQuestions: (itemId: string) =>
    requestJson<QuestionsResponse>(`/api/items/${encodeURIComponent(itemId)}/questions`),

  submitClaimAnswers: (itemId: string, answers: string[]) =>
    requestJson<{
      attempt: ClaimAttemptRecord;
      attemptsRemaining: number;
      approved: boolean;
    }>(`/api/items/${encodeURIComponent(itemId)}/verify`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  getRecoveryPass: (itemId: string) =>
    requestJson<RecoveryPassResponse>(`/api/items/${encodeURIComponent(itemId)}/recovery-pass`),

  confirmHandover: (itemId: string, pin: string, lostReportId?: string) =>
    requestJson<{
      item: PublicVaultItemDTO;
      karmaAwarded: number;
      finderKarma: number | null;
    }>(`/api/items/${encodeURIComponent(itemId)}/handover`, {
      method: 'POST',
      body: JSON.stringify({ pin, lostReportId }),
    }),

  getMessages: (itemId: string) =>
    requestJson<{ messages: MaskedMessageRecord[] }>(
      `/api/items/${encodeURIComponent(itemId)}/messages`,
    ),

  sendMessage: (itemId: string, body: string) =>
    requestJson<{ message: MaskedMessageRecord }>(
      `/api/items/${encodeURIComponent(itemId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ body }),
      },
    ),

  listLostReports: (environmentId?: EnvironmentId) => {
    const qs = environmentId ? `?environmentId=${environmentId}` : '';
    return requestJson<{ reports: LostReportRecord[] }>(`/api/lost${qs}`);
  },

  createLostReport: (payload: {
    environmentId: EnvironmentId;
    zoneId: string;
    lat?: number;
    lng?: number;
    category?: string;
    title: string;
    description: string;
    lostTimestamp: string;
    brandHint?: string;
    colorHint?: string;
    uniqueMarkHint?: string;
    referenceImageUrl?: string;
  }) =>
    requestJson<{ report: LostReportRecord; matches: MatchRecord[] }>('/api/lost', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMatches: () =>
    requestJson<{ matches: EnrichedMatch[]; unreadCount: number }>('/api/matches'),

  markMatchRead: (matchId: string) =>
    requestJson<{ match: MatchRecord }>(`/api/matches/${encodeURIComponent(matchId)}/read`, {
      method: 'PATCH',
    }),

  getTelemetry: (environmentId?: EnvironmentId) => {
    const qs = environmentId ? `?environmentId=${environmentId}` : '';
    return requestJson<TelemetryResponse>(`/api/telemetry${qs}`);
  },

  getAdminVault: () => requestJson<AdminVaultResponse>('/api/admin/vault'),

  reviewClaim: (claimId: string, decision: 'APPROVE' | 'REJECT', note?: string) =>
    requestJson<{ claim: ClaimAttemptRecord }>(
      `/api/admin/claims/${encodeURIComponent(claimId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, note }),
      },
    ),

  simulateBotWebhook: (payload: {
    channel: 'TELEGRAM_BOT' | 'WHATSAPP_BOT';
    environmentId: EnvironmentId;
    zoneId: string;
    senderHandle: string;
    messageText: string;
    mockPhotoCategory?: string;
  }) =>
    requestJson<{
      item: PublicVaultItemDTO;
      matchesTriggered: number;
      channel: string;
    }>('/api/webhook/bot', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
