CREATE TABLE `vesper_rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`settings` text NOT NULL,
	`h_key` text NOT NULL,
	`g_key` text,
	`h_seen` integer NOT NULL,
	`g_seen` integer,
	`h_frame` text,
	`g_frame` text,
	`h_sdp` text,
	`g_sdp` text
);
--> statement-breakpoint
CREATE INDEX `vesper_rooms_expiry` ON `vesper_rooms` (`expires`);