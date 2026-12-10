import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { db } from "../db.js";
import { users } from "../../shared/schema.js";
import { eq } from "drizzle-orm";
import type { UserDTO } from "../../shared/types.js";

const JWT_COOKIE_NAME = "vaultmatch_token";

function getJwtSecret(): string {
  return process.env.JWT_SECRET || "vaultmatch_fallback_dev_secret_do_not_use_in_prod";
}

export interface AuthPayload {
  userId: number;
  role: "user" | "admin";
}

declare global {
  namespace Express {
    interface Request {
      user?: UserDTO;
    }
  }
}

export function signAuthToken(payload: AuthPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(JWT_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(JWT_COOKIE_NAME, { path: "/" });
}

async function resolveUserFromRequest(req: Request): Promise<UserDTO | undefined> {
  const token = req.cookies?.[JWT_COOKIE_NAME];
  if (!token || typeof token !== "string") return undefined;

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthPayload;
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        karmaPoints: users.karmaPoints,
      })
      .from(users)
      .where(eq(users.id, decoded.userId))
      .limit(1);
    return user;
  } catch {
    return undefined;
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  req.user = await resolveUserFromRequest(req);
  next();
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = await resolveUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  req.user = user;
  next();
}

export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = await resolveUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (user.role !== "admin") {
    res.status(403).json({ error: "Security Desk admin privileges required." });
    return;
  }
  req.user = user;
  next();
}
