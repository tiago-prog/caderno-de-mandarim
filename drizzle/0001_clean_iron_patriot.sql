ALTER TABLE `pendingCaptures` DROP FOREIGN KEY `pendingCaptures_userId_users_id_fk`;
--> statement-breakpoint
ALTER TABLE `reviews` DROP FOREIGN KEY `reviews_userId_users_id_fk`;
--> statement-breakpoint
ALTER TABLE `reviews` DROP FOREIGN KEY `reviews_wordId_words_id_fk`;
--> statement-breakpoint
ALTER TABLE `texts` DROP FOREIGN KEY `texts_userId_users_id_fk`;
--> statement-breakpoint
ALTER TABLE `words` DROP FOREIGN KEY `words_userId_users_id_fk`;
--> statement-breakpoint
ALTER TABLE `reviews` MODIFY COLUMN `rating` varchar(16) NOT NULL;--> statement-breakpoint
ALTER TABLE `texts` MODIFY COLUMN `tags` text NOT NULL;--> statement-breakpoint
ALTER TABLE `texts` MODIFY COLUMN `readingStatus` varchar(16) NOT NULL DEFAULT 'not-started';--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `firstRunDone` int NOT NULL;--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `firstRunDone` int NOT NULL DEFAULT 0;--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `pinyinVisible` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `words` MODIFY COLUMN `tags` text NOT NULL;