CREATE TABLE `lexicalSupplementRevisionLogs` (
  `id` varchar(64) NOT NULL,
  `supplementId` varchar(64) NOT NULL,
  `action` enum('created','updated') NOT NULL,
  `previousSnapshot` mediumtext NOT NULL,
  `nextSnapshot` mediumtext NOT NULL,
  `changedByUserId` int NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `lexical_supplement_revision_supplement_idx` (`supplementId`,`createdAt`),
  KEY `lexical_supplement_revision_user_idx` (`changedByUserId`,`createdAt`),
  CONSTRAINT `lexical_supplement_revision_supplement_fk`
    FOREIGN KEY (`supplementId`) REFERENCES `lexicalSupplementEntries` (`id`) ON DELETE CASCADE,
  CONSTRAINT `lexical_supplement_revision_user_fk`
    FOREIGN KEY (`changedByUserId`) REFERENCES `users` (`id`) ON DELETE RESTRICT
);
