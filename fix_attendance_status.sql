-- Update existing null values in the status column
UPDATE "attendances" SET "status" = 'present' WHERE "status" IS NULL;

-- Add NOT NULL constraint after fixing the data
ALTER TABLE "attendances" ALTER COLUMN "status" SET NOT NULL;
