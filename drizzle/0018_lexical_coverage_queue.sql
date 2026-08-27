CREATE TABLE `lexicalSupplementEntries` (
  `id` varchar(64) NOT NULL,
  `simplified` varchar(64) NOT NULL,
  `traditional` varchar(64) NOT NULL,
  `pinyin` varchar(256) NOT NULL,
  `pinyinNumbered` varchar(256) NOT NULL,
  `meaningsEn` mediumtext NOT NULL,
  `meaningsPtBr` mediumtext NOT NULL,
  `partOfSpeechPtBr` text NOT NULL,
  `labels` text NOT NULL,
  `category` enum('suffix','particle','proper-noun','compound','measure-word','other') NOT NULL,
  `sourceName` varchar(96) NOT NULL,
  `sourceReference` text NOT NULL,
  `createdByUserId` int NOT NULL,
  `approvedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `lexical_supplement_simplified_uq` (`simplified`),
  KEY `lexical_supplement_category_idx` (`category`)
);

CREATE TABLE `lexicalCoverageQueue` (
  `id` varchar(64) NOT NULL,
  `surface` varchar(64) NOT NULL,
  `status` enum('detected','approved','dismissed') NOT NULL DEFAULT 'detected',
  `category` enum('suffix','particle','proper-noun','compound','measure-word','other') NOT NULL DEFAULT 'other',
  `contextHint` varchar(128) NOT NULL DEFAULT '',
  `occurrenceCount` int NOT NULL DEFAULT 0,
  `observationCount` int NOT NULL DEFAULT 0,
  `approvedSupplementId` varchar(64) DEFAULT NULL,
  `firstSeenAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `lastSeenAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `lexical_coverage_surface_uq` (`surface`),
  KEY `lexical_coverage_status_priority_idx` (`status`,`occurrenceCount`)
);

CREATE TABLE `lexicalCoverageObservations` (
  `id` varchar(64) NOT NULL,
  `queueId` varchar(64) NOT NULL,
  `userId` int NOT NULL,
  `textId` varchar(64) NOT NULL,
  `sentenceHash` varchar(64) NOT NULL,
  `occurrences` int NOT NULL DEFAULT 1,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `lexical_coverage_observation_uq` (`queueId`,`userId`,`textId`,`sentenceHash`),
  KEY `lexical_coverage_observation_queue_idx` (`queueId`)
);
