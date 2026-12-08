CREATE TABLE `images` (
	`id` text PRIMARY KEY NOT NULL,
	`subject_id` text NOT NULL,
	`note_id` text,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`created_at` integer NOT NULL,
	`deleted_at` integer,
	`delete_batch_id` text,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`note_id`) REFERENCES `notes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `images_note_idx` ON `images` (`note_id`);