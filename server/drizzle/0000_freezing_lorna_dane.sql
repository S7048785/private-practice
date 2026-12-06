CREATE TABLE `practice_answer_log` (
	`id` text PRIMARY KEY NOT NULL,
	`practice_record_id` text NOT NULL,
	`question_id` text NOT NULL,
	`answer_json` text,
	`is_correct` integer NOT NULL,
	`question_snapshot_json` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`practice_record_id`) REFERENCES `practice_record`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `answer_log_record_idx` ON `practice_answer_log` (`practice_record_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `answer_log_question_idx` ON `practice_answer_log` (`question_id`);--> statement-breakpoint
CREATE TABLE `practice_record` (
	`id` text PRIMARY KEY NOT NULL,
	`public_id` text NOT NULL,
	`name` text,
	`total_count` integer DEFAULT 0 NOT NULL,
	`correct_count` integer DEFAULT 0 NOT NULL,
	`error_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `practice_record_public_id_unique` ON `practice_record` (`public_id`);--> statement-breakpoint
CREATE INDEX `practice_record_created_idx` ON `practice_record` (`created_at`);--> statement-breakpoint
CREATE TABLE `question` (
	`id` text PRIMARY KEY NOT NULL,
	`bank_id` text NOT NULL,
	`type` text NOT NULL,
	`stem` text NOT NULL,
	`options_json` text NOT NULL,
	`answer_json` text NOT NULL,
	`analysis` text,
	`tags_json` text,
	`familiarity` integer DEFAULT 0 NOT NULL,
	`review_count` integer DEFAULT 0 NOT NULL,
	`starred` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`bank_id`) REFERENCES `question_bank`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `question_bank_idx` ON `question` (`bank_id`);--> statement-breakpoint
CREATE INDEX `question_created_idx` ON `question` (`created_at`);--> statement-breakpoint
CREATE INDEX `question_starred_idx` ON `question` (`starred`);--> statement-breakpoint
CREATE INDEX `question_familiarity_idx` ON `question` (`familiarity`);--> statement-breakpoint
CREATE TABLE `question_bank` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`desc` text,
	`question_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `question_sheet` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`desc` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `question_sheet_item` (
	`id` text PRIMARY KEY NOT NULL,
	`sheet_id` text NOT NULL,
	`question_id` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`sheet_id`) REFERENCES `question_sheet`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_id`) REFERENCES `question`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sheet_item_uniq_idx` ON `question_sheet_item` (`sheet_id`,`question_id`);--> statement-breakpoint
CREATE INDEX `sheet_item_order_idx` ON `question_sheet_item` (`sheet_id`,`sort_order`);