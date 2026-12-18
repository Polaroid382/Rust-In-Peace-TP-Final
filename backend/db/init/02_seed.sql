-- 1. 10 usuarios (user_id 1..10)
INSERT INTO users (nombre, pass_hash, hash_codigo_recuperacion) VALUES
('lucia_m', '$2b$12$1cZejITO26XUaRHgs9PJMuog2PwYfmTCLcbbgbEadELGDLj38KSJe', '$2b$12$3Ub4r8YVi6kPnvbkdMZSPuHUPlhTBXXcOedqNSQB6jejRpMjb34xW'),
('tomas_r', '$2b$12$vgezIg9lWBKRkfV8cFjKouLWouS3qb7p9ez5O.q/.7DlOjLR44tIe', '$2b$12$PZO.NJafNCh7PPYtMgjAVeJloeAlTNYYRlBR4q7NQze/mXJ/Hou86'),
('valen_g', '$2b$12$zx0qLTmKOUCSKM7pzAR.Tub0YBISMPqvqQGdT/jSVgNRApYSlBoU.', '$2b$12$wX9C7LBycOtnurk6MM/0HuK3OWRBaZW.AtIJiyho/FfUFMgqRF4PC'),
('mateo_s', '$2b$12$LvSI9bLzCe43CDxTZkArdeoTeFEucz9uh2E76f9eLfDi1nMJ5enb6', '$2b$12$Mk.AT9rtaVyBXC8EsmaLXOdLL84wOUqd7gbzTQSjzg1VR.gty8ely'),
('camila_p', '$2b$12$eNOXOwksqYdrTRQDYtky.OQBCAaLxwZWcIP8016gwYdEY3k9egnZa', '$2b$12$q7DRtr/b/Hbbkxwmy.u16e4LKehUdcMfov6JzBQeMG1HnMMr5CYSC'),
('nico_d', '$2b$12$T0QGAptcRbJQr7Sn4w70QOz6kGk6TYRZY9mcT40U361fu0eT46B6e', '$2b$12$2IlIRGxgNntenzDPhAHtNOTVtsSjzIyxKUZ0jmdgaOODc5MR4qOEO'),
('sofia_l', '$2b$12$ZFkfo46auXP6eNEzv/2OiebvQaaEF/VhyYb09kJnZNfBF/jWJozFC', '$2b$12$eDRle4C697.5D9st7rM6o.5uIHaEpbgAJchXryoS3R4JWQXHipEem'),
('diego_f', '$2b$12$GMC6ngOwz2mTkMlKzbzsYOH5YpcxBhOPxgAH/HSThyhaVrGgfgrHS', '$2b$12$KEho2uURxWWqNBxscDOKkOWdNfyZ3pPvGLRITAxQm4TjeoPUIplGu'),
('martina_v', '$2b$12$9/jSOJbhcEjQJokwoz/RYuNj23okVT00XSPrzxnADREDzHzwQMLh.', '$2b$12$5x4CZS2Qk7tvXduGy2Zd2OG2F2R6/NGI8/mO8DNMGmpgNGo5mQMLO'),
('lucas_b', '$2b$12$RBf0.i91AiXMM5jgCDlMH.i3Ppy6Byon6Ods.k/TFVdLzIxwuT6uW', '$2b$12$BFdonlB2cMREHImT.nC2LezvjoUZ5JOJV6JVelA86Wi8eIbPh8IM2');

-- 2. 5 editoriales (editorial_id 1..5)
INSERT INTO editoriales (nombre, nacionalidad, anio_fundacion, sitio_web, correo) VALUES
('Devir', 'España', 1987, 'https://devir.es', 'contacto@devir.es'),
('Asmodee', 'Francia', 1995, 'https://www.asmodee.com', 'info@asmodee.com'),
('Maldon', 'Argentina', 2016, 'https://maldon.com.ar', 'hola@maldon.com.ar'),
('Catan Studio', 'Estados Unidos', 2015, 'https://www.catanshop.com', 'soporte@catanshop.com'),
('Kosmos', 'Alemania', 1822, 'https://www.kosmos.de', 'service@kosmos.de');

