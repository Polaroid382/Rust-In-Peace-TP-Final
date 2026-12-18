CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL,
    pass_hash VARCHAR(256) NOT NULL,
    hash_codigo_recuperacion VARCHAR(256) NOT NULL
);

CREATE TABLE editoriales (
    editorial_id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL,
    nacionalidad VARCHAR(45),
    anio_fundacion INTEGER,
    sitio_web VARCHAR(255),
    correo  VARCHAR(60)
);

CREATE TABLE juegos (
    juego_id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL,
    anio_lanzamiento INTEGER,
    editorial_id INTEGER NOT NULL REFERENCES editoriales(editorial_id),
    diseniador VARCHAR(50),
    min_jugadores INTEGER NOT NULL,
    max_jugadores INTEGER NOT NULL,
    decripcion TEXT,
    puntos_victoria INTEGER,
    admite_empate BOOLEAN,
    portada VARCHAR(255)
);

CREATE TABLE calficaciones_juegos (
    juego_id INTEGER NOT NULL REFERENCES juegos(juego_id),
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    PRIMARY KEY (juego_id, user_id),
    calificacion INTEGER NOT NULL,
    reseña TEXT,
    -- Fecha y hora de la reseña (con zona horaria, para poder mostrar la hora)
    fecha TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    horas_jugadas INTEGER
);

CREATE TABLE partidas (
    partida_id SERIAL PRIMARY KEY,
    juego_id INTEGER NOT NULL REFERENCES juegos(juego_id),
    creador_id INTEGER NOT NULL REFERENCES users(user_id),
    cant_jugadores INTEGER NOT NULL,
    detalles TEXT,
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,
    duracion TIME
);

CREATE TABLE colecciones (
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    juego_id INTEGER NOT NULL REFERENCES juegos(juego_id),
    PRIMARY KEY (user_id, juego_id),
    fecha DATE NOT NULL,
    es_favorito BOOLEAN,
    es_deseado BOOLEAN,
    es_tenido BOOLEAN
);

CREATE TABLE jugadores_partidas (
    partida_id INTEGER NOT NULL REFERENCES partidas(partida_id),
    user_id INTEGER REFERENCES users(user_iD) DEFAULT NULL ,
    nombre_inv VARCHAR(75) DEFAULT NULL,
    puntaje INTEGER,
    es_ganador BOOLEAN,
    faccion_o_personaje VARCHAR(50),

    --Aseguro que exista user_id o nombre_inv, entre dos bool '<>' es un XOR

    CONSTRAINT chk_user_o_inv CHECK ((user_id IS NULL) <> (nombre_inv IS NULL))
);

CREATE TABLE amigos (
    solicitante_id INTEGER NOT NULL REFERENCES users(user_id),
    receptor_id INTEGER NOT NULL REFERENCES users(user_id),
    PRIMARY KEY (solicitante_id, receptor_id),
    estado_solicitud TEXT DEFAULT 'pendiente',
    fecha DATE NOT NULL DEFAULT CURRENT_DATE,

    -- Nadie puede enviarse una solicitud a sí mismo
    CONSTRAINT chk_no_auto_amistad CHECK (solicitante_id <> receptor_id),

    -- Estados válidos de la relación
    CONSTRAINT chk_estado_amistad CHECK (
        estado_solicitud IN ('pendiente', 'aceptada', 'bloqueada')
    )
);

CREATE TABLE sesiones (
    token VARCHAR(128) PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    creada_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expira_en TIMESTAMPTZ NOT NULL
);

CREATE UNIQUE INDEX idx_amigos
    ON amigos (LEAST(solicitante_id, receptor_id), GREATEST(solicitante_id, receptor_id));

--Indexo la tabla amigos, ordena los pares para impedir que se carguen solicitudes duplicadas.
