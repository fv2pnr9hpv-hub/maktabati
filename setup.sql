-- Maktabati database setup. Paste all of this into the Neon SQL Editor and click Run once.

CREATE TABLE IF NOT EXISTS "user" (
  "id" text PRIMARY KEY,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  "image" text,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "session" (
  "id" text PRIMARY KEY,
  "expiresAt" timestamp NOT NULL,
  "token" text NOT NULL UNIQUE,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "account" (
  "id" text PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamp,
  "refreshTokenExpiresAt" timestamp,
  "scope" text,
  "password" text,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "verification" (
  "id" text PRIMARY KEY,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expiresAt" timestamp NOT NULL,
  "createdAt" timestamp DEFAULT now(),
  "updatedAt" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "books" (
  "id" text PRIMARY KEY,
  "userId" text NOT NULL,
  "title" text NOT NULL,
  "author" text NOT NULL DEFAULT '',
  "isbn" text NOT NULL DEFAULT '',
  "publisher" text NOT NULL DEFAULT '',
  "language" text NOT NULL DEFAULT 'ar',
  "genre" text NOT NULL DEFAULT '',
  "shelf" text NOT NULL DEFAULT 'library',
  "status" text NOT NULL DEFAULT 'owned',
  "priority" text NOT NULL DEFAULT 'medium',
  "readThisYear" boolean NOT NULL DEFAULT false,
  "readYear" integer,
  "rating" integer,
  "coverUrl" text,
  "createdAt" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "books_userId_idx" ON "books" ("userId");

CREATE TABLE IF NOT EXISTS "user_settings" (
  "userId" text PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
  "lastBackupAt" timestamp,
  "aiScansUsed" integer NOT NULL DEFAULT 0,
  "aiScansDay" date,
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "reading_goals" (
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "year" integer NOT NULL,
  "target" integer NOT NULL,
  "readBefore" integer NOT NULL DEFAULT 0,
  "updatedAt" timestamp NOT NULL DEFAULT now(),
  PRIMARY KEY ("userId", "year")
);
