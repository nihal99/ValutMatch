import { GoogleGenAI, Type } from "@google/genai";
import {
  ITEM_CATEGORIES,
  VENUE_ZONES,
  getZoneDefaults,
  type ItemCategory,
  type SensitivityLevel,
} from "../../shared/types.js";
import type {
  HiddenDetails,
  VerificationQuestion,
  VerificationAnswer,
} from "../../shared/schema.js";

const PRIMARY_MODEL = "gemini-2.5-flash";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

async function generateContentSafe(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">
) {
  try {
    return await ai.models.generateContent({ model: PRIMARY_MODEL, ...params });
  } catch (err) {
    const msg = (err as Error).message || "";
    if (msg.includes("404") || msg.includes("NOT_FOUND")) {
      return await ai.models.generateContent({ model: FALLBACK_MODEL, ...params });
    }
    throw err;
  }
}

export function isGeminiKeyConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return false;
  if (key === "your_gemini_api_key_here" || key.startsWith("replace_with")) return false;
  return true;
}

function getGenAI(): GoogleGenAI | null {
  if (!isGeminiKeyConfigured()) return null;
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
}

export interface Agent1FoundAnalysis {
  category: ItemCategory;
  publicSummary: string;
  hiddenDetails: HiddenDetails;
  sensitivityLevel: SensitivityLevel;
  usedFallback: boolean;
}

export interface Agent1LostParsed {
  category: ItemCategory;
  description: string;
  locationZone: string;
  lostTimestampIso: string;
  identifyingClues: string[];
  usedFallback: boolean;
}

export interface Agent2MatchEvaluation {
  matchConfidence: number;
  semanticScore: number;
  temporalScore: number;
  spatialScore: number;
  reasoningSummary: string;
  usedFallback: boolean;
}

export interface Agent3VerificationGrade {
  verificationScore: number;
  decision: "APPROVED" | "MANUAL_REVIEW" | "REJECTED";
  aiReasoning: string;
  usedFallback: boolean;
}

