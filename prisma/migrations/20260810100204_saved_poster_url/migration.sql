/*
  Warnings:

  - You are about to drop the column `posterPath` on the `SavedMovie` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SavedMovie" (
    "tmdbId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "posterUrl" TEXT,
    "year" INTEGER,
    "savedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_SavedMovie" ("savedAt", "title", "tmdbId", "year") SELECT "savedAt", "title", "tmdbId", "year" FROM "SavedMovie";
DROP TABLE "SavedMovie";
ALTER TABLE "new_SavedMovie" RENAME TO "SavedMovie";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
