CREATE TABLE `hskDictionaryEntries` (
	`id` varchar(64) NOT NULL,
	`simplified` varchar(64) NOT NULL,
	`traditional` varchar(64) NOT NULL,
	`pinyin` varchar(256) NOT NULL,
	`pinyinNumbered` varchar(256) NOT NULL,
	`meaningsEn` mediumtext NOT NULL,
	`hskVersion` varchar(16) NOT NULL,
	`hskFirstLevel` int NOT NULL,
	`sourceEntry` mediumtext NOT NULL,
	`ptBrLayer` mediumtext NOT NULL,
	`importedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hskDictionaryEntries_id` PRIMARY KEY(`id`),
	CONSTRAINT `hsk_dictionary_simplified_uq` UNIQUE(`simplified`,`hskVersion`)
);
--> statement-breakpoint
ALTER TABLE `words` ADD `dictionaryEntryId` varchar(64);--> statement-breakpoint
ALTER TABLE `words` ADD `dictionaryHskVersion` varchar(16);--> statement-breakpoint
ALTER TABLE `words` ADD `dictionaryHskLevel` int;--> statement-breakpoint
ALTER TABLE `words` ADD `sourceTextId` varchar(64);--> statement-breakpoint
ALTER TABLE `words` ADD `sourceTextTitle` varchar(256) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `words` ADD `sourceSentence` text;--> statement-breakpoint
UPDATE `words` SET `sourceSentence` = '' WHERE `sourceSentence` IS NULL;--> statement-breakpoint
ALTER TABLE `words` MODIFY `sourceSentence` text NOT NULL;--> statement-breakpoint
CREATE INDEX `hsk_dictionary_traditional_idx` ON `hskDictionaryEntries` (`traditional`,`hskVersion`);--> statement-breakpoint
CREATE INDEX `hsk_dictionary_level_idx` ON `hskDictionaryEntries` (`hskVersion`,`hskFirstLevel`);
