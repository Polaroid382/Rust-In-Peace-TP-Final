CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    nombre UNIQUE NOT NULL VARCHAR(50),
    pass NOT NULL VARCHAR(255),
);

CREATE TABLE editoriales (
    editorial_id SERIAL PRIMARY KEY,
    nombre UNIQUE NOT NULL VARCHAR(50),
    nacionalidad VARCHAR(45),
    anio_fundacion INTEGER,
    sitio_web VARCHAR(255),
    correo  VARCHAR(60),
);

CREATE TABLE juegos (
    juego_id SERIAL PRIMARY KEY,
    nombre NOT NULL VARCHAR(50),
    anio_lanzamiento INTEGER,
    editorial_id INTEGER NOT NULL REFERENCES editoriales(editorial_id),
    diseniador VARCHAR(50),
    min_jugadores INTEGER NOT NULL,
    max_jugadores INTEGER NOT NULL,
    decripcion TEXT,
    puntos_victoria INTEGER,
);

CREATE TABLE calficaciones_juegos (
    juego_id INTEGER NOT NULL REFERENCES juegos(juego_id),
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    PRIMARY KEY (juego_id, user_id),
    calificacion INTEGER NOT NULL,
    reseña TEXT,
    fecha DATE NOT NULL,
    horas_jugadas INTEGER,
);

CREATE TABLE partidas (
    partida_id SERIAL PRIMARY KEY,
    juego_id INTEGER NOT NULL REFERENCES juegos(juego_id),
    cant_jugadores INTEGER NOT NULL,
    detalles TEXT,
    fecha DATE NOT NULL,
    duracion TIME,
);

CREATE TABLE colecciones (
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    juego_id INTEGER NOT NULL REFERENCES juegos(juego_id),
    PRIMARY KEY (user_id, juego_id),
    fecha DATE NOT NULL,
    es_favorito BOOLEAN,
    es_deseado BOOLEAN,
    es_tenido BOOLEAN,
);

CREATE TABLE jugadores_partidas (
    partida_id INTEGER NOT NULL REFERENCES partidas(partida_id),
    user_id INTEGER REFERENCES users(user_id),
    nombre_inv VARCHAR(75),
    puntaje INTEGER,
    es_ganador BOOLEAN,
    faccion_o_personaje VARCHAR(50), 
);

CREATE TABLE amigos (
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    amigo_id INTEGER NOT NULL REFERENCES users(user_id),
    PRIMARY KEY (user_id, amigo_id),
    estado_solicitud BOOLEAN,
    fecha DATE,
    -- Nadie puede enviarse una solicitud a sí mismo
    CONSTRAINT chk_no_auto_amistad CHECK (solicitante_id <> receptor_id),

    -- Estados válidos de la relación
    CONSTRAINT chk_estado_amistad CHECK (
        estado IN ('pendiente', 'aceptada', 'rechazada', 'bloqueada')
    )
);