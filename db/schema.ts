import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const workspaces=sqliteTable('workspaces',{owner:text('owner').primaryKey(),payload:text('payload').notNull(),version:integer('version').notNull().default(0),updatedAt:text('updated_at').notNull()});
export const documents=sqliteTable('documents',{id:text('id').primaryKey(),owner:text('owner').notNull(),courseId:text('course_id').notNull(),title:text('title').notNull(),pages:text('pages').notNull(),fileKey:text('file_key'),mime:text('mime').notNull(),createdAt:text('created_at').notNull()});
export const usage=sqliteTable('usage',{id:text('id').primaryKey(),owner:text('owner').notNull(),month:text('month').notNull(),createdAt:text('created_at').notNull()});
export const notifications=sqliteTable('notifications',{id:text('id').primaryKey(),owner:text('owner').notNull(),date:text('date').notNull(),body:text('body').notNull(),status:text('status').notNull(),createdAt:text('created_at').notNull()});
