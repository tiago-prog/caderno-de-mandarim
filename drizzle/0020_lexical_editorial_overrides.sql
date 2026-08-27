CREATE TABLE `lexicalEditorialOverrides` (
  `id` varchar(64) NOT NULL,
  `candidateId` varchar(128) NOT NULL,
  `language` varchar(16) NOT NULL DEFAULT 'pt-BR',
  `meanings` mediumtext NOT NULL,
  `status` enum('draft','reviewed') NOT NULL DEFAULT 'draft',
  `sourceName` varchar(64) NOT NULL,
  `sourceDefinitionHash` varchar(64) NOT NULL,
  `model` varchar(64),
  `confidence` varchar(16) NOT NULL,
  `notes` text NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `lexical_editorial_override_candidate_language_uq` (`candidateId`,`language`),
  KEY `lexical_editorial_override_status_idx` (`status`,`language`)
);
