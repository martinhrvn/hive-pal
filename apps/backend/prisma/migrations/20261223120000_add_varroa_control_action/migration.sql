-- CreateEnum
CREATE TYPE "VarroaControlMethod" AS ENUM ('DRONE_BROOD_REMOVAL', 'BROOD_BREAK', 'BROOD_REMOVAL', 'TRAPPING_COMB', 'HEAT_TREATMENT', 'OTHER');

-- AlterEnum
ALTER TYPE "ActionType" ADD VALUE 'VARROA_CONTROL';

-- CreateTable
CREATE TABLE "VarroaControlAction" (
    "id" TEXT NOT NULL,
    "actionId" TEXT NOT NULL,
    "method" "VarroaControlMethod" NOT NULL,
    "frames" INTEGER,
    "days" INTEGER,

    CONSTRAINT "VarroaControlAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VarroaControlAction_actionId_key" ON "VarroaControlAction"("actionId");

-- AddForeignKey
ALTER TABLE "VarroaControlAction" ADD CONSTRAINT "VarroaControlAction_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "Action"("id") ON DELETE CASCADE ON UPDATE CASCADE;