-- 3. 20 juegos (juego_id 1..20)
INSERT INTO juegos (nombre, anio_lanzamiento, editorial_id, diseniador, min_jugadores, max_jugadores, decripcion, puntos_victoria, admite_empate,portada) VALUES
('Catan', 1995, 4, 'Klaus Teuber', 3, 4, 'Comercio y expansión en la isla de Catan.', 10, false, 'catan.webp'),
('Carcassonne', 2000, 1, 'Klaus-Jürgen Wrede', 2, 5, 'Colocación de losetas para formar ciudades, caminos y campos.', NULL, true, 'carcassonne.webp'),
('Azul', 2017, 2, 'Michael Kiesling', 2, 4, 'Draft de azulejos inspirados en el palacio de Évora.', NULL, true, 'azul.webp'),
('7 Wonders', 2010, 2, 'Antoine Bauza', 2, 7, 'Desarrollo de civilizaciones mediante draft de cartas.', NULL, false, '7-wonders.webp'),
('Pandemic', 2008, 2, 'Matt Leacock', 2, 4, 'Juego cooperativo para contener cuatro brotes globales.', NULL, false, 'pandemic.webp'),
('Codenames', 2015, 1, 'Vlaada Chvátil', 2, 8, 'Adivinar palabras clave por equipos a partir de pistas.', NULL, false, 'codenames.webp'),
('Splendor', 2014, 2, 'Marc André', 2, 4, 'Gestión de gemas y desarrollo de tarjetas de nobleza.', 15, true, 'splendor.webp'),
('Wingspan', 2019, 1, 'Elizabeth Hargrave', 1, 5, 'Motor de cartas centrado en atraer aves a reservas naturales.', NULL, true, 'wingspan.webp'),
('Terraforming Mars', 2016, 1, 'Jacob Fryxelius', 1, 5, 'Transformación de Marte en un planeta habitable.', NULL, true, 'terraforming-mars.webp'),
('Root', 2018, 2, 'Cole Wehrle', 2, 4, 'Conflicto asimétrico en el bosque con facciones distintas.', 30, false, 'root.webp'),
('Taco Gato Cabra Queso Pizza', 2019, 3, 'Dave Campbell', 2, 8, 'Juego rápido de reflejos y cartas.', NULL, false, 'taco-gato-cabra-queso-pizza.webp'),
('Aventureros al Tren', 2004, 2, 'Alan R. Moon', 2, 5, 'Conexión de rutas ferroviarias en el mapa.', NULL, false, 'aventureros-al-tren.webp'),
('Dixit', 2008, 2, 'Jean-Louis Roubira', 3, 8, 'Asociación de ideas a partir de cartas ilustradas.', 30, true, 'dixit.webp'),
('Everdell', 2018, 1, 'James A. Wilson', 1, 4, 'Construcción de una ciudad de criaturas del bosque.', NULL, true, 'everdell.webp'),
('Cascadia', 2021, 1, 'Randy Flynn', 1, 4, 'Combinación de losetas de hábitat y fichas de fauna.', NULL, true, 'cascadia.webp'),
('Dominion', 2008, 1, 'Donald X. Vaccarino', 2, 4, 'Pionero del deck-building con mazos modulares.', NULL, true, 'dominion.webp'),
('The Crew', 2019, 5, 'Thomas Sing', 2, 5, 'Juego cooperativo de bazas con misiones espaciales.', NULL, false, 'the-crew.webp'),
('Patchwork', 2014, 5, 'Uwe Rosenberg', 2, 2, 'Duelo de encajar piezas de tela en un tablero personal.', NULL, true, 'patchwork.webp'),
('Scout', 2019, 1, 'Kei Kajino', 2, 5, 'Juego de escaleras donde no puedes reordenar tu mano.', NULL, false, 'scout.webp'),
('Hansa Teutonica', 2009, 1, 'Andreas Steding', 3, 5, 'Control de rutas comerciales en la Liga Hanseática.', 20, true, 'hansa-teutonica.webp');

-- 4. 10 calificaciones de juegos
INSERT INTO calficaciones_juegos (juego_id, user_id, calificacion, reseña, fecha, horas_jugadas) VALUES
(1, 1, 9, 'Clásico infaltable para cerrar la noche.', '2026-08-10 21:47:00-03', 18),
(2, 1, 8, 'Muy fácil de explicar y siempre tenso al final.', '2026-08-15 23:12:00-03', 12),
(3, 2, 9, 'Componentes hermosos y decisiones apretadas.', '2026-09-01 18:30:00-03', 14),
(4, 3, 8, 'Ágil incluso a 5 o 6 jugadores.', '2026-09-04 22:05:00-03', 20),
(5, 4, 9, 'Gran tensión cooperativa hasta el último turno.', '2026-09-10 20:18:00-03', 11),
(6, 5, 8, 'Ideal para grupos grandes y risas.', '2026-09-12 00:41:00-03', 9),
(8, 6, 10, 'Tema precioso y combos muy satisfactorios.', '2026-09-18 16:55:00-03', 25),
(10, 7, 9, 'Cada facción se siente como otro juego.', '2026-09-22 23:36:00-03', 30),
(15, 8, 9, 'Relajante pero con buenas decisiones tácticas.', '2026-10-02 11:20:00-03', 8),
(17, 9, 8, 'Misiones progresivas muy bien logradas.', '2026-10-05 19:08:00-03', 10);

