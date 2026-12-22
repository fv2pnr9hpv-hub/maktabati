import { pgTable, text, timestamp, boolean, integer, primaryKey, date } from 'drizzle-orm/pg-core'

// Better Auth tables: column names are camelCase to match Better Auth's defaults.

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('emailVerified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expiresAt').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  ipAddress: text('ipAddress'),
  userAgent: text('userAgent'),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
})

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('accountId').notNull(),
  providerId: text('providerId').notNull(),
  userId: text('userId')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('accessToken'),
  refreshToken: text('refreshToken'),
  idToken: text('idToken'),
  accessTokenExpiresAt: timestamp('accessTokenExpiresAt'),
  refreshTokenExpiresAt: timestamp('refreshTokenExpiresAt'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expiresAt').notNull(),
  createdAt: timestamp('createdAt').defaultNow(),
  updatedAt: timestamp('updatedAt').defaultNow(),
})

export const books = pgTable('books', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  title: text('title').notNull(),
  author: text('author').notNull().default(''),
  isbn: text('isbn').notNull().default(''),
  publisher: text('publisher').notNull().default(''),
  language: text('language').notNull().default('ar'),
  genre: text('genre').notNull().default(''),
  shelf: text('shelf').notNull().default('library'),
  status: text('status').notNull().default('owned'),
  priority: text('priority').notNull().default('medium'),
  readThisYear: boolean('readThisYear').notNull().default(false),
  readYear: integer('readYear'),
  rating: integer('rating'),
  coverUrl: text('coverUrl'),
  createdAt: timestamp('createdAt').notNull().defaultNow(),
})

export const userSettings = pgTable('user_settings', {
  userId: text('userId')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  lastBackupAt: timestamp('lastBackupAt'),
  aiScansUsed: integer('aiScansUsed').notNull().default(0),
  aiScansDay: date('aiScansDay', { mode: 'string' }),
  updatedAt: timestamp('updatedAt').notNull().defaultNow(),
})

export const readingGoals = pgTable(
  'reading_goals',
  {
    userId: text('userId')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    year: integer('year').notNull(),
    target: integer('target').notNull(),
    readBefore: integer('readBefore').notNull().default(0),
    updatedAt: timestamp('updatedAt').notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.year] })],
)
