CREATE TABLE `hskLexicalCandidates` (
	`id` varchar(128) NOT NULL,
	`hskEntryId` varchar(64) NOT NULL,
	`surface` varchar(64) NOT NULL,
	`traditional` varchar(64) NOT NULL,
	`pinyin` varchar(256) NOT NULL,
	`pinyinNumbered` varchar(256) NOT NULL,
	`meaningsEn` mediumtext NOT NULL,
	`meaningsPtBr` mediumtext NOT NULL,
	`partOfSpeechPtBr` text NOT NULL,
	`labels` text NOT NULL,
	`sourceName` varchar(64) NOT NULL,
	`frequencyRank` int,
	`hskFirstLevel` int NOT NULL,
	`preferred` int NOT NULL DEFAULT 0,
	`importedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hskLexicalCandidates_id` PRIMARY KEY(`id`),
	CONSTRAINT `hsk_lexical_source_pinyin_uq` UNIQUE(`hskEntryId`,`sourceName`,`pinyinNumbered`)
);
--> statement-breakpoint
CREATE TABLE `lexicalSentenceCaches` (
	`id` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`hskVersion` varchar(16) NOT NULL,
	`resolverVersion` varchar(32) NOT NULL,
	`sentenceHash` varchar(64) NOT NULL,
	`tokensJson` mediumtext NOT NULL,
	`usedAiFallback` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lexicalSentenceCaches_id` PRIMARY KEY(`id`),
	CONSTRAINT `lexical_cache_user_sentence_uq` UNIQUE(`userId`,`hskVersion`,`resolverVersion`,`sentenceHash`)
);
--> statement-breakpoint
ALTER TABLE `words` ADD `dictionarySenseId` varchar(128);--> statement-breakpoint
ALTER TABLE `words` ADD `dictionaryPinyin` varchar(512);--> statement-breakpoint
ALTER TABLE `words` ADD `dictionaryConfidence` varchar(16);--> statement-breakpoint
ALTER TABLE `lexicalSentenceCaches` ADD CONSTRAINT `lexicalSentenceCaches_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `hsk_lexical_surface_idx` ON `hskLexicalCandidates` (`surface`);--> statement-breakpoint
CREATE INDEX `hsk_lexical_hsk_entry_idx` ON `hskLexicalCandidates` (`hskEntryId`);