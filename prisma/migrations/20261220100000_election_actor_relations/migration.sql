ALTER TABLE "Election"
  ADD CONSTRAINT "Election_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Candidate"
  ADD CONSTRAINT "Candidate_reviewedById_fkey"
  FOREIGN KEY ("reviewedById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Election_createdById_idx" ON "Election"("createdById");
CREATE INDEX "Candidate_reviewedById_idx" ON "Candidate"("reviewedById");
