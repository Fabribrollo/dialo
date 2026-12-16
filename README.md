# Dialo

App de mensajería en tiempo real, con chats privados y comunidades con canales de texto y voz.

En línea en [dialo.com.ar](https://dialo.com.ar).

## Funciones

- Cuentas con login por sesión, recuperación de contraseña por mail y perfil con foto y estado.
- Amigos: búsqueda, solicitudes y bloqueos.
- Chats privados en tiempo real, con edición, borrado y archivos adjuntos.
- Comunidades públicas o privadas, con invitaciones, roles personalizados y canales de texto y voz.
- Llamadas con cámara y pantalla compartida.
- Moderación: silenciar, expulsar y banear, más revisión de mensajes con IA según las reglas de cada comunidad.
- Creación de comunidades asistida por IA (canales y roles iniciales).
- Agentes externos conectados por MCP con tokens personales.
- Remote play en llamadas privadas: el host comparte un juego desde la app de escritorio en Windows y el invitado juega con su gamepad (720p a 30 o 60 fps).

## Stack

| Parte | Tecnologías |
| --- | --- |
| Backend | Node 22, Express 5, Socket.IO 4, Prisma 6, PostgreSQL, Zod |
| Frontend | React 19, Vite, React Router 7 |
| Servicios | LiveKit (llamadas), Cloudinary (archivos), Resend (mails), OpenAI (IA) |
| Escritorio | Electron (host de remote play) |

La autenticación usa sesiones guardadas en la base y una cookie httpOnly, sin JWT.

## Correr en local

Requisitos: Node 22.12 o superior y una base PostgreSQL.

```sh
npm ci
```

Copiar `apps/backend/.env.example` a `apps/backend/.env` y completar al menos `DATABASE_URL` y `DIRECT_URL`. Copiar `apps/frontend/.env.example` a `apps/frontend/.env` y dejar `VITE_DEV_USER_ID` vacío para usar login real.

```sh
npm run db:generate -w apps/backend
npm run db:deploy -w apps/backend
npm run dev
```

Abrir <http://localhost:5173>. La API queda en <http://localhost:3000/api/health>.

Las claves de Cloudinary, Resend, LiveKit y OpenAI son opcionales: sin ellas el chat funciona y esas funciones quedan deshabilitadas.

Para tener datos de ejemplo: `npm run db:seed`. Para levantar todo con Docker (base incluida): `docker compose up --build` y abrir <http://localhost:8080>. Ver [docs/docker.md](docs/docker.md).

## Estructura

```
apps/
  backend/    API REST, Socket.IO, servidor MCP, Prisma y migraciones
  frontend/   App web en React
  desktop/    App de escritorio (Electron) para remote play
  android/    App de Android (Capacitor)
docs/         Contratos de API y sockets, guías de cada función
```

## Tests

```sh
npm run test -w apps/frontend
```

Las suites del backend necesitan una base exclusiva en `TEST_DATABASE_URL` y se corren por función, por ejemplo `npm run test:messages -w apps/backend`. La lista completa está en [apps/backend/test/README.md](apps/backend/test/README.md).

## Deploy

Cada push a `main` dispara un workflow de GitHub Actions que construye las imágenes de backend y frontend, las publica en GitHub Container Registry y actualiza con Docker Compose la VM de Azure donde corre la app.

## Documentación

- [API HTTP](docs/api.md) y [eventos de Socket.IO](docs/sockets.md)
- [Comunidades y canales](docs/comunidades.md)
- [Roles y permisos](docs/roles-permisos.md)
- [Llamadas](docs/llamadas.md)
- [Moderación](docs/moderacion.md) y [creación con IA](docs/comunidades-ia.md)
- [Frontend](docs/frontend.md)
- [Docker](docs/docker.md)

## Equipo

Proyecto final de facultad de Fabrizio, Valentín y Gastón.