// ============================================================================
// AGENT 1: Intake & Vision Agent
// ============================================================================
export async function analyzeFoundItem(params: {
  imageBuffer?: Buffer;
  mimeType?: string;
  originalFilename?: string;
  notes?: string;
  locationZone?: string;
}): Promise<Agent1FoundAnalysis> {
  const ai = getGenAI();

  if (ai && params.imageBuffer && params.mimeType) {
    try {
      const prompt = `You are Agent 1 (Intake & Vision Agent) for VaultMatch AI, a privacy-first Lost & Found platform.
Analyze the uploaded photo of a found item${params.notes ? ` along with finder notes: "${params.notes}"` : ""}.
Extract:
1. category: one of ${ITEM_CATEGORIES.join(", ")}
2. publicSummary: A safe, generic 3-7 word description with NO brand, NO serial number, NO owner name, NO stickers/wallpapers (e.g. "Dark Wireless Over-Ear Headphones", "Student Photo ID Card", "Black Bifold Leather Wallet").
3. sensitivityLevel: "HIGH" for IDs, phones, laptops, tablets, wallets, keys, watches, high-value electronics; "STANDARD" for water bottles, notebooks, umbrellas, generic clothing/accessories.
4. hiddenDetails: Private forensic ground-truth JSON strictly stored in the vault for future ownership quizzes:
   - brand (if visible)
   - color (exact shade)
   - serialOrOcr (any visible text, card digits, ID numbers, engravings, model codes)
   - distinguishingMarks (array of scratches, stickers, keychains, patches, wear patterns)
   - wallpaperOrContents (lockscreen wallpaper, visible contents, sleeve color)
   - securityHints (array of 3 concise facts an owner would uniquely know)`;

      const response = await generateContentSafe(ai, {
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inlineData: {
                  data: params.imageBuffer.toString("base64"),
                  mimeType: params.mimeType,
                },
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              publicSummary: { type: Type.STRING },
              sensitivityLevel: { type: Type.STRING },
              hiddenDetails: {
                type: Type.OBJECT,
                properties: {
                  brand: { type: Type.STRING },
                  color: { type: Type.STRING },
                  serialOrOcr: { type: Type.STRING },
                  distinguishingMarks: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  wallpaperOrContents: { type: Type.STRING },
                  securityHints: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
              },
            },
            required: ["category", "publicSummary", "sensitivityLevel", "hiddenDetails"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      const category = normalizeCategory(parsed.category);
      const sensitivityLevel: SensitivityLevel =
        parsed.sensitivityLevel === "HIGH" ? "HIGH" : "STANDARD";

      return {
        category,
        publicSummary: String(parsed.publicSummary || "Found Vault Item").slice(0, 140),
        sensitivityLevel,
        hiddenDetails: {
          brand: parsed.hiddenDetails?.brand || undefined,
          color: parsed.hiddenDetails?.color || undefined,
          serialOrOcr: parsed.hiddenDetails?.serialOrOcr || undefined,
          distinguishingMarks: Array.isArray(parsed.hiddenDetails?.distinguishingMarks)
            ? parsed.hiddenDetails.distinguishingMarks
            : [],
          wallpaperOrContents: parsed.hiddenDetails?.wallpaperOrContents || undefined,
          securityHints: Array.isArray(parsed.hiddenDetails?.securityHints)
            ? parsed.hiddenDetails.securityHints
            : [],
          rawAnalysis: "Analyzed by Gemini 2.5 Flash Vision",
        },
        usedFallback: false,
      };
    } catch (err) {
      console.warn("[Agent 1] Gemini Vision fallback triggered:", (err as Error).message);
    }
  }

  return simulateFoundItemAnalysis(params);
}

function simulateFoundItemAnalysis(params: {
  originalFilename?: string;
  notes?: string;
  locationZone?: string;
}): Agent1FoundAnalysis {
  const hint = `${params.originalFilename || ""} ${params.notes || ""}`.toLowerCase();

  if (hint.includes("id") || hint.includes("card") || hint.includes("badge")) {
    return {
      category: "ID Card",
      publicSummary: "Laminated Campus Identification Card",
      sensitivityLevel: "HIGH",
      hiddenDetails: {
        brand: "University Registrar",
        color: "Blue & White",
        serialOrOcr: extractNumberOrDefault(hint, "ID ending 4829"),
        distinguishingMarks: ["Clear plastic lanyard sleeve", "Holographic seal corner"],
        wallpaperOrContents: params.notes || "Student ID inside transparent holder",
        securityHints: [
          "Last 4 digits on the ID card",
          "Color or type of lanyard/holder",
          "Department or full name printed on front",
        ],
        rawAnalysis: "Deterministic Vision Simulation (ID OCR Profile)",
      },
      usedFallback: true,
    };
  }

  if (hint.includes("wallet") || hint.includes("purse") || hint.includes("leather")) {
    return {
      category: "Wallet",
      publicSummary: "Dark Compact Bifold Wallet",
      sensitivityLevel: "HIGH",
      hiddenDetails: {
        brand: extractBrand(hint, ["Bellroy", "Fossil", "Coach", "Herschel"], "Fossil"),
        color: extractColor(hint, "Black"),
        serialOrOcr: "Transit card ending 9104 inside",
        distinguishingMarks: ["Scuff on bottom fold", "Silver zipper coin pocket"],
        wallpaperOrContents: params.notes || "Contains campus transit pass and 2 bank cards",
        securityHints: [
          "Brand stamped inside the wallet",
          "Cards or photo inside the transparent slot",
          "Any scuff, zipper, or cash pocket detail",
        ],
        rawAnalysis: "Deterministic Vision Simulation (Wallet Profile)",
      },
      usedFallback: true,
    };
  }

  if (
    hint.includes("headphone") ||
    hint.includes("sony") ||
    hint.includes("airpod") ||
    hint.includes("earbud") ||
    hint.includes("bose")
  ) {
    return {
      category: "Electronics",
      publicSummary: "Wireless Noise-Cancelling Headphones",
      sensitivityLevel: "HIGH",
      hiddenDetails: {
        brand: extractBrand(hint, ["Sony", "Bose", "Apple", "JBL", "Sennheiser"], "Sony"),
        color: extractColor(hint, "Navy Blue"),
        serialOrOcr: "Model WH-1000XM5",
        distinguishingMarks: ["Small geometric sticker on left earcup", "Matte protective case"],
        wallpaperOrContents: params.notes || "USB-C cable tucked inside carrying pouch",
        securityHints: [
          "Brand and approximate color",
          "Sticker or mark on earcup or case",
          "Accessory tucked inside the case",
        ],
        rawAnalysis: "Deterministic Vision Simulation (Audio Electronics Profile)",
      },
      usedFallback: true,
    };
  }

  if (hint.includes("laptop") || hint.includes("macbook") || hint.includes("phone") || hint.includes("watch")) {
    const isWatch = hint.includes("watch");
    return {
      category: "Electronics",
      publicSummary: isWatch ? "Digital Smart Watch with Band" : "Metallic Portable Computing Device",
      sensitivityLevel: "HIGH",
      hiddenDetails: {
        brand: extractBrand(hint, ["Apple", "Dell", "Lenovo", "Samsung", "Garmin"], "Apple"),
        color: extractColor(hint, "Space Gray"),
        serialOrOcr: "Engraved asset tag ending X72",
        distinguishingMarks: [
          isWatch ? "Perforated silicone sport band" : "Subtle corner dent near hinge",
          "Custom vinyl decal on back",
        ],
        wallpaperOrContents: params.notes || "Mountain night-sky lockscreen wallpaper",
        securityHints: [
          "Device brand and finish color",
          "Lockscreen wallpaper or band style",
          "Any sticker, engraving, or corner wear",
        ],
        rawAnalysis: "Deterministic Vision Simulation (High-Value Electronics Profile)",
      },
      usedFallback: true,
    };
  }

  if (hint.includes("bottle") || hint.includes("flask") || hint.includes("hydro")) {
    return {
      category: "Accessories",
      publicSummary: "Insulated Stainless Water Bottle",
      sensitivityLevel: "STANDARD",
      hiddenDetails: {
        brand: extractBrand(hint, ["Hydro Flask", "Yeti", "Stanley", "Owala"], "Hydro Flask"),
        color: extractColor(hint, "Teal"),
        serialOrOcr: "32oz wide-mouth",
        distinguishingMarks: ["National Park sticker", "Minor dent on base rim"],
        wallpaperOrContents: params.notes || "Black loop straw cap",
        securityHints: [
          "Brand and color of the bottle",
          "Stickers or decals on the side",
          "Type of cap or dent location",
        ],
        rawAnalysis: "Deterministic Vision Simulation (Standard Accessory Profile)",
      },
      usedFallback: true,
    };
  }

  if (hint.includes("book") || hint.includes("notebook") || hint.includes("textbook")) {
    return {
      category: "Books",
      publicSummary: "Hardcover Study Notebook / Textbook",
      sensitivityLevel: "STANDARD",
      hiddenDetails: {
        brand: "Moleskine / Academic Press",
        color: extractColor(hint, "Charcoal"),
        serialOrOcr: "Handwritten course notes inside front cover",
        distinguishingMarks: ["Yellow sticky tabs on chapter 4", "Black elastic bookmark"],
        wallpaperOrContents: params.notes || "Contains lecture diagrams and formula sheet",
        securityHints: [
          "Course subject or title inside cover",
          "Color of sticky tabs or bookmark",
          "Any handwriting or cover mark",
        ],
        rawAnalysis: "Deterministic Vision Simulation (Book Profile)",
      },
      usedFallback: true,
    };
  }

  return {
    category: "Accessories",
    publicSummary: `Found Personal Item near ${params.locationZone || "Campus"}`,
    sensitivityLevel: "STANDARD",
    hiddenDetails: {
      brand: "Unbranded / Custom",
      color: extractColor(hint, "Dark Slate"),
      serialOrOcr: "No serial visible",
      distinguishingMarks: [params.notes ? `Finder note: ${params.notes.slice(0, 80)}` : "Minor everyday wear"],
      wallpaperOrContents: params.notes || "Stored securely in VaultMatch locker",
      securityHints: [
        "Primary color and material",
        "Unique mark, tag, or engraving",
        "Exact context of where it was kept",
      ],
      rawAnalysis: "Deterministic Vision Simulation (Generic Profile)",
    },
    usedFallback: true,
  };
}

export async function parseLostItemPrompt(rawPrompt: string): Promise<Agent1LostParsed> {
  const ai = getGenAI();
  const nowIso = new Date().toISOString();

  if (ai) {
    try {
      const prompt = `You are Agent 1 (Intake & Vision Agent) for VaultMatch AI.
Current timestamp: ${nowIso}.
Available venue zones: ${VENUE_ZONES.map((z) => z.name).join(", ")}.
Available categories: ${ITEM_CATEGORIES.join(", ")}.

Parse the user's natural language lost-item report into structured JSON:
"${rawPrompt}"

Return:
- category (one of the available categories)
- description (clean structured summary including brand/color/model mentioned)
- locationZone (closest matching venue zone from the list, or "Library" if unspecified)
- lostTimestampIso (ISO-8601 timestamp inferred from phrases like "around 2 PM today", "yesterday evening", etc.)
- identifyingClues (array of specific clues: brand, color, stickers, contents, scratches, last digits)`;

      const response = await generateContentSafe(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              description: { type: Type.STRING },
              locationZone: { type: Type.STRING },
              lostTimestampIso: { type: Type.STRING },
              identifyingClues: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              "category",
              "description",
              "locationZone",
              "lostTimestampIso",
              "identifyingClues",
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      const zone = getZoneDefaults(String(parsed.locationZone || "Library"));
      const validTime = Date.parse(parsed.lostTimestampIso)
        ? new Date(parsed.lostTimestampIso).toISOString()
        : nowIso;

      return {
        category: normalizeCategory(parsed.category),
        description: String(parsed.description || rawPrompt).slice(0, 300),
        locationZone: zone.name,
        lostTimestampIso: validTime,
        identifyingClues: Array.isArray(parsed.identifyingClues)
          ? parsed.identifyingClues.map(String)
          : [],
        usedFallback: false,
      };
    } catch (err) {
      console.warn("[Agent 1] Lost prompt Gemini fallback triggered:", (err as Error).message);
    }
  }

  return simulateLostPromptParsing(rawPrompt);
}

function simulateLostPromptParsing(rawPrompt: string): Agent1LostParsed {
  const lower = rawPrompt.toLowerCase();

  let category: ItemCategory = "Other";
  if (/(headphone|earbud|airpod|laptop|macbook|phone|iphone|watch|ipad|tablet|charger|sony|bose|apple)/.test(lower)) {
    category = "Electronics";
  } else if (/(id card|student id|badge|passport|license)/.test(lower)) {
    category = "ID Card";
  } else if (/(wallet|purse|cardholder|billfold)/.test(lower)) {
    category = "Wallet";
  } else if (/(book|notebook|textbook|binder|journal)/.test(lower)) {
    category = "Books";
  } else if (/(bottle|flask|umbrella|glasses|key|backpack|bag|scarf|jacket)/.test(lower)) {
    category = "Accessories";
  }

  let matchedZone = "Library";
  for (const z of VENUE_ZONES) {
    if (lower.includes(z.name.toLowerCase())) {
      matchedZone = z.name;
      break;
    }
  }
  if (lower.includes("cafe") || lower.includes("dining") || lower.includes("food")) {
    matchedZone = "Cafeteria";
  } else if (lower.includes("gym") || lower.includes("court") || lower.includes("pool")) {
    matchedZone = "Sports Complex";
  } else if (lower.includes("auditorium") || lower.includes("stage") || lower.includes("hall")) {
    matchedZone = "Main Auditorium";
  } else if (lower.includes("lot") || lower.includes("car") || lower.includes("garage")) {
    matchedZone = "Parking";
  } else if (lower.includes("lab") || lower.includes("quad") || lower.includes("engineering")) {
    matchedZone = "Engineering Quad";
  }

  // Parse simple time expressions
  const now = new Date();
  if (lower.includes("yesterday")) {
    now.setDate(now.getDate() - 1);
  }
  const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
  if (timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    const minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const ampm = timeMatch[3].toLowerCase();
    if (ampm === "pm" && hour < 12) hour += 12;
    if (ampm === "am" && hour === 12) hour = 0;
    now.setHours(hour, minute, 0, 0);
  }

  // Extract clues (colors, brands, quoted or descriptive phrases)
  const clueTokens: string[] = [];
  const knownTerms = [
    "navy", "blue", "black", "silver", "white", "red", "teal", "green", "gold", "gray", "brown",
    "sony", "bose", "apple", "macbook", "dell", "fossil", "bellroy", "hydro flask", "garmin", "samsung",
    "sticker", "scratch", "dent", "lanyard", "case", "zipper", "engraving", "wallpaper",
  ];
  for (const term of knownTerms) {
    if (lower.includes(term)) clueTokens.push(term);
  }

  return {
    category,
    description: rawPrompt.trim().slice(0, 260),
    locationZone: matchedZone,
    lostTimestampIso: now.toISOString(),
    identifyingClues: clueTokens.length > 0 ? clueTokens : [category.toLowerCase(), matchedZone.toLowerCase()],
    usedFallback: true,
  };
}

// ============================================================================
// AGENT 2: Multimodal & Spatio-Temporal Matching Agent
// ============================================================================
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function computeTemporalScore(lostAt: Date, foundAt: Date): number {
  const diffHours = (foundAt.getTime() - lostAt.getTime()) / (1000 * 60 * 60);
  if (diffHours >= -0.5 && diffHours <= 6) return 98;
  if (diffHours > 6 && diffHours <= 24) return 90;
  if (diffHours > 24 && diffHours <= 72) return 78;
  if (diffHours > 72 && diffHours <= 168) return 65;
  if (diffHours > 168) return 50;
  // Found significantly BEFORE reported lost -> impossible timeline penalty
  if (diffHours >= -3) return 45;
  return 15;
}

export function computeSpatialScore(
  lostLat: number,
  lostLon: number,
  lostZone: string,
  foundLat: number,
  foundLon: number,
  foundZone: string
): { score: number; distanceMeters: number } {
  const distanceMeters = haversineMeters(lostLat, lostLon, foundLat, foundLon);
  const sameZone = lostZone.trim().toLowerCase() === foundZone.trim().toLowerCase();

  let score = 35;
  if (distanceMeters <= 80) score = 98;
  else if (distanceMeters <= 200) score = 88;
  else if (distanceMeters <= 450) score = 74;
  else if (distanceMeters <= 900) score = 55;
  else score = 30;

  if (sameZone) score = Math.min(100, Math.max(score, 85));
  return { score, distanceMeters };
}

export async function evaluateMatch(params: {
  lost: {
    category: string;
    description: string;
    identifyingClues: string[];
    locationZone: string;
    latitude: number;
    longitude: number;
    lostTimestamp: Date;
  };
  found: {
    category: string;
    publicSummary: string;
    hiddenDetails: HiddenDetails;
    locationZone: string;
    latitude: number;
    longitude: number;
    foundTimestamp: Date;
  };
}): Promise<Agent2MatchEvaluation> {
  const temporalScore = computeTemporalScore(
    params.lost.lostTimestamp,
    params.found.foundTimestamp
  );
  const { score: spatialScore, distanceMeters } = computeSpatialScore(
    params.lost.latitude,
    params.lost.longitude,
    params.lost.locationZone,
    params.found.latitude,
    params.found.longitude,
    params.found.locationZone
  );

  // Fast category mismatch guard (unless "Other")
  const sameCategory =
    params.lost.category.toLowerCase() === params.found.category.toLowerCase() ||
    params.lost.category === "Other" ||
    params.found.category === "Other";

  let semanticScore = computeDeterministicSemanticScore(params.lost, params.found, sameCategory);
  let reasoningSummary = "";
  let usedFallback = true;

  const ai = getGenAI();
  if (ai && sameCategory) {
    try {
      const prompt = `You are Agent 2 (Multimodal & Spatio-Temporal Matching Agent) for VaultMatch AI.
Compare this LOST REPORT against this VAULT FOUND ITEM (which has private hiddenDetails).
IMPORTANT PRIVACY RULE: Your "reasoningSummary" will be shown to the user—NEVER reveal specific serial numbers, card digits, secret stickers, or exact hiddenDetails! Only state general alignment (e.g. "Strong brand, color, and category alignment in the Library zone ~120m away, recovered 2h after reported loss.").

LOST REPORT:
- Category: ${params.lost.category}
- Description: ${params.lost.description}
- Clues: ${params.lost.identifyingClues.join(", ")}
- Zone: ${params.lost.locationZone}

VAULT FOUND ITEM:
- Category: ${params.found.category}
- Public Summary: ${params.found.publicSummary}
- Private Ground Truth: ${JSON.stringify(params.found.hiddenDetails)}
- Zone: ${params.found.locationZone}
- Spatial Distance: ${distanceMeters} meters (Spatial Score: ${spatialScore}/100)
- Temporal Score: ${temporalScore}/100

Return JSON:
- semanticScore (0-100)
- reasoningSummary (1-2 privacy-safe sentences)`;

      const response = await generateContentSafe(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              semanticScore: { type: Type.INTEGER },
              reasoningSummary: { type: Type.STRING },
            },
            required: ["semanticScore", "reasoningSummary"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      if (typeof parsed.semanticScore === "number") {
        semanticScore = Math.max(0, Math.min(100, Math.round(parsed.semanticScore)));
      }
      if (parsed.reasoningSummary) {
        reasoningSummary = String(parsed.reasoningSummary);
      }
      usedFallback = false;
    } catch (err) {
      console.warn("[Agent 2] Gemini matching fallback triggered:", (err as Error).message);
    }
  }

  let matchConfidence = Math.round(
    semanticScore * 0.58 + spatialScore * 0.22 + temporalScore * 0.2
  );

  // Penalize impossible timelines or mismatched categories
  if (temporalScore <= 20) {
    matchConfidence = Math.min(matchConfidence, 38);
  }
  if (!sameCategory) {
    matchConfidence = Math.min(matchConfidence, 25);
  }

  if (!reasoningSummary) {
    const timelineNote =
      temporalScore >= 75
        ? "timeline aligns with post-loss recovery"
        : temporalScore >= 45
        ? "timeline is plausible"
        : "timeline shows item found before reported loss";
    const spaceNote =
      params.lost.locationZone.toLowerCase() === params.found.locationZone.toLowerCase()
        ? `same ${params.found.locationZone} zone (~${distanceMeters}m apart)`
        : `${distanceMeters}m from ${params.lost.locationZone} to ${params.found.locationZone}`;

    reasoningSummary =
      matchConfidence >= 65
        ? `High semantic alignment for ${params.found.category}; ${spaceNote} and ${timelineNote}.`
        : `Low-to-moderate similarity (${params.found.category}); ${spaceNote} and ${timelineNote}.`;
  }

  return {
    matchConfidence,
    semanticScore,
    temporalScore,
    spatialScore,
    reasoningSummary,
    usedFallback,
  };
}

function computeDeterministicSemanticScore(
  lost: { category: string; description: string; identifyingClues: string[] },
  found: { category: string; publicSummary: string; hiddenDetails: HiddenDetails },
  sameCategory: boolean
): number {
  if (!sameCategory) return 12;

  const lostText = `${lost.description} ${lost.identifyingClues.join(" ")}`.toLowerCase();
  const foundText = [
    found.publicSummary,
    found.hiddenDetails.brand || "",
    found.hiddenDetails.color || "",
    found.hiddenDetails.serialOrOcr || "",
    (found.hiddenDetails.distinguishingMarks || []).join(" "),
    found.hiddenDetails.wallpaperOrContents || "",
  ]
    .join(" ")
    .toLowerCase();

  const stopWords = new Set([
    "the", "and", "with", "near", "lost", "left", "around", "today", "yesterday",
    "floor", "inside", "my", "this", "that", "have", "from", "item", "found",
  ]);

  const lostTokens = Array.from(
    new Set(
      lostText
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !stopWords.has(w))
    )
  );

  let hits = 0;
  for (const token of lostTokens) {
    if (foundText.includes(token)) hits++;
  }

  // Brand match gives a strong boost
  const brand = (found.hiddenDetails.brand || "").toLowerCase();
  const brandHit = brand.length > 2 && lostText.includes(brand.split(" ")[0]);
  const color = (found.hiddenDetails.color || "").toLowerCase();
  const colorHit =
    color.length > 2 &&
    color.split(/[\s/&]+/).some((c) => c.length >= 3 && lostText.includes(c));

  let score = 45; // Base for matching category
  if (lostTokens.length > 0) {
    score += Math.min(35, Math.round((hits / Math.max(2, lostTokens.length)) * 45));
  }
  if (brandHit) score += 16;
  if (colorHit) score += 12;

  return Math.max(15, Math.min(99, score));
}

// ============================================================================
// AGENT 3: Ownership Verification Agent (The AI Gatekeeper)
// ============================================================================
export async function generateSecurityQuestions(foundItem: {
  category: string;
  publicSummary: string;
  hiddenDetails: HiddenDetails;
}): Promise<{ questions: VerificationQuestion[]; usedFallback: boolean }> {
  const ai = getGenAI();

  if (ai) {
    try {
      const prompt = `You are Agent 3 (Ownership Verification Agent / AI Gatekeeper) for VaultMatch AI.
Inspect the item's PRIVATE hiddenDetails below and generate exactly 3 specific security questions that ONLY the true owner would know.
RULES:
- NEVER reveal the answers in the question text!
- Ask concrete, verifiable questions about brand/model, color/finish, stickers/scratches/marks, serial/ID digits, or contents/wallpaper.
- Keep each question concise (1 sentence).

Category: ${foundItem.category}
Public Summary: ${foundItem.publicSummary}
Private Hidden Details: ${JSON.stringify(foundItem.hiddenDetails)}

Return JSON with array "questions" of 3 objects { "id": "q1"|"q2"|"q3", "question": "..." }.`;

      const response = await generateContentSafe(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                  },
                  required: ["id", "question"],
                },
              },
            },
            required: ["questions"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      if (Array.isArray(parsed.questions) && parsed.questions.length === 3) {
        return {
          questions: parsed.questions.map((q: { id?: string; question?: string }, idx: number) => ({
            id: q.id || `q${idx + 1}`,
            question: String(q.question || "Describe a distinguishing detail of your item."),
          })),
          usedFallback: false,
        };
      }
    } catch (err) {
      console.warn("[Agent 3] Question generation fallback triggered:", (err as Error).message);
    }
  }

  return {
    questions: buildDeterministicQuestions(foundItem),
    usedFallback: true,
  };
}

function buildDeterministicQuestions(foundItem: {
  category: string;
  hiddenDetails: HiddenDetails;
}): VerificationQuestion[] {
  const d = foundItem.hiddenDetails;
  const q1 = d.brand
    ? `What is the exact brand or maker and primary color of your ${foundItem.category.toLowerCase()}?`
    : `What is the exact color or material finish of the ${foundItem.category.toLowerCase()}?`;

  const q2 =
    d.distinguishingMarks && d.distinguishingMarks.length > 0
      ? "Describe any stickers, scratches, engravings, or distinguishing marks on it."
      : "Are there any visible wear marks, tags, or accessories attached to it?";

  const q3 = d.serialOrOcr
    ? foundItem.category === "ID Card" || foundItem.category === "Wallet"
      ? "What name, card digits, or identifier is printed on the card or inside?"
      : "What model code, engraving, wallpaper, or interior contents can you identify?"
    : d.wallpaperOrContents
    ? "Describe the lockscreen wallpaper, interior contents, or items stored inside."
    : "What specific detail inside or on the back would confirm this belongs to you?";

  return [
    { id: "q1", question: q1 },
    { id: "q2", question: q2 },
    { id: "q3", question: q3 },
  ];
}

export async function evaluateVerificationAnswers(params: {
  foundItem: {
    category: string;
    publicSummary: string;
    hiddenDetails: HiddenDetails;
  };
  questions: VerificationQuestion[];
  answers: VerificationAnswer[];
}): Promise<Agent3VerificationGrade> {
  const ai = getGenAI();

  if (ai) {
    try {
      const qaPairs = params.questions.map((q) => {
        const ans = params.answers.find((a) => a.id === q.id)?.answer || "";
        return { question: q.question, userAnswer: ans };
      });

      const prompt = `You are Agent 3 (Ownership Verification Gatekeeper) for VaultMatch AI.
Semantically evaluate the claimant's answers against the secret ground-truth hiddenDetails.
Be fair to minor typos, synonyms, and partial numbers (e.g., "navy" matches "navy blue", "4829" matches "ID ending 4829"), but strictly reject vague guesses or contradictions.
NEVER reveal the ground-truth hiddenDetails in your "aiReasoning" feedback!

Item Category: ${params.foundItem.category}
Secret Ground Truth: ${JSON.stringify(params.foundItem.hiddenDetails)}
Claimant Q&A: ${JSON.stringify(qaPairs)}

Scoring rules:
- verificationScore: integer 0-100
- decision:
  - "APPROVED" if verificationScore >= 75
  - "MANUAL_REVIEW" if verificationScore between 50 and 74
  - "REJECTED" if verificationScore < 50
- aiReasoning: 1-2 concise sentences explaining confidence without leaking secret details.`;

      const response = await generateContentSafe(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verificationScore: { type: Type.INTEGER },
              decision: { type: Type.STRING },
              aiReasoning: { type: Type.STRING },
            },
            required: ["verificationScore", "decision", "aiReasoning"],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      const score = Math.max(0, Math.min(100, Math.round(Number(parsed.verificationScore ?? 0))));
      const decision: "APPROVED" | "MANUAL_REVIEW" | "REJECTED" =
        score >= 75 ? "APPROVED" : score >= 50 ? "MANUAL_REVIEW" : "REJECTED";

      return {
        verificationScore: score,
        decision,
        aiReasoning: String(parsed.aiReasoning || "Verification evaluated by Gemini Gatekeeper."),
        usedFallback: false,
      };
    } catch (err) {
      console.warn("[Agent 3] Verification grading fallback triggered:", (err as Error).message);
    }
  }

  return simulateVerificationGrade(params.foundItem.hiddenDetails, params.answers);
}

function simulateVerificationGrade(
  hiddenDetails: HiddenDetails,
  answers: VerificationAnswer[]
): Agent3VerificationGrade {
  const truthCorpus = [
    hiddenDetails.brand || "",
    hiddenDetails.color || "",
    hiddenDetails.serialOrOcr || "",
    (hiddenDetails.distinguishingMarks || []).join(" "),
    hiddenDetails.wallpaperOrContents || "",
  ]
    .join(" ")
    .toLowerCase();

  const stopWords = new Set([
    "the", "and", "with", "for", "from", "have", "that", "this", "some", "blue", "dark",
    "inside", "front", "back", "small", "minor", "item", "card", "none", "unknown", "dont", "know",
  ]);

  const truthTokens = Array.from(
    new Set(
      truthCorpus
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    )
  );

  // Also check specific key tokens like color & brand separately
  const answerText = answers.map((a) => a.answer.toLowerCase()).join(" ");
  const answerTokens = answerText
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  let matchedSpecific = 0;
  let totalWeight = 0;

  // Check brand
  if (hiddenDetails.brand) {
    totalWeight += 30;
    const brandWords = hiddenDetails.brand.toLowerCase().split(/\s+/);
    if (brandWords.some((bw) => bw.length >= 3 && answerText.includes(bw))) {
      matchedSpecific += 30;
    }
  }

  // Check color
  if (hiddenDetails.color) {
    totalWeight += 20;
    const colorWords = hiddenDetails.color.toLowerCase().split(/[\s/&]+/);
    if (colorWords.some((cw) => cw.length >= 3 && answerText.includes(cw))) {
      matchedSpecific += 20;
    }
  }

  // Check serial / OCR digits or codes
  if (hiddenDetails.serialOrOcr) {
    totalWeight += 25;
    const ocrTokens = hiddenDetails.serialOrOcr
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !stopWords.has(t));
    const hits = ocrTokens.filter((t) => answerText.includes(t)).length;
    if (ocrTokens.length > 0 && hits > 0) {
      matchedSpecific += Math.min(25, Math.round((hits / Math.min(2, ocrTokens.length)) * 25));
    }
  }

  // Check distinguishing marks & contents
  const markCorpus = `${(hiddenDetails.distinguishingMarks || []).join(" ")} ${
    hiddenDetails.wallpaperOrContents || ""
  }`.toLowerCase();
  const markTokens = Array.from(
    new Set(
      markCorpus
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !stopWords.has(w))
    )
  );

  if (markTokens.length > 0) {
    totalWeight += 25;
    const hits = markTokens.filter((mt) =>
      answerTokens.some((at) => at.includes(mt.slice(0, 4)) || mt.includes(at))
    ).length;
    if (hits > 0) {
      matchedSpecific += Math.min(25, Math.round((hits / Math.min(3, markTokens.length)) * 25));
    }
  }

  // Fallback token overlap if truthTokens exist
  let rawScore = totalWeight > 0 ? Math.round((matchedSpecific / totalWeight) * 100) : 40;
  const generalHits = truthTokens.filter((t) => answerText.includes(t)).length;
  if (generalHits >= 4 && rawScore < 75) {
    rawScore = Math.min(88, rawScore + 15);
  }

  const verificationScore = Math.max(10, Math.min(98, rawScore));
  const decision: "APPROVED" | "MANUAL_REVIEW" | "REJECTED" =
    verificationScore >= 75
      ? "APPROVED"
      : verificationScore >= 50
      ? "MANUAL_REVIEW"
      : "REJECTED";

  const aiReasoning =
    decision === "APPROVED"
      ? "Answers strongly match the vault item's confidential brand, markings, and identifying details."
      : decision === "MANUAL_REVIEW"
      ? "Partial match detected on general attributes, but specific distinguishing identifiers need Security Desk review."
      : "Provided answers did not sufficiently align with the confidential attributes recorded in the vault.";

  return {
    verificationScore,
    decision,
    aiReasoning,
    usedFallback: true,
  };
}

// ============================================================================
// Helpers
// ============================================================================
function normalizeCategory(input?: string): ItemCategory {
  if (!input) return "Other";
  const found = ITEM_CATEGORIES.find(
    (c) => c.toLowerCase() === input.trim().toLowerCase()
  );
  return found || "Other";
}

function extractBrand(text: string, candidates: string[], fallback: string): string {
  for (const b of candidates) {
    if (text.includes(b.toLowerCase())) return b;
  }
  return fallback;
}

function extractColor(text: string, fallback: string): string {
  const colors = [
    "Navy Blue", "Space Gray", "Matte Black", "Black", "Silver",
    "White", "Red", "Teal", "Blue", "Brown", "Gold", "Green",
  ];
  for (const c of colors) {
    if (text.includes(c.toLowerCase())) return c;
  }
  return fallback;
}

function extractNumberOrDefault(text: string, fallback: string): string {
  const match = text.match(/\b\d{4}\b/);
  return match ? `ID ending ${match[0]}` : fallback;
}
