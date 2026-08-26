import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function linkGoogleIdentity(profile: {
  subject: string;
  email: string;
  name: string | null;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");

  const googleOpenId = `google:${profile.subject}`;
  const now = new Date();
  const byGoogleSubject = await db.select().from(users).where(eq(users.googleSubject, profile.subject)).limit(1);
  const existingGoogleUser = byGoogleSubject[0];

  if (existingGoogleUser) {
    await db.update(users).set({
      openId: googleOpenId,
      email: profile.email,
      name: profile.name,
      loginMethod: "google",
      lastSignedIn: now,
    }).where(eq(users.id, existingGoogleUser.id));
    return { openId: googleOpenId, name: profile.name ?? existingGoogleUser.name ?? "" };
  }

  const sameEmailUsers = await db.select().from(users).where(eq(users.email, profile.email)).limit(2);
  if (sameEmailUsers.length > 1) {
    throw new Error("Ambiguous existing account for this verified Google email");
  }

  const existingEmailUser = sameEmailUsers[0];
  if (existingEmailUser) {
    await db.update(users).set({
      openId: googleOpenId,
      googleSubject: profile.subject,
      email: profile.email,
      name: profile.name,
      loginMethod: "google",
      lastSignedIn: now,
    }).where(eq(users.id, existingEmailUser.id));
    return { openId: googleOpenId, name: profile.name ?? existingEmailUser.name ?? "" };
  }

  await db.insert(users).values({
    openId: googleOpenId,
    googleSubject: profile.subject,
    email: profile.email,
    name: profile.name,
    loginMethod: "google",
    lastSignedIn: now,
  });
  return { openId: googleOpenId, name: profile.name ?? "" };
}

// TODO: add feature queries here as your schema grows.
