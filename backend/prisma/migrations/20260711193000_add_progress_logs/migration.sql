-- Add progress_logs table (progress tracking: weight/measurements/photos, not tier-gated)
CREATE TABLE "progress_logs" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "logged_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "weight_kg" DOUBLE PRECISION,
    "measurements" JSONB,
    "photo_url" TEXT,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "progress_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "progress_logs_client_id_logged_at_idx" ON "progress_logs"("client_id", "logged_at");

-- AddForeignKey
ALTER TABLE "progress_logs" ADD CONSTRAINT "progress_logs_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
