UPDATE "rol_personalizado" AS r
SET "permisos" = array_append(r."permisos", 'AGENDAR_REUNIONES')
FROM "agenda_rol_personalizado" AS a
WHERE a."id_rol" = r."id_rol"
  AND NOT ('AGENDAR_REUNIONES' = ANY (r."permisos"));
