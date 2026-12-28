-- AlterTable
ALTER TABLE "Product" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Los productos existentes conservan su fecha de creacion como ultima actualizacion
UPDATE "Product" SET "updatedAt" = "createdAt";
