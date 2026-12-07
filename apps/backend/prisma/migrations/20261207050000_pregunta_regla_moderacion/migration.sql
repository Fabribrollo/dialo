-- Cada regla de moderación guarda la pregunta que usa Decisions.
ALTER TABLE "regla_moderacion" ADD COLUMN "pregunta" VARCHAR(300);

-- Catálogo de preguntas por regla normalizada: se copian a cada comunidad sin volver a consultar a la IA.
CREATE TABLE "pregunta_regla" (
    "clave" VARCHAR(100) NOT NULL,
    "pregunta" VARCHAR(300) NOT NULL,

    CONSTRAINT "pregunta_regla_pkey" PRIMARY KEY ("clave")
);

INSERT INTO "pregunta_regla" ("clave", "pregunta") VALUES
('acoso', '¿El mensaje acosa, amenaza, humilla o persigue a otra persona?'),
('spam', '¿El mensaje es spam: publicidad, cadenas, promociones o texto repetido sin sentido?'),
('politica', '¿El mensaje habla de política, como partidos, elecciones, gobiernos o figuras políticas?'),
('spoilers', '¿El mensaje revela detalles importantes de la trama o el final de una película, serie, libro o juego?'),
('insultos', '¿El mensaje contiene insultos, groserías dirigidas a alguien o lenguaje ofensivo?'),
('datos personales', '¿El mensaje comparte datos personales como teléfono, dirección, documento, correo o contraseña?'),
('links a otros sitios', '¿El mensaje contiene un enlace o dirección web a otro sitio?');
