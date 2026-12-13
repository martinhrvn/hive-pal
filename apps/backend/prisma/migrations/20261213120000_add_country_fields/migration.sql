-- Country codes (ISO 3166-1 alpha-2): inferred for apiaries from their
-- coordinates and for users from their apiaries, editable on the user profile.
ALTER TABLE "User" ADD COLUMN "country" TEXT;
ALTER TABLE "Apiary" ADD COLUMN "country" TEXT;

CREATE INDEX "User_country_idx" ON "User"("country");
CREATE INDEX "Apiary_country_idx" ON "Apiary"("country");
