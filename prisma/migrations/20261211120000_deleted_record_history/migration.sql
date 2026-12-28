-- CreateTable (en SQLite solo la tabla; los triggers son de PostgreSQL)
CREATE TABLE "DeletedRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tableName" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "deletedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "DeletedRecord_tableName_recordId_idx" ON "DeletedRecord"("tableName", "recordId");
