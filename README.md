# Rust-In-Peace-TP-Final

Ludoteca online: aplicación web para llevar el registro de juegos de mesa, colecciones, partidas, reseñas y amigos.

Trabajo final integrador de Introducción al Desarrollo de Software (cátedra Camejo), 2º cuatrimestre 2026.

## Índice

- [Estado del proyecto](#estado-del-proyecto)
- [Tecnologías](#tecnologías)
- [Requisitos](#requisitos)
- [Instalación y uso](#instalación-y-uso)
- [Variables de entorno](#variables-de-entorno)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Páginas del frontend](#páginas-del-frontend)
- [API del backend](#api-del-backend)
- [Autenticación y recuperación de cuenta](#autenticación-y-recuperación-de-cuenta)
- [Base de datos](#base-de-datos)
- [Notas de desarrollo](#notas-de-desarrollo)
- [Problemas frecuentes](#problemas-frecuentes)
- [Integrantes](#integrantes)

## Estado del proyecto

| Funcionalidad | Estado |
| --- | --- |
| Registro de usuarios con código de recuperación | Listo |
| Inicio de sesión con cookie de sesión y "Recordarme" | Listo |
| Cierre de sesión | Listo |
| Recuperación de cuenta y cambio de contraseña | Listo |
| Límite de intentos (rate limit) en login, registro y recuperación | Listo |
| Esquema de base de datos y datos de ejemplo | Listo |
| Catálogo de juegos (landing) | En progreso: hoy muestra una tarjeta de ejemplo |
| Editoriales: listado, búsqueda, alta, edición y baja | Listo |
| Amigos: búsqueda de usuarios, solicitudes de amistad y bloqueos | Listo |
| Reseñas: ver, escribir, editar y borrar desde cada juego, y página con todas las reseñas y filtros | Listo |
| Partidas: registro, detalle y eliminación (solo el dueño) | Listo |
| Colecciones: pendiente, la página existe pero está vacía | Pendiente |

## Tecnologías

- **Frontend:** HTML, CSS y JavaScript sin frameworks (módulos ES), servido por nginx.
- **Backend:** Node.js 22 con Express 5, `pg`, `bcrypt`, `cookie-parser`, `cors` y `express-rate-limit`.
- **Base de datos:** PostgreSQL 18.
- **Infraestructura:** Docker Compose (tres servicios: `db`, `backend` y `frontend`).

## Requisitos

Para correr el proyecto alcanza con tener instalado:

- [Docker](https://docs.docker.com/get-docker/) con Docker Compose.
- Git.

Node.js y npm solo hacen falta si querés correr el backend fuera de Docker. Las dependencias (`express`, `bcrypt`, `pg`, etc.) se instalan solas al construir la imagen.

## Instalación y uso

1. Clonar el repositorio:

   ```bash
   git clone "https://github.com/Polaroid382/Rust-In-Peace-TP-Final"
   cd Rust-In-Peace-TP-Final
   ```

2. Crear el archivo `.env` copiando la plantilla y ajustando los valores (ver [Variables de entorno](#variables-de-entorno)):

   ```bash
   cp .env.ejemplo .env
   ```

   El archivo `.env` está en el `.gitignore`, así que no se sube al repositorio.

3. Levantar los servicios:

   ```bash
   docker compose up -d --build
   ```

   La primera vez se crean las tablas y se cargan los datos de ejemplo automáticamente.

4. Abrir en el navegador `http://localhost:8080` (o el puerto que hayas puesto en `FRONT_PORT`).

Puertos que usa el proyecto:

| Servicio | Puerto por defecto |
| --- | --- |
| Frontend (nginx) | `8080` (`FRONT_PORT`) |
| Backend (Express) | `3000` |
| PostgreSQL | `5432` (`DB_PORT`) |

Comandos útiles:

```bash
docker compose logs -f backend      # ver los logs del backend
docker compose restart backend      # reiniciar el backend (también reinicia los contadores de rate limit)
docker compose down                 # apagar los servicios, conservando la base de datos
docker compose down -v              # apagar y borrar la base de datos (se vuelve a cargar el seed)
```

## Variables de entorno

Copiá `.env.ejemplo` a `.env` y completá los valores. La plantilla ya tiene el formato que espera Docker Compose (un valor por línea). Ejemplo:

```env
DB_NAME=ludoteca
DB_USER=usuario
DB_PASS=una_contraseña_segura
DB_PORT=5432
DB_HOST=localhost
DB_SSL=false
FRONT_PORT=8080
TZ=America/Argentina/Buenos_Aires
```

| Variable | Descripción | Valor por defecto |
| --- | --- | --- |
| `DB_NAME` | Nombre de la base de datos | (obligatoria) |
| `DB_USER` | Usuario de PostgreSQL | (obligatoria) |
| `DB_PASS` | Contraseña de PostgreSQL | (obligatoria) |
| `DB_PORT` | Puerto de PostgreSQL expuesto en tu máquina | `5432` |
| `DB_HOST` | Host de la base (dentro de Docker el backend usa `db`) | `localhost` |
| `DB_SSL` | Usar SSL en la conexión a la base (`true` o `false`) | `false` |
| `FRONT_PORT` | Puerto del frontend; el backend lo usa para permitir ese origen en CORS | `8080` |
| `TZ` | Zona horaria de la base de datos | `America/Argentina/Buenos_Aires` |

Importante:

- Mantené el formato de la plantilla en tu `.env`: solo el valor, sin espacios alrededor del `=` ni comentarios en la misma línea. Cualquier texto extra pasa a formar parte del valor y rompe la configuración.
- Si cambiás `FRONT_PORT`, el CORS del backend se ajusta solo, pero hay que reiniciar los servicios.
- La URL del backend que usa el frontend está en `frontend/scripts/config.js` (`window.BASE_URL`, por defecto `http://localhost:3000`).

## Estructura del repositorio

```
.
├── compose.yaml                  # Servicios: db, backend, frontend
├── .env.ejemplo                  # Plantilla de variables de entorno
├── backend/
│   ├── app.js                    # Arranque: middlewares, montaje de rutas, 404 y errores
│   ├── Dockerfile
│   ├── routes/                   # Rutas HTTP: validan la entrada y arman la respuesta
│   │   ├── auth.js               # Login, perfil, logout, registro, recuperación y rate limit
│   │   ├── juegos.js             # CRUD de juegos (/api/juegos)
│   │   ├── editoriales.js        # CRUD de editoriales (/api/editoriales)
│   │   ├── amigos.js             # Búsqueda de usuarios, solicitudes, amigos y bloqueos (/api/amigos)
│   │   ├── partidas.js           # Listar, ver, registrar y eliminar partidas (/api/partidas)
│   │   └── resenias.js           # Listar, escribir y borrar reseñas (/api/resenias)
│   ├── middleware/
│   │   ├── sesion.js             # validarCookie, exigirSesion (protege rutas) y leerSesionOpcional
│   │   └── portadas.js           # Subida de imágenes con multer y manejo de uploads/
│   ├── services/
│   │   ├── usuarios.js           # Lógica de usuarios y sesiones contra la base
│   │   ├── amigos.js             # Lógica de amistades contra la tabla amigos
│   │   ├── partidas.js           # Partidas: visibilidad por participación y permisos del dueño
│   │   └── resenias.js           # Lógica de reseñas contra la tabla calficaciones_juegos
│   ├── utils/
│   │   └── validaciones.js       # Validaciones compartidas (ids, textos, contraseñas)
│   ├── security/
│   │   └── crypto.js             # bcrypt, tokens y códigos de recuperación
│   ├── seed-images/              # Portadas de la seed; se copian a uploads/ al arrancar
│   ├── uploads/                  # Portadas en tiempo de ejecución (no va en Git)
│   └── db/
│       ├── pool.js               # Conexión a PostgreSQL
│       └── init/
│           ├── 01_schema.sql     # Tablas
│           └── 02_seed.sql       # Datos de ejemplo
└── frontend/
    ├── nginx.conf                # Rutas públicas de la aplicación
    ├── css/                      # landing.css y login.css
    ├── icons/                    # Íconos SVG
    ├── landing/                  # Páginas principales (catálogo, amigos, etc.)
    ├── login/                    # Inicio de sesión, registro y recuperación
    └── scripts/                  # JavaScript de cada página y funciones compartidas
```

## Páginas del frontend

| Ruta | Archivo | Descripción |
| --- | --- | --- |
| `/` | `landing/landing.html` | Catálogo de juegos. Al tocar el nombre de un juego se abre el panel con sus reseñas y, con sesión, el formulario para escribir la tuya (`/?juego=ID` lo abre directamente) |
| `/inicio` | `login/login.html` | Iniciar sesión |
| `/registros` | `login/register.html` | Crear una cuenta |
| `/recuperar` | `login/recuperar.html` | Recuperar la cuenta y cambiar la contraseña |
| `/amigos` | `landing/amigos.html` | Amigos: buscar usuarios, mandar, aceptar, rechazar y cancelar solicitudes, eliminar amigos y bloquear o desbloquear usuarios (requiere sesión) |
| `/colecciones` | `landing/colecciones.html` | Colecciones (pendiente) |
| `/partidas` | `landing/partidas.html` | Partidas en las que participás, con su detalle. Con sesión, registrar una partida; solo quien la creó puede eliminarla (requiere sesión) |
| `/editoriales` | `landing/editoriales.html` | Editoriales: listado, búsqueda y, con sesión, alta, edición y baja |
| `/resenias` | `landing/resenias.html` | Reseñas de todos los juegos, con filtros por juego, calificación y orden; con sesión, también "Mías" y "De mis amigos" |

El encabezado de navegación (`landing/header.html`) se carga dinámicamente y muestra el nombre del usuario con el menú "Cerrar sesión" si hay una sesión válida, o los enlaces a "Iniciar Sesión" y "Registrate!" si no.

## API del backend

El backend escucha en `http://localhost:3000`. Las respuestas de error de los endpoints de recuperación son siempre JSON con el campo `mensaje`.

| Método | Ruta | Descripción | Límite de intentos |
| --- | --- | --- | --- |
| `POST` | `/` | Iniciar sesión. Recibe `nombre`, `contrasena` y `recordarme`, y devuelve la cookie de sesión | Sí (login) |
| `GET` | `/perfil` | Devuelve el nombre del usuario si la cookie de sesión es válida | No |
| `POST` | `/logout` | Cierra la sesión y borra la cookie | No |
| `POST` | `/registrar` | Crea un usuario. Devuelve el código de recuperación, que se muestra una sola vez | Sí (registro) |
| `POST` | `/recuperar` | Comprueba que el usuario existe | Sí (recuperación) |
| `POST` | `/verificar` | Verifica el código de recuperación del usuario | Sí (recuperación) |
| `POST` | `/cambiar-contrasena` | Cambia la contraseña con `nombre`, `codigo` y `nuevaContrasena`. Devuelve un código de recuperación nuevo | Sí (recuperación) |

Catálogo (responden JSON; los errores vienen en el campo `error`):

| Método | Ruta | Descripción | Sesión |
| --- | --- | --- | --- |
| `GET` | `/api/juegos` | Lista los juegos con su editorial y el promedio de calificaciones | No |
| `POST` | `/api/juegos` | Crea un juego (`multipart/form-data`, portada opcional en el campo `portada`: JPG, PNG o WEBP de hasta 3 MB) | Sí |
| `PUT` | `/api/juegos/:id` | Edita un juego; si llega una portada nueva, reemplaza a la anterior | Sí |
| `DELETE` | `/api/juegos/:id` | Borra el juego y su portada (`409` si tiene partidas, reseñas o colecciones) | Sí |
| `GET` | `/api/editoriales` | Lista las editoriales, cada una con `cantJuegos` | No |
| `GET` | `/api/editoriales/:id` | Devuelve una editorial | No |
| `POST` | `/api/editoriales` | Crea una editorial (`409` si el nombre ya existe, sin distinguir mayúsculas) | Sí |
| `PUT` | `/api/editoriales/:id` | Edita una editorial | Sí |
| `DELETE` | `/api/editoriales/:id` | Borra una editorial (`409` si tiene juegos) | Sí |
| `GET` | `/uploads/:archivo` | Sirve las portadas | No |

Amigos (todas requieren sesión; "yo" es siempre el usuario de la cookie):

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/amigos` | Devuelve `{ amigos, recibidas, enviadas, bloqueados }`, cada usuario con `id`, `nombre` y `fecha` |
| `GET` | `/api/amigos/usuarios?q=texto` | Busca usuarios por nombre (2 a 50 caracteres, sin distinguir mayúsculas, hasta 20 resultados), cada uno con su `relacion`: `ninguna`, `amigos`, `enviada`, `recibida` o `bloqueado` (si lo bloqueaste vos). No aparecen los usuarios que te bloquearon |
| `POST` | `/api/amigos/solicitudes` | Manda una solicitud a `{ receptorId }` (`409` si ya son amigos, ya hay una pendiente en cualquier dirección o hay un bloqueo) |
| `POST` | `/api/amigos/solicitudes/:id/aceptar` | Acepta la solicitud que te mandó el usuario `:id` |
| `POST` | `/api/amigos/solicitudes/:id/rechazar` | Rechaza la solicitud que te mandó el usuario `:id` |
| `DELETE` | `/api/amigos/solicitudes/:id` | Cancela la solicitud que le mandaste al usuario `:id` |
| `DELETE` | `/api/amigos/:id` | Elimina al usuario `:id` de tus amigos |
| `POST` | `/api/amigos/bloqueos` | Bloquea a `{ usuarioId }`: borra la amistad o solicitud que hubiera. Bloquear dos veces no da error |
| `DELETE` | `/api/amigos/bloqueos/:id` | Desbloquea al usuario `:id` (quedan sin relación) |

Rechazar o cancelar borra la fila de `amigos` (el esquema no tiene estado "rechazada"), así que después se puede volver a mandar la solicitud. Lo mismo pasa al eliminar un amigo.

Un bloqueo es una fila `bloqueada` donde el solicitante es quien bloquea. Como hay una sola fila por par, el bloqueado no puede bloquear de vuelta ni mandar solicitudes, y tampoco ve a quien lo bloqueó en la búsqueda ni en sus listas. El mensaje de error es genérico, para no revelarle que está bloqueado.

Reseñas (responden JSON; los errores vienen en el campo `error`). Cada usuario tiene como mucho una reseña por juego:

| Método | Ruta | Descripción | Sesión |
| --- | --- | --- | --- |
| `GET` | `/api/resenias` | Lista reseñas, de la más reciente a la más vieja. Filtros opcionales: `juegoId`, `autor` (`todas`, `mias` o `amigos`), `calificacionMin` (1 a 10), `orden` (`recientes` o `mejores`) y `limite` (1 a 100, por defecto 50). Cada reseña trae el juego, el usuario, `calificacion`, `texto`, `horasJugadas`, `fecha` (con hora, en UTC) y `esMia` | No (sí para `autor=mias` o `amigos`) |
| `PUT` | `/api/resenias/:juegoId` | Crea o edita tu reseña del juego con `{ calificacion, texto, horasJugadas }` (calificación del 1 al 10; texto de hasta 2000 caracteres y horas, opcionales). `201` si es nueva, `200` si la editaste; editar conserva la fecha de creación | Sí |
| `DELETE` | `/api/resenias/:juegoId` | Borra tu reseña del juego | Sí |

Validaciones de entrada:

- Nombre de usuario: entre 3 y 50 caracteres.
- Contraseña: entre 5 y 72 caracteres (72 es el límite de bcrypt).
- Código de recuperación: exactamente 67 caracteres.

Límites de intentos por IP (devuelven `429` al superarse):

| Grupo | Rutas | Límite | Qué cuenta |
| --- | --- | --- | --- |
| Login | `POST /` | 10 cada 15 minutos | Solo intentos fallidos |
| Registro | `POST /registrar` | 10 por hora | Todas las solicitudes |
| Recuperación | `/recuperar`, `/verificar`, `/cambiar-contrasena` | 10 cada 15 minutos (contador compartido) | Solo intentos fallidos |

Los contadores viven en memoria, así que se reinician al reiniciar el backend.

Partidas (todas requieren sesión; "yo" es siempre el usuario de la cookie):

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/partidas?limite=&de=` | Partidas visibles: `mias` (default), `amigos` o `todas`. Cada ítem trae `participaYo` y `amigosQueJugaron` |
| `GET` | `/api/partidas/:id` | Detalle con los jugadores (`esAmigo` por jugador). `404` si no es visible |
| `PUT` | `/api/partidas/:id` | Edita la partida (mismo body que el `POST`). Solo el creador: `403` si es visible pero no es el creador, `404` si no es visible. `200` con el detalle |
| `POST` | `/api/partidas` | Registra una partida con vos como dueño. Recibe `juegoId`, `fecha`, `duracion`, `detalles`, `yo` y `jugadores`. `201` con el detalle |
| `DELETE` | `/api/partidas/:id` | Elimina la partida. **Solo quien la creó puede borrarla**: `403` si participás pero no sos el dueño, `404` si no participás o no existe. `204` al borrar |

Reglas de negocio de partidas:

- Los nombres de **usuarios** se resuelven por coincidencia exacta.
- Los **duplicados dentro de una partida** se comparan sin distinguir mayúsculas.
- Un invitado no puede llamarse igual que un usuario registrado de la misma partida.
- No se valida la cantidad de ganadores (hay juegos cooperativos).
- La visibilidad por amigos expone la partida completa, incluidos jugadores que no son amigos de quien la mira.
- Editar y borrar son exclusivos del creador. Un amigo que no es el creador recibe `403`.

## Autenticación y recuperación de cuenta

**Contraseñas.** Se guardan hasheadas con bcrypt (12 rondas); nunca se almacenan en texto plano.

**Sesiones.** Al iniciar sesión el backend genera un token aleatorio de 32 bytes, lo guarda en la tabla `sesiones` y lo envía en la cookie `tokenSesion` (`httpOnly`, `sameSite=lax`). Sin "Recordarme" la sesión dura 12 horas y la cookie se borra al cerrar el navegador; con "Recordarme" dura 7 días. Las sesiones vencidas se eliminan cuando se detectan.

**Código de recuperación.** Al registrarse, el usuario recibe un código de 67 caracteres (cuatro bloques de 16 caracteres hexadecimales separados por guiones). Se muestra una única vez en un modal que obliga a copiarlo antes de continuar, y en la base solo se guarda su hash.

**Flujo para recuperar la cuenta** (`/recuperar`):

1. El usuario ingresa su nombre de usuario.
2. Ingresa su código de recuperación, que el backend verifica contra el hash.
3. Elige una nueva contraseña (con confirmación).
4. El backend actualiza la contraseña, **cierra todas las sesiones** del usuario y **genera un código de recuperación nuevo**, porque el anterior queda invalidado.
5. El usuario copia el código nuevo en un modal y recién entonces puede continuar al inicio de sesión.

## Base de datos

El esquema está en `backend/db/init/01_schema.sql` y los datos de ejemplo en `backend/db/init/02_seed.sql`. PostgreSQL ejecuta estos archivos solo la primera vez, cuando el volumen está vacío. Para volver a cargarlos hay que borrar el volumen con `docker compose down -v`. Lo mismo hace falta cuando cambia el esquema: por ejemplo, la fecha de las reseñas pasó de `DATE` a `TIMESTAMPTZ`, así que una base creada antes de ese cambio hay que recrearla.

| Tabla | Contenido |
| --- | --- |
| `users` | Usuarios, hash de contraseña y hash del código de recuperación |
| `sesiones` | Tokens de sesión con fecha de expiración |
| `editoriales` | Editoriales de juegos |
| `juegos` | Catálogo de juegos (jugadores, editorial, diseñador, etc.) |
| `calficaciones_juegos` | Reseñas: calificación, texto, horas jugadas y fecha con hora (`TIMESTAMPTZ`), una por usuario y juego |
| `colecciones` | Juegos de cada usuario: favoritos, deseados o tenidos |
| `partidas` | Partidas jugadas, con fecha, duración y `creador_id` (el dueño, que es quien puede eliminarla) |
| `jugadores_partidas` | Jugadores de cada partida (usuarios registrados o invitados), puntaje y facción |
| `amigos` | Solicitudes de amistad (`pendiente`, `aceptada` o `bloqueada`) |

Algunas restricciones relevantes:

- Un jugador de una partida es un usuario registrado **o** un invitado por nombre, nunca ambos ni ninguno.
- Nadie puede enviarse una solicitud de amistad a sí mismo, y un índice único evita solicitudes duplicadas entre el mismo par de usuarios, sin importar quién la envió.

El seed carga 10 usuarios de ejemplo, 5 editoriales, 20 juegos, calificaciones, 5 partidas, cada una con su dueño (`creador_id`), colecciones y relaciones de amistad.

> **Migración:** la tabla `partidas` tiene la columna `creador_id`. Las bases creadas antes de ese cambio hay que recrearlas con `docker compose down -v` y volver a levantar con `docker compose up -d --build`.

### Usuarios de ejemplo

El seed crea 10 usuarios para desarrollo (`lucia_m`, `tomas_r`, `valen_g`, `mateo_s`, `camila_p`, `nico_d`, `sofia_l`, `diego_f`, `martina_v` y `lucas_b`, con `user_id` del 1 al 10). La contraseña de cada uno es `contraseñaid` seguido de su `user_id` (por ejemplo, `lucia_m` usa `contraseñaid1`).

| user_id |nombre| Código de recuperación |
| --- | --- | --- |
| 1 | `lucia_m` |`ce121f5307237d35-a0b19ed4e031e6c3-939e46c4b3de56f8-fce68758f4babf55` |
| 2 | `tomas_r` |`100b01b240aa9186-5697decacaa8ee4f-5f2e674eef306530-290bf4c6ae1a1528` |
| 3 | `valen_g` |`c1f87d603ad96d4d-bf0442ab7f844fa7-3c6341470c76980b-8ec73a69ac69fdc7` |
| 4 | `mateo_s` |`d678fbd379d34d95-2e83e03a3461cd7f-8fa240c2a11f8905-5b023f8ac2eee4fd` |
| 5 | `camila_p` |`167210a0fc327fa8-c0637e4f3ffe74bb-e716648fc9085283-699c5eb1b26e6865` |
| 6 | `nico_d` |`9c0b9b3034cb79f6-07635d1bbf80840e-35a3999462eb0e06-aff33437cfe94b02` |
| 7 | `sofia_l` |`b1a04fa4dfbaf42f-ff33a0d3137e53bc-4ffad46fa561697a-cbacb18f07cea399` |
| 8 | `diego_f` |`a9e8e8d88797a706-9cd99b22fe7b2135-87df4b5261f75b21-28a528e3a8b2e85c` |
| 9 | `martina_v` |`f4567218bb8952aa-4ff74999d4e67f30-e208762c51ef7f37-81e961b5f3fc9ebc` |
| 10 | `lucas_b` |`a537293a2448325f-9ae0ece7c7fb4560-61699574ffaeef69-f328bcb3fe0fe41a` |

Son datos solo para desarrollo. Si cambiás la contraseña de un usuario de ejemplo con su código, ese código se invalida y se genera uno nuevo; para volver a los originales, usá `docker compose down -v` y levantá de nuevo.

## Notas de desarrollo

- **Frontend:** `./frontend` se monta en el contenedor de nginx como volumen, así que los cambios se ven al recargar la página. Si modificás `nginx.conf`, recreá el contenedor con `docker compose up -d --force-recreate frontend`.
- **Backend:** el código se copia dentro de la imagen, así que después de cambiar archivos del backend hay que reconstruir con `docker compose up -d --build`.
- **Caché del navegador:** nginx envía `Cache-Control: no-cache` para que el navegador revalide los archivos en cada carga. Aun así, si algo se comporta como una versión vieja, recargá con la caché desactivada (en las herramientas de desarrollo, pestaña Network, "Disable cache").
- **Dependencias del backend:** si agregás una, actualizá también `package-lock.json`, porque la imagen usa `npm ci`.

## Problemas frecuentes

- **El formulario se envía con los datos en la URL (`?usuario=...&contrasena=...`):** el script de la página no se cargó, casi siempre por caché o por un error de JavaScript. Abrí la consola del navegador (F12) para ver el error.
- **El frontend no puede hablar con el backend (error de CORS):** `FRONT_PORT` del `.env` debe coincidir con el puerto por el que abrís la página, y los servicios tienen que haberse reiniciado después de cambiarlo.
- **Error 429 ("Demasiados intentos"):** se alcanzó el límite de intentos. Esperá unos minutos o reiniciá el backend con `docker compose restart backend`.
- **Los cambios del esquema o del seed no se aplican:** los scripts de `db/init` solo corren con la base vacía. Usá `docker compose down -v` y volvé a levantar.
- **El puerto ya está en uso:** cambiá `FRONT_PORT` o `DB_PORT` en el `.env`.

## Integrantes

- **Jerónimo Santiago Herrera** Legajo: 116.639
- **Leonel Sebastian Fredes** Legajo: 116.571
- **Luis Bernardo Herrera** Legajo: 114.821
