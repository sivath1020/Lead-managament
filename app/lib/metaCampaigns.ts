/**
 * Meta Campaign Mapping Configuration
 * 
 * Maps full Meta Lead Form IDs to Campaign Labels:
 * - "Malaysia"
 * - "Vietnam"
 * - "Honeymoon"
 * 
 * Rules:
 * - Campaign identification is strictly based on the Meta Lead Form ID (never phone number or name).
 * - Full Meta Form ID is stored as the unique identifier.
 * - Supports extracting and displaying the last three digits of each Lead Form ID.
 * - If a Form ID is unknown or ambiguous, it displays "Unmapped Form" rather than guessing.
 */

export type CampaignLabel = "Malaysia" | "Vietnam" | "Honeymoon" | "Unmapped Form";

// Registry of known full Meta Form IDs to Campaign Labels
// Users can configure or supply full form IDs here.
export const META_CAMPAIGN_FORM_MAP: Record<string, "Malaysia" | "Vietnam" | "Honeymoon"> = {
  // Configured mappings (and test mappings)
  "109823471029801": "Malaysia",
  "109823471029802": "Vietnam",
  "109823471029803": "Honeymoon",
};

// Suffix registry: when user supplies the last 3 digits of Form IDs
export const META_CAMPAIGN_SUFFIX_MAP: Record<string, "Malaysia" | "Vietnam" | "Honeymoon"> = {
  "801": "Malaysia",
  "802": "Vietnam",
  "803": "Honeymoon",
};

export interface CampaignResolution {
  campaignLabel: CampaignLabel;
  isMapped: boolean;
  fullFormId: string;
  lastThreeDigits: string;
}

/**
 * Resolve campaign details from a Meta Form ID
 */
export function getCampaignDetails(formId: string | null | undefined): CampaignResolution {
  const fullFormId = formId ? String(formId).trim() : "";
  const lastThreeDigits = fullFormId.length >= 3 ? fullFormId.slice(-3) : (fullFormId || "—");

  if (!fullFormId) {
    return {
      campaignLabel: "Unmapped Form",
      isMapped: false,
      fullFormId: "—",
      lastThreeDigits: "—",
    };
  }

  // 1. Check exact full form ID
  if (META_CAMPAIGN_FORM_MAP[fullFormId]) {
    return {
      campaignLabel: META_CAMPAIGN_FORM_MAP[fullFormId],
      isMapped: true,
      fullFormId,
      lastThreeDigits,
    };
  }

  // 2. Check suffix mapping (last 3 digits)
  if (lastThreeDigits.length === 3 && META_CAMPAIGN_SUFFIX_MAP[lastThreeDigits]) {
    return {
      campaignLabel: META_CAMPAIGN_SUFFIX_MAP[lastThreeDigits],
      isMapped: true,
      fullFormId,
      lastThreeDigits,
    };
  }

  // 3. Fallback: Unknown or unmapped
  return {
    campaignLabel: "Unmapped Form",
    isMapped: false,
    fullFormId,
    lastThreeDigits,
  };
}

/**
 * Helper to register a new Form ID mapping dynamically
 */
export function registerFormMapping(fullFormId: string, label: "Malaysia" | "Vietnam" | "Honeymoon") {
  const trimmed = fullFormId.trim();
  META_CAMPAIGN_FORM_MAP[trimmed] = label;
  if (trimmed.length >= 3) {
    META_CAMPAIGN_SUFFIX_MAP[trimmed.slice(-3)] = label;
  }
}