-- 5. 5 partidas (creador_id = dueño; el dueño siempre participa como jugador)
INSERT INTO partidas (juego_id, creador_id, cant_jugadores, detalles, fecha, duracion) VALUES
(1, 1, 4, 'Partida de jueves en casa de Lucía.', '2026-10-10', '01:25:00'),
(3, 2, 3, 'Tarde de café y azulejos.', '2026-10-14', '00:50:00'),
(4, 3, 5, 'Mesa de cinco en el club.', '2026-10-18', '01:05:00'),
(5, 1, 4, 'Derrota en el último mazo de epidemias.', '2026-10-22', '00:55:00'),
(8, 6, 2, 'Partida tranquila de domingo.', '2026-10-25', '01:15:00');

INSERT INTO jugadores_partidas (partida_id, user_id, nombre_inv, puntaje, es_ganador, faccion_o_personaje) VALUES
-- Partida 1 (Catan - 4 jugadores)
(1, 1, NULL, 10, true, 'Rojo'),
(1, 2, NULL, 8, false, 'Azul'),
(1, 3, NULL, 7, false, 'Naranja'),
(1, 4, NULL, 6, false, 'Blanco'),
-- Partida 2 (Azul - 3 jugadores)
(2, 2, NULL, 64, false, NULL),
(2, 5, NULL, 71, true, NULL),
(2, 6, NULL, 58, false, NULL),
-- Partida 3 (7 Wonders - 5 jugadores)
(3, 3, NULL, 52, false, 'Babilonia'),
(3, 6, NULL, 59, true, 'Éfeso'),
(3, 7, NULL, 47, false, 'Giza'),
(3, 8, NULL, 45, false, 'Rodas'),
(3, 9, NULL, 54, false, 'Olimpia'),
-- Partida 4 (Pandemic - 4 jugadores)
(4, 1, NULL, NULL, false, 'Médica'),
(4, 4, NULL, NULL, false, 'Investigadora'),
(4, 7, NULL, NULL, false, 'Especialista en cuarentena'),
(4, 10, NULL, NULL, false, 'Operadora de envíos'),
-- Partida 5 (Wingspan - 2 jugadores)
(5, 6, NULL, 86, true, NULL),
(5, 9, NULL, 81, false, NULL);

-- 6. Una colección por cada usuario (10 registros, uno por user_id)
INSERT INTO colecciones (user_id, juego_id, fecha, es_favorito, es_deseado, es_tenido) VALUES
(1, 1, '2026-07-01', true, false, true),
(2, 3, '2026-07-05', true, false, true),
(3, 4, '2026-07-10', false, false, true),
(4, 5, '2026-07-12', true, false, true),
(5, 6, '2026-07-15', false, false, true),
(6, 8, '2026-07-20', true, false, true),
(7, 10, '2026-07-25', true, false, true),
(8, 15, '2026-08-01', false, true, false),
(9, 17, '2026-08-03', false, false, true),
(10, 12, '2026-08-08', true, false, true);

-- 7. 15 relaciones de amistad (estados: 'pendiente', 'aceptada', 'bloqueada')
INSERT INTO amigos (solicitante_id, receptor_id, estado_solicitud, fecha) VALUES
(1, 2, 'aceptada', '2026-06-01'),
(1, 3, 'aceptada', '2026-06-03'),
(1, 4, 'aceptada', '2026-06-05'),
(2, 5, 'aceptada', '2026-06-08'),
(2, 6, 'pendiente', '2026-06-10'),
(3, 6, 'aceptada', '2026-06-12'),
(3, 7, 'aceptada', '2026-06-15'),
(4, 7, 'aceptada', '2026-06-18'),
(4, 10, 'aceptada', '2026-06-20'),
(5, 8, 'pendiente', '2026-06-22'),
(6, 9, 'aceptada', '2026-06-25'),
(7, 8, 'pendiente', '2026-06-28'),
(7, 9, 'aceptada', '2026-07-02'),
(8, 10, 'bloqueada', '2026-07-05'),
(9, 10, 'pendiente', '2026-07-09');
