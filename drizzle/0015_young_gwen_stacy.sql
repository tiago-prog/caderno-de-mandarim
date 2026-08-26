CREATE TABLE `lexicalEditorialTranslations` (
	`id` varchar(64) NOT NULL,
	`candidateId` varchar(128) NOT NULL,
	`language` varchar(16) NOT NULL DEFAULT 'pt-BR',
	`meanings` mediumtext NOT NULL,
	`status` enum('draft','reviewed') NOT NULL DEFAULT 'draft',
	`sourceName` varchar(64) NOT NULL,
	`sourceDefinitionHash` varchar(64) NOT NULL,
	`model` varchar(64),
	`confidence` varchar(16) NOT NULL,
	`notes` text NOT NULL DEFAULT (''),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lexicalEditorialTranslations_id` PRIMARY KEY(`id`),
	CONSTRAINT `lexical_editorial_candidate_language_uq` UNIQUE(`candidateId`,`language`)
);
--> statement-breakpoint
CREATE INDEX `lexical_editorial_status_idx` ON `lexicalEditorialTranslations` (`status`,`language`);