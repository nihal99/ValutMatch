import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { db } from "./db.js";
import { users, foundItems, lostReports } from "../shared/schema.js";
import { count, eq } from "drizzle-orm";
import { getZoneDefaults } from "../shared/types.js";
import { runMatchingForLostReport } from "./services/matching.js";
import { UPLOADS_DIR } from "./middleware/upload.js";
import { fileURLToPath } from "url";

/**
 * Generates a simple valid RGB PNG buffer without native dependencies
 * so seeded items have real previewable assets on disk (zero 404s).
 */
function createSolidGradientPng(
  width: number,
  height: number,
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0; // filter none
    const t = y / Math.max(1, height - 1);
    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 3;
      const u = x / Math.max(1, width - 1);
      const blend = (t + u) * 0.5;
      raw[idx] = Math.round(r1 + (r2 - r1) * blend);
      raw[idx + 1] = Math.round(g1 + (g2 - g1) * blend);
      raw[idx + 2] = Math.round(b1 + (b2 - b1) * blend);
    }
  }

  function crc32(buf: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, "ascii");
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function ensureSeedAsset(
  filename: string,
  colors: [number, number, number, number, number, number]
): string {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    const png = createSolidGradientPng(160, 120, ...colors);
    fs.writeFileSync(fullPath, png);
  }
  return `/uploads/${filename}`;
}

