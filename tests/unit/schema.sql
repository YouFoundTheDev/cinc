CREATE TABLE IF NOT EXISTS `app_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE IF NOT EXISTS `audit_log` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ts` text NOT NULL,
	`actor` text NOT NULL,
	`role` text NOT NULL,
	`action` text NOT NULL,
	`subject` text,
	`purpose` text NOT NULL,
	`data` text,
	`prev_hash` text NOT NULL,
	`hash` text NOT NULL
);
CREATE TABLE IF NOT EXISTS `calls` (
	`id` text PRIMARY KEY NOT NULL,
	`referral_id` text NOT NULL,
	`patient_id` text NOT NULL,
	`mode` text NOT NULL,
	`status` text NOT NULL,
	`conversation_id` text,
	`started_at` text NOT NULL,
	`ended_at` text,
	`transcript` text,
	`summary` text,
	`outcome` text,
	FOREIGN KEY (`referral_id`) REFERENCES `referrals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE IF NOT EXISTS `events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`referral_id` text,
	`patient_id` text NOT NULL,
	`type` text NOT NULL,
	`at` text NOT NULL,
	`actor` text NOT NULL,
	`title` text NOT NULL,
	`detail` text,
	`payload` text,
	FOREIGN KEY (`referral_id`) REFERENCES `referrals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE INDEX IF NOT EXISTS `events_referral_idx` ON `events` (`referral_id`);
CREATE INDEX IF NOT EXISTS `events_patient_idx` ON `events` (`patient_id`);
CREATE TABLE IF NOT EXISTS `hl7_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`referral_id` text,
	`message_type` text NOT NULL,
	`raw` text NOT NULL,
	`received_at` text NOT NULL,
	`valid` integer NOT NULL,
	`errors` text,
	`fhir_bundle` text,
	`links` text,
	`summary` text,
	`status` text NOT NULL,
	`validated_by` text,
	`validated_at` text,
	FOREIGN KEY (`referral_id`) REFERENCES `referrals`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE TABLE IF NOT EXISTS `patients` (
	`id` text PRIMARY KEY NOT NULL,
	`last_name` text NOT NULL,
	`first_name` text NOT NULL,
	`cnp` text NOT NULL,
	`sex` text NOT NULL,
	`birth_date` text NOT NULL,
	`phone` text NOT NULL,
	`city` text NOT NULL,
	`medications` text NOT NULL,
	`conditions` text NOT NULL
);
CREATE TABLE IF NOT EXISTS `referrals` (
	`id` text PRIMARY KEY NOT NULL,
	`patient_id` text NOT NULL,
	`specialty` text NOT NULL,
	`priority` text NOT NULL,
	`reason` text NOT NULL,
	`issued_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`status` text NOT NULL,
	`scheduled_at` text,
	`scheduled_place` text,
	`performed_at` text,
	`letter_received_at` text,
	`barrier` text,
	`barrier_note` text,
	`escalated` integer DEFAULT false NOT NULL,
	`blocked_reason` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE no action
);
CREATE INDEX IF NOT EXISTS `referrals_patient_idx` ON `referrals` (`patient_id`);
CREATE INDEX IF NOT EXISTS `referrals_status_idx` ON `referrals` (`status`);
CREATE TABLE IF NOT EXISTS `slots` (
	`id` text PRIMARY KEY NOT NULL,
	`specialty` text NOT NULL,
	`place` text NOT NULL,
	`doctor` text NOT NULL,
	`starts_at` text NOT NULL,
	`booked_by_referral_id` text
);
CREATE INDEX IF NOT EXISTS `slots_specialty_idx` ON `slots` (`specialty`,`starts_at`);
CREATE TABLE IF NOT EXISTS `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`display_name` text NOT NULL,
	`role` text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS `users_username_unique` ON `users` (`username`);
