-- CreateTable
CREATE TABLE "Lot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "honeyType" TEXT,
    "bestBefore" DATE,
    "bottledAt" DATE,
    "notes" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "publicToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LotSettings" (
    "userId" TEXT NOT NULL,
    "numberPattern" TEXT NOT NULL,
    "producerName" TEXT,

    CONSTRAINT "LotSettings_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "LotCounter" (
    "userId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "lastSeq" INTEGER NOT NULL,

    CONSTRAINT "LotCounter_pkey" PRIMARY KEY ("userId","period")
);

-- AlterTable
ALTER TABLE "Harvest" ADD COLUMN "lotId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Lot_publicToken_key" ON "Lot"("publicToken");

-- CreateIndex
CREATE UNIQUE INDEX "Lot_userId_number_key" ON "Lot"("userId", "number");

-- CreateIndex
CREATE INDEX "Harvest_lotId_idx" ON "Harvest"("lotId");

-- AddForeignKey
ALTER TABLE "Lot" ADD CONSTRAINT "Lot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LotSettings" ADD CONSTRAINT "LotSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LotCounter" ADD CONSTRAINT "LotCounter_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Harvest" ADD CONSTRAINT "Harvest_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "Lot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Turn the lot numbers already recorded on harvests into lots. Harvests of one
-- owner with the same number share a lot, which takes its honey type and
-- best-before date from the earliest of them.
INSERT INTO "Lot" ("id", "userId", "number", "honeyType", "bestBefore", "updatedAt")
SELECT DISTINCT ON (a."userId", h."lotNumber")
    gen_random_uuid()::text, a."userId", h."lotNumber", h."honeyType", h."bestBefore", CURRENT_TIMESTAMP
FROM "Harvest" h
JOIN "Apiary" a ON a."id" = h."apiaryId"
WHERE h."lotNumber" IS NOT NULL
ORDER BY a."userId", h."lotNumber", h."date", h."id";

UPDATE "Harvest" h
SET "lotId" = l."id"
FROM "Apiary" a, "Lot" l
WHERE a."id" = h."apiaryId"
  AND l."userId" = a."userId"
  AND l."number" = h."lotNumber";

-- AlterTable
ALTER TABLE "Harvest" DROP COLUMN "lotNumber";
