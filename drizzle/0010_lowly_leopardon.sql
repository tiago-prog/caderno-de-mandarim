CREATE TABLE `socialConnections` (
	`id` varchar(64) NOT NULL,
	`requesterId` int NOT NULL,
	`recipientId` int NOT NULL,
	`status` enum('pending','accepted','blocked') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `socialConnections_id` PRIMARY KEY(`id`),
	CONSTRAINT `social_connections_pair_uq` UNIQUE(`requesterId`,`recipientId`)
);
--> statement-breakpoint
CREATE TABLE `textShares` (
	`id` varchar(64) NOT NULL,
	`textId` varchar(64) NOT NULL,
	`ownerId` int NOT NULL,
	`recipientId` int NOT NULL,
	`status` enum('pending','accepted','revoked') NOT NULL DEFAULT 'pending',
	`allowCopy` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`acceptedAt` timestamp,
	CONSTRAINT `textShares_id` PRIMARY KEY(`id`),
	CONSTRAINT `text_shares_pair_uq` UNIQUE(`textId`,`recipientId`)
);
--> statement-breakpoint
ALTER TABLE `socialConnections` ADD CONSTRAINT `socialConnections_requesterId_users_id_fk` FOREIGN KEY (`requesterId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `socialConnections` ADD CONSTRAINT `socialConnections_recipientId_users_id_fk` FOREIGN KEY (`recipientId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `textShares` ADD CONSTRAINT `textShares_textId_texts_id_fk` FOREIGN KEY (`textId`) REFERENCES `texts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `textShares` ADD CONSTRAINT `textShares_ownerId_users_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `textShares` ADD CONSTRAINT `textShares_recipientId_users_id_fk` FOREIGN KEY (`recipientId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `social_connections_recipient_idx` ON `socialConnections` (`recipientId`,`status`);--> statement-breakpoint
CREATE INDEX `social_connections_requester_idx` ON `socialConnections` (`requesterId`,`status`);--> statement-breakpoint
CREATE INDEX `text_shares_recipient_idx` ON `textShares` (`recipientId`,`status`);--> statement-breakpoint
CREATE INDEX `text_shares_owner_idx` ON `textShares` (`ownerId`,`status`);