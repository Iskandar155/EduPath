CREATE TABLE `StudentBookmark` (
  id INTEGER NOT NULL AUTO_INCREMENT PRIMARY KEY,
  userId INTEGER NOT NULL,
  offeringId INTEGER NULL,
  programmeId INTEGER NULL,
  pathwayId INTEGER NULL,
  level VARCHAR(50) NULL,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX StudentBookmark_userId_offeringId_key (userId, offeringId),
  UNIQUE INDEX StudentBookmark_userId_programmeId_key (userId, programmeId),
  UNIQUE INDEX StudentBookmark_userId_pathwayId_key (userId, pathwayId),
  UNIQUE INDEX StudentBookmark_userId_level_key (userId, level),
  CONSTRAINT StudentBookmark_one_target CHECK (
    (offeringId IS NOT NULL) + (programmeId IS NOT NULL) +
    (pathwayId IS NOT NULL) + (level IS NOT NULL) = 1
  ),
  CONSTRAINT StudentBookmark_userId_fkey FOREIGN KEY (userId) REFERENCES `User`(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT StudentBookmark_offeringId_fkey FOREIGN KEY (offeringId) REFERENCES ProgrammeOffering(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT StudentBookmark_programmeId_fkey FOREIGN KEY (programmeId) REFERENCES DegreeProgramme(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT StudentBookmark_pathwayId_fkey FOREIGN KEY (pathwayId) REFERENCES EducationPathway(id) ON DELETE RESTRICT ON UPDATE RESTRICT
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
