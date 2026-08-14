-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "SeenMovie" (
    "tmdbId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeenMovie_pkey" PRIMARY KEY ("tmdbId")
);

-- CreateTable
CREATE TABLE "SavedMovie" (
    "tmdbId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "posterUrl" TEXT,
    "year" INTEGER,
    "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedMovie_pkey" PRIMARY KEY ("tmdbId")
);
