-- AlterTable
ALTER TABLE "SplitAction" ADD COLUMN     "framesByBox" JSONB,
ADD COLUMN     "newQueenId" TEXT,
ADD COLUMN     "queenSource" TEXT;
