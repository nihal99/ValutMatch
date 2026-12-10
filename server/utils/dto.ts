import type { PublicFoundItemDTO, AdminFoundItemDTO } from "../../shared/types.js";
import type { HiddenDetails } from "../../shared/schema.js";

export interface PublicFoundItemRow {
  id: number;
  category: string;
  publicSummary: string;
  sensitivityLevel: "HIGH" | "STANDARD";
  rawImageUrl: string | null;
  locationZone: string;
  latitude: number;
  longitude: number;
  foundTimestamp: Date;
  status: "IN_VAULT" | "MATCHED" | "CLAIMED" | "RECOVERED";
  sourceChannel: "WEB" | "TELEGRAM_BOT" | "WHATSAPP_BOT";
  createdAt: Date;
}

export interface AdminFoundItemRow extends PublicFoundItemRow {
  hiddenDetails: HiddenDetails;
  reporterId: number | null;
}

/**
 * Strictly strips rawImageUrl and hiddenDetails for any public/non-admin response.
 * Standard-sensitivity items get an opaque blurred preview endpoint if an image exists;
 * High-sensitivity items NEVER expose any preview URL.
 */
export function toPublicFoundItemDTO(row: PublicFoundItemRow): PublicFoundItemDTO {
  const allowBlurredPreview =
    row.sensitivityLevel === "STANDARD" && Boolean(row.rawImageUrl);

  return {
    id: row.id,
    category: row.category,
    publicSummary: row.publicSummary,
    sensitivityLevel: row.sensitivityLevel,
    hasBlurredPreview: allowBlurredPreview,
    previewUrl: allowBlurredPreview ? `/api/items/${row.id}/preview` : null,
    locationZone: row.locationZone,
    latitude: row.latitude,
    longitude: row.longitude,
    foundTimestamp: row.foundTimestamp.toISOString(),
    status: row.status,
    sourceChannel: row.sourceChannel,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toAdminFoundItemDTO(row: AdminFoundItemRow): AdminFoundItemDTO {
  return {
    ...toPublicFoundItemDTO(row),
    rawImageUrl: row.rawImageUrl,
    hiddenDetails: row.hiddenDetails,
    reporterId: row.reporterId,
  };
}
