BEGIN;
DROP TABLE "endpoint_email_policies";
ALTER TABLE "submissions" DROP COLUMN "email_verification";
COMMIT;
