CREATE TABLE `userBadges` (
	`id` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`badgeKey` varchar(32) NOT NULL,
	`threshold` int NOT NULL,
	`achievedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `userBadges_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_badges_user_key_uq` UNIQUE(`userId`,`badgeKey`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `profileHandle` varchar(32);--> statement-breakpoint
ALTER TABLE `users` ADD `profileVisibility` enum('private','searchable','friends') DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `profileStatsVisible` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_profileHandle_unique` UNIQUE(`profileHandle`);--> statement-breakpoint
ALTER TABLE `userBadges` ADD CONSTRAINT `userBadges_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `user_badges_user_idx` ON `userBadges` (`userId`);