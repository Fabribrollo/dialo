-- Agenda de reuniones por comunidad: quien agenda, a quien se invita y asistencias.
-- AlterTable
ALTER TABLE "comunidad" ADD COLUMN     "agenda_roles" "rol_comunidad"[] DEFAULT ARRAY[]::"rol_comunidad"[];

-- CreateTable
CREATE TABLE "agenda_rol_personalizado" (
    "id_rol" INTEGER NOT NULL,
    "id_comunidad" INTEGER NOT NULL,

    CONSTRAINT "agenda_rol_personalizado_pkey" PRIMARY KEY ("id_rol")
);

-- CreateTable
CREATE TABLE "reunion_comunidad" (
    "id_reunion" SERIAL NOT NULL,
    "id_comunidad" INTEGER NOT NULL,
    "id_creador" INTEGER,
    "id_canal" INTEGER,
    "titulo" VARCHAR(80) NOT NULL,
    "descripcion" VARCHAR(500),
    "fecha_inicio" TIMESTAMP(3) NOT NULL,
    "duracion_minutos" INTEGER NOT NULL DEFAULT 60,
    "recordatorio_minutos" INTEGER NOT NULL DEFAULT 15,
    "para_todos" BOOLEAN NOT NULL DEFAULT true,
    "roles_base" "rol_comunidad"[] DEFAULT ARRAY[]::"rol_comunidad"[],
    "recordatorio_enviado" BOOLEAN NOT NULL DEFAULT false,
    "inicio_avisado" BOOLEAN NOT NULL DEFAULT false,
    "fecha_cancelacion" TIMESTAMP(3),
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reunion_comunidad_pkey" PRIMARY KEY ("id_reunion")
);

-- CreateTable
CREATE TABLE "reunion_rol" (
    "id_reunion" INTEGER NOT NULL,
    "id_comunidad" INTEGER NOT NULL,
    "id_rol" INTEGER NOT NULL,

    CONSTRAINT "reunion_rol_pkey" PRIMARY KEY ("id_reunion","id_rol")
);

-- CreateTable
CREATE TABLE "asistencia_reunion" (
    "id_reunion" INTEGER NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "asiste" BOOLEAN NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asistencia_reunion_pkey" PRIMARY KEY ("id_reunion","id_usuario")
);

-- CreateIndex
CREATE INDEX "agenda_rol_personalizado_id_comunidad_idx" ON "agenda_rol_personalizado"("id_comunidad");

-- CreateIndex
CREATE INDEX "reunion_comunidad_id_comunidad_fecha_inicio_idx" ON "reunion_comunidad"("id_comunidad", "fecha_inicio");

-- CreateIndex
CREATE INDEX "reunion_comunidad_fecha_inicio_idx" ON "reunion_comunidad"("fecha_inicio");

-- CreateIndex
CREATE UNIQUE INDEX "reunion_comunidad_id_reunion_id_comunidad_key" ON "reunion_comunidad"("id_reunion", "id_comunidad");

-- CreateIndex
CREATE INDEX "reunion_rol_id_rol_idx" ON "reunion_rol"("id_rol");

-- CreateIndex
CREATE INDEX "asistencia_reunion_id_usuario_idx" ON "asistencia_reunion"("id_usuario");

-- AddForeignKey
ALTER TABLE "agenda_rol_personalizado" ADD CONSTRAINT "agenda_rol_personalizado_id_comunidad_fkey" FOREIGN KEY ("id_comunidad") REFERENCES "comunidad"("id_comunidad") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agenda_rol_personalizado" ADD CONSTRAINT "agenda_rol_personalizado_id_rol_id_comunidad_fkey" FOREIGN KEY ("id_rol", "id_comunidad") REFERENCES "rol_personalizado"("id_rol", "id_comunidad") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunion_comunidad" ADD CONSTRAINT "reunion_comunidad_id_comunidad_fkey" FOREIGN KEY ("id_comunidad") REFERENCES "comunidad"("id_comunidad") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunion_comunidad" ADD CONSTRAINT "reunion_comunidad_id_creador_fkey" FOREIGN KEY ("id_creador") REFERENCES "usuario"("id_usuario") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunion_comunidad" ADD CONSTRAINT "reunion_comunidad_id_canal_fkey" FOREIGN KEY ("id_canal") REFERENCES "canal"("id_canal") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunion_rol" ADD CONSTRAINT "reunion_rol_id_reunion_id_comunidad_fkey" FOREIGN KEY ("id_reunion", "id_comunidad") REFERENCES "reunion_comunidad"("id_reunion", "id_comunidad") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reunion_rol" ADD CONSTRAINT "reunion_rol_id_rol_id_comunidad_fkey" FOREIGN KEY ("id_rol", "id_comunidad") REFERENCES "rol_personalizado"("id_rol", "id_comunidad") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencia_reunion" ADD CONSTRAINT "asistencia_reunion_id_reunion_fkey" FOREIGN KEY ("id_reunion") REFERENCES "reunion_comunidad"("id_reunion") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencia_reunion" ADD CONSTRAINT "asistencia_reunion_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;
