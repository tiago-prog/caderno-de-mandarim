ALTER TABLE `users` ADD COLUMN `googleSubject` varchar(64);
CREATE UNIQUE INDEX `users_google_subject_uq` ON `users` (`googleSubject`);
