-- AlterTable
ALTER TABLE "TreatmentAction" ADD COLUMN     "batchNumber" TEXT,
ADD COLUMN     "endDate" TIMESTAMP(3),
ADD COLUMN     "prescribingVet" TEXT,
ADD COLUMN     "prescriptionNumber" TEXT,
ADD COLUMN     "supplier" TEXT;
