-- Country code (ISO 3166-1 alpha-2) of an apiary, inferred from its
-- coordinates. A user's countries are read from the apiaries they own.
ALTER TABLE "Apiary" ADD COLUMN "country" TEXT;

CREATE INDEX "Apiary_country_idx" ON "Apiary"("country");
