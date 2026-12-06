CREATE TABLE "StudyTodo" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "dueDate" VARCHAR(10),
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyTodo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StudyTodo_ownerId_createdAt_idx" ON "StudyTodo"("ownerId", "createdAt");
CREATE INDEX "StudyTodo_ownerId_completed_idx" ON "StudyTodo"("ownerId", "completed");
