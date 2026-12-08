ALTER TABLE "reunion_comunidad" ADD COLUMN "correo_dia_antes" BOOLEAN NOT NULL DEFAULT false;
-- Los bloqueos de la moderacion tambien registran reuniones, que no tienen canal.
ALTER TABLE "bloqueo_mensaje" ALTER COLUMN "id_canal" DROP NOT NULL;
