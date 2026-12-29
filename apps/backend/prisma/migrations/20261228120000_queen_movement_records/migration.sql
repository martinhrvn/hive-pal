-- DropForeignKey
ALTER TABLE "Queen" DROP CONSTRAINT "Queen_hiveId_fkey";

-- AlterTable
ALTER TABLE "Queen" ADD COLUMN     "apiaryId" TEXT;

-- AlterTable
ALTER TABLE "QueenMovement" ADD COLUMN     "combineId" TEXT,
ADD COLUMN     "fromApiaryId" TEXT,
ADD COLUMN     "fromApiaryName" TEXT,
ADD COLUMN     "fromHiveName" TEXT,
ADD COLUMN     "splitId" TEXT,
ADD COLUMN     "toApiaryId" TEXT,
ADD COLUMN     "toApiaryName" TEXT,
ADD COLUMN     "toHiveName" TEXT;

-- CreateIndex
CREATE INDEX "Queen_apiaryId_idx" ON "Queen"("apiaryId");

-- CreateIndex
CREATE INDEX "QueenMovement_splitId_idx" ON "QueenMovement"("splitId");

-- CreateIndex
CREATE INDEX "QueenMovement_combineId_idx" ON "QueenMovement"("combineId");

-- AddForeignKey
ALTER TABLE "Queen" ADD CONSTRAINT "Queen_hiveId_fkey" FOREIGN KEY ("hiveId") REFERENCES "Hive"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Queen" ADD CONSTRAINT "Queen_apiaryId_fkey" FOREIGN KEY ("apiaryId") REFERENCES "Apiary"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The rest only fills in the new columns. No move is added, changed or deleted:
-- where her moves don't lead to the hive she is in, the app works out the
-- missing one when it shows or changes her history (see missingMove).

-- A queen belongs to the apiary of her hive, or, when she is in none, to the
-- last apiary she was recorded in.
UPDATE "Queen" q
SET "apiaryId" = h."apiaryId"
FROM "Hive" h
WHERE h."id" = q."hiveId";

UPDATE "Queen" q
SET "apiaryId" = (
  SELECT COALESCE(th."apiaryId", fh."apiaryId")
  FROM "QueenMovement" m
  LEFT JOIN "Hive" th ON th."id" = m."toHiveId"
  LEFT JOIN "Hive" fh ON fh."id" = m."fromHiveId"
  WHERE m."queenId" = q."id"
    AND COALESCE(th."apiaryId", fh."apiaryId") IS NOT NULL
  ORDER BY m."movedAt" DESC, m."createdAt" DESC
  LIMIT 1
)
WHERE q."hiveId" IS NULL;

-- Link moves to the split or combine that made them.
UPDATE "QueenMovement" m
SET "splitId" = s."splitId"
FROM "SplitAction" s
JOIN "Action" a ON a."id" = s."actionId"
WHERE s."role" = 'SOURCE'
  AND (
    (m."reason" = 'Colony split'
      AND m."fromHiveId" = a."hiveId"
      AND m."toHiveId" = s."counterpartHiveId")
    OR (m."reason" = 'Initial installation' AND m."queenId" = s."newQueenId")
  );

UPDATE "QueenMovement" m
SET "combineId" = c."combineId"
FROM "CombineAction" c
JOIN "Action" a ON a."id" = c."actionId"
WHERE c."role" = 'ABSORBED'
  AND m."reason" = 'Colony combine'
  AND m."queenId" = c."keptQueenId"
  AND m."fromHiveId" = a."hiveId"
  AND m."toHiveId" = c."counterpartHiveId";

-- Keep the names, so that they outlive the hive and the apiary.
UPDATE "QueenMovement" m
SET "fromHiveName" = h."name", "fromApiaryId" = h."apiaryId", "fromApiaryName" = a."name"
FROM "Hive" h
LEFT JOIN "Apiary" a ON a."id" = h."apiaryId"
WHERE h."id" = m."fromHiveId";

UPDATE "QueenMovement" m
SET "toHiveName" = h."name", "toApiaryId" = h."apiaryId", "toApiaryName" = a."name"
FROM "Hive" h
LEFT JOIN "Apiary" a ON a."id" = h."apiaryId"
WHERE h."id" = m."toHiveId";
