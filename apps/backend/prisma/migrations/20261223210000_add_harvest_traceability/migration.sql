-- AlterTable
ALTER TABLE "Harvest" ADD COLUMN     "bestBefore" DATE,
ADD COLUMN     "honeyType" TEXT,
ADD COLUMN     "lotNumber" TEXT,
ADD COLUMN     "moisture" DOUBLE PRECISION;