export async function runSeed(): Promise<void> {
  const existingUsers = await db.select({ value: count() }).from(users);
  if ((existingUsers[0]?.value ?? 0) > 0) {
    return;
  }

  console.log("[Seed] Initializing VaultMatch AI demo accounts & vault items...");

  const studentHash = await bcrypt.hash("Demo@123", 10);
  const adminHash = await bcrypt.hash("Admin@123", 10);
  const finderHash = await bcrypt.hash("Finder@123", 10);

  const [studentUser] = await db
    .insert(users)
    .values({
      email: "student@demo.com",
      passwordHash: studentHash,
      displayName: "Alex Mercer",
      role: "user",
      karmaPoints: 100,
    })
    .returning();

  await db
    .insert(users)
    .values({
      email: "admin@demo.com",
      passwordHash: adminHash,
      displayName: "Chief Security Officer",
      role: "admin",
      karmaPoints: 250,
    })
    .returning();

  const [finderUser] = await db
    .insert(users)
    .values({
      email: "finder@demo.com",
      passwordHash: finderHash,
      displayName: "Campus Good Samaritan",
      role: "user",
      karmaPoints: 150,
    })
    .returning();

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);

  const bottleAsset = ensureSeedAsset("seed-bottle.png", [6, 182, 212, 15, 23, 42]);
  const headphonesAsset = ensureSeedAsset("seed-headphones.png", [99, 102, 241, 15, 23, 42]);
  const laptopAsset = ensureSeedAsset("seed-laptop.png", [148, 163, 184, 30, 41, 59]);

  const seedFoundItems = [
    {
      reporterId: finderUser.id,
      category: "Electronics",
      publicSummary: "Wireless Over-Ear Noise-Cancelling Headphones",
      hiddenDetails: {
        brand: "Sony",
        color: "Navy Blue",
        serialOrOcr: "Model WH-1000XM5",
        distinguishingMarks: [
          "Small geometric triangle sticker on left earcup",
          "Matte zippered carrying case",
        ],
        wallpaperOrContents: "Coiled black USB-C charging cable tucked inside pouch",
        securityHints: ["Brand & color", "Sticker on earcup", "Cable inside case"],
      },
      sensitivityLevel: "HIGH" as const,
      rawImageUrl: headphonesAsset,
      locationZone: "Library",
      latitude: getZoneDefaults("Library").latitude + 0.0002,
      longitude: getZoneDefaults("Library").longitude - 0.0001,
      foundTimestamp: hoursAgo(2),
      status: "IN_VAULT" as const,
      sourceChannel: "WEB" as const,
    },
    {
      reporterId: finderUser.id,
      category: "ID Card",
      publicSummary: "Laminated Student Identification Card",
      hiddenDetails: {
        brand: "Campus Registrar",
        color: "Blue & White",
        serialOrOcr: "Alex Mercer — ID ending 4829",
        distinguishingMarks: ["Clear plastic vertical sleeve", "Silver metal lanyard clip"],
        wallpaperOrContents: "Computer Science Department badge seal",
        securityHints: ["Name on ID", "Last 4 digits", "Lanyard color/sleeve"],
      },
      sensitivityLevel: "HIGH" as const,
      rawImageUrl: null,
      locationZone: "Cafeteria",
      latitude: getZoneDefaults("Cafeteria").latitude - 0.00015,
      longitude: getZoneDefaults("Cafeteria").longitude + 0.0001,
      foundTimestamp: hoursAgo(4),
      status: "IN_VAULT" as const,
      sourceChannel: "TELEGRAM_BOT" as const,
    },
    {
      reporterId: finderUser.id,
      category: "Wallet",
      publicSummary: "Compact Dark Bifold Leather Wallet",
      hiddenDetails: {
        brand: "Fossil",
        color: "Black",
        serialOrOcr: "Metro transit pass ending 9104",
        distinguishingMarks: ["Visible scuff on bottom fold", "Silver zipper coin pocket"],
        wallpaperOrContents: "Contains transit card and library barcode card",
        securityHints: ["Brand name", "Transit card last 4 digits", "Zipper or scuff detail"],
      },
      sensitivityLevel: "HIGH" as const,
      rawImageUrl: null,
      locationZone: "Main Auditorium",
      latitude: getZoneDefaults("Main Auditorium").latitude + 0.0001,
      longitude: getZoneDefaults("Main Auditorium").longitude + 0.0002,
      foundTimestamp: hoursAgo(6),
      status: "IN_VAULT" as const,
      sourceChannel: "WEB" as const,
    },
    {
      reporterId: finderUser.id,
      category: "Electronics",
      publicSummary: "Metallic 13-Inch Portable Laptop",
      hiddenDetails: {
        brand: "Apple MacBook Air M2",
        color: "Silver",
        serialOrOcr: "Asset tag ending C88",
        distinguishingMarks: ["Subtle corner dent near hinge", "Circular NASA sticker on lid"],
        wallpaperOrContents: "Mountain night-sky lockscreen wallpaper",
        securityHints: ["Brand/model", "Lid sticker", "Lockscreen wallpaper"],
      },
      sensitivityLevel: "HIGH" as const,
      rawImageUrl: laptopAsset,
      locationZone: "Engineering Quad",
      latitude: getZoneDefaults("Engineering Quad").latitude - 0.0001,
      longitude: getZoneDefaults("Engineering Quad").longitude - 0.00015,
      foundTimestamp: hoursAgo(3),
      status: "IN_VAULT" as const,
      sourceChannel: "WEB" as const,
    },
    {
      reporterId: studentUser.id,
      category: "Accessories",
      publicSummary: "Insulated Stainless Steel Water Bottle",
      hiddenDetails: {
        brand: "Hydro Flask",
        color: "Teal",
        serialOrOcr: "32oz wide-mouth",
        distinguishingMarks: ["Yosemite National Park sticker", "Minor dent on base rim"],
        wallpaperOrContents: "Black loop straw cap",
        securityHints: ["Brand & color", "Sticker design", "Cap type"],
      },
      sensitivityLevel: "STANDARD" as const,
      rawImageUrl: bottleAsset,
      locationZone: "Sports Complex",
      latitude: getZoneDefaults("Sports Complex").latitude + 0.00015,
      longitude: getZoneDefaults("Sports Complex").longitude - 0.0001,
      foundTimestamp: hoursAgo(8),
      status: "IN_VAULT" as const,
      sourceChannel: "WHATSAPP_BOT" as const,
    },
    {
      reporterId: finderUser.id,
      category: "Electronics",
      publicSummary: "Digital GPS Fitness Smart Watch",
      hiddenDetails: {
        brand: "Garmin Forerunner",
        color: "Matte Black",
        serialOrOcr: "Engraved initials J.K. on backplate",
        distinguishingMarks: ["Perforated black silicone sport band", "Tiny bezel scratch at 12 o'clock"],
        wallpaperOrContents: "Digital pace & heart-rate watchface",
        securityHints: ["Brand", "Strap style", "Engraving on back"],
      },
      sensitivityLevel: "HIGH" as const,
      rawImageUrl: null,
      locationZone: "Parking",
      latitude: getZoneDefaults("Parking").latitude - 0.0002,
      longitude: getZoneDefaults("Parking").longitude + 0.00015,
      foundTimestamp: hoursAgo(10),
      status: "IN_VAULT" as const,
      sourceChannel: "WEB" as const,
    },
  ];

  for (const item of seedFoundItems) {
    const [existing] = await db
      .select({ id: foundItems.id })
      .from(foundItems)
      .where(eq(foundItems.publicSummary, item.publicSummary))
      .limit(1);

    if (!existing) {
      await db.insert(foundItems).values(item);
    }
  }

  const seedLostReports = [
    {
      userId: studentUser.id,
      rawPrompt:
        "I left my navy blue Sony headphones on the 2nd floor of the Library around 4 hours ago; it has a geometric sticker on the left earcup.",
      category: "Electronics",
      description: "Navy blue Sony wireless headphones with geometric sticker and carrying case",
      identifyingClues: ["sony", "navy", "blue", "headphones", "sticker", "earcup"],
      locationZone: "Library",
      latitude: getZoneDefaults("Library").latitude,
      longitude: getZoneDefaults("Library").longitude,
      lostTimestamp: hoursAgo(4),
      status: "ACTIVE" as const,
    },
    {
      userId: studentUser.id,
      rawPrompt:
        "Dropped my black Fossil leather wallet near the Main Auditorium entrance earlier today; it has a transit pass ending in 9104.",
      category: "Wallet",
      description: "Black Fossil leather bifold wallet with transit pass 9104",
      identifyingClues: ["fossil", "black", "wallet", "9104", "zipper"],
      locationZone: "Main Auditorium",
      latitude: getZoneDefaults("Main Auditorium").latitude,
      longitude: getZoneDefaults("Main Auditorium").longitude,
      lostTimestamp: hoursAgo(7),
      status: "ACTIVE" as const,
    },
    {
      userId: studentUser.id,
      rawPrompt:
        "Lost my silver Apple MacBook Air at the Engineering Quad study tables, has a NASA sticker on the lid.",
      category: "Electronics",
      description: "Silver Apple MacBook Air laptop with NASA sticker",
      identifyingClues: ["apple", "macbook", "silver", "nasa", "sticker"],
      locationZone: "Engineering Quad",
      latitude: getZoneDefaults("Engineering Quad").latitude,
      longitude: getZoneDefaults("Engineering Quad").longitude,
      lostTimestamp: hoursAgo(5),
      status: "ACTIVE" as const,
    },
  ];

  for (const report of seedLostReports) {
    const [created] = await db.insert(lostReports).values(report).returning();
    await runMatchingForLostReport(created.id);
  }

  console.log("[Seed] Seeded 3 accounts, 6 Vault items, and 3 Lost reports with AI matches.");
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  runSeed()
    .then(() => {
      console.log("[Seed] Done.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("[Seed] Error:", err);
      process.exit(1);
    });
}
