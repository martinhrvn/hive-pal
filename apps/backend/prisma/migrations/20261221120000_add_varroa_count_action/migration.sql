-- AlterEnum
ALTER TYPE "ActionType" ADD VALUE 'VARROA_COUNT';

-- CreateTable
CREATE TABLE "VarroaCountAction" (
    "id" TEXT NOT NULL,
    "actionId" TEXT NOT NULL,
    "method" "MiteCountMethod" NOT NULL,
    "mites" DOUBLE PRECISION NOT NULL,
    "sampleSize" INTEGER,
    "days" DOUBLE PRECISION,

    CONSTRAINT "VarroaCountAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VarroaCountAction_actionId_key" ON "VarroaCountAction"("actionId");

-- AddForeignKey
ALTER TABLE "VarroaCountAction" ADD CONSTRAINT "VarroaCountAction_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "Action"("id") ON DELETE CASCADE ON UPDATE CASCADE;
