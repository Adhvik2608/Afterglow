import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core"
export const rooms = sqliteTable('vesper_rooms', {
  code:text('code').primaryKey(),
  expires:integer('expires').notNull(),
  settings:text('settings').notNull(),
  hostKey:text('h_key').notNull(),
  guestKey:text('g_key'),
  hostTime:integer('h_seen').notNull(),
  guestTime:integer('g_seen'),
  hostFrame:text('h_frame'),
  guestFrame:text('g_frame'),
  hostSdp:text('h_sdp'),
  guestSdp:text('g_sdp'),
},table=>[index("vesper_rooms_expiry").on(table.expires)])
export const backups = sqliteTable('vesper_backups', {
  handle:text('handle').primaryKey(),
  payload:text('payload').notNull(),
  updated:integer('updated').notNull()
})
