-- CreateTable
CREATE TABLE "DeletedRecord" (
    "id" SERIAL NOT NULL,
    "tableName" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeletedRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DeletedRecord_tableName_recordId_idx" ON "DeletedRecord"("tableName", "recordId");

-- Copia cada fila borrada (tambien las borradas en cascada) al historico.
-- deletedAt se guarda en UTC, igual que las fechas que escribe Prisma.
CREATE FUNCTION save_deleted_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO "DeletedRecord" ("tableName", "recordId", "data", "deletedAt")
    VALUES (TG_TABLE_NAME, OLD."id", to_jsonb(OLD)::text, now() AT TIME ZONE 'UTC');
    RETURN OLD;
END;
$$;

CREATE TRIGGER "Category_history" AFTER DELETE ON "Category" FOR EACH ROW EXECUTE FUNCTION save_deleted_record();
CREATE TRIGGER "Product_history" AFTER DELETE ON "Product" FOR EACH ROW EXECUTE FUNCTION save_deleted_record();
CREATE TRIGGER "ProductImage_history" AFTER DELETE ON "ProductImage" FOR EACH ROW EXECUTE FUNCTION save_deleted_record();
CREATE TRIGGER "Coupon_history" AFTER DELETE ON "Coupon" FOR EACH ROW EXECUTE FUNCTION save_deleted_record();
