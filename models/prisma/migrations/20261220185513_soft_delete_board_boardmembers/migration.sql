
-- boards / boardmembers ids were left as BIGINT (BIGSERIAL); schema says Int
ALTER TABLE "boards" ALTER COLUMN "id" SET DATA TYPE INTEGER;
ALTER SEQUENCE "boards_id_seq" AS INTEGER;

ALTER TABLE "boardmembers" ALTER COLUMN "id" SET DATA TYPE INTEGER;
ALTER SEQUENCE "boardmembers_id_seq" AS INTEGER;

-- soft delete columns missed by 20261216220349_add_soft_delete
ALTER TABLE "boards" ADD COLUMN "deleted_at" TIMESTAMP(3);
ALTER TABLE "boardmembers" ADD COLUMN "deleted_at" TIMESTAMP(3);