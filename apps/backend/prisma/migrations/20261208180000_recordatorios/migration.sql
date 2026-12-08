CREATE TABLE "recordatorio" (
    "id_recordatorio" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_token_agente" INTEGER,
    "texto" VARCHAR(300) NOT NULL,
    "fecha_aviso" TIMESTAMP(3) NOT NULL,
    "id_canal" INTEGER,
    "id_conversacion" INTEGER,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_envio" TIMESTAMP(3),
    "fecha_cancelacion" TIMESTAMP(3),

    CONSTRAINT "recordatorio_pkey" PRIMARY KEY ("id_recordatorio")
);

CREATE INDEX "recordatorio_id_usuario_idx" ON "recordatorio"("id_usuario");

CREATE INDEX "recordatorio_fecha_aviso_idx" ON "recordatorio"("fecha_aviso");

ALTER TABLE "recordatorio" ADD CONSTRAINT "recordatorio_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "recordatorio" ADD CONSTRAINT "recordatorio_id_token_agente_fkey" FOREIGN KEY ("id_token_agente") REFERENCES "token_agente"("id_token_agente") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "recordatorio" ADD CONSTRAINT "recordatorio_id_canal_fkey" FOREIGN KEY ("id_canal") REFERENCES "canal"("id_canal") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "recordatorio" ADD CONSTRAINT "recordatorio_id_conversacion_fkey" FOREIGN KEY ("id_conversacion") REFERENCES "conversacion_privada"("id_conversacion") ON DELETE CASCADE ON UPDATE CASCADE;
