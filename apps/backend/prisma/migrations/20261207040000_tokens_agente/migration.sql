CREATE TABLE "token_agente" (
    "id_token_agente" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "nombre" VARCHAR(40) NOT NULL,
    "hash_token" TEXT NOT NULL,
    "puede_enviar" BOOLEAN NOT NULL DEFAULT false,
    "fecha_creacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_expiracion" TIMESTAMP(3),
    "fecha_ultimo_uso" TIMESTAMP(3),
    "fecha_revocacion" TIMESTAMP(3),

    CONSTRAINT "token_agente_pkey" PRIMARY KEY ("id_token_agente")
);

CREATE UNIQUE INDEX "token_agente_hash_token_key" ON "token_agente"("hash_token");

CREATE INDEX "token_agente_id_usuario_idx" ON "token_agente"("id_usuario");

ALTER TABLE "token_agente" ADD CONSTRAINT "token_agente_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id_usuario") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "mensaje" ADD COLUMN "via_agente" BOOLEAN NOT NULL DEFAULT false;
