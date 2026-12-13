/* Contenido del concurso: las 21 preguntas definitivas, sin cambiar la redacción. */
window.QDATA = {
  PLAYERS: ['Cristina', 'Jorge', 'Alba'],
  COLORS: { Cristina: '#ff4fa3', Jorge: '#22d3ee', Alba: '#ffd23f' },
  LETTERS: ['A', 'B', 'C', 'D'],
  TIME_CLOSED: 45,   // segundos de cuenta atrás en preguntas con opciones
  TIME_OPEN: 90,     // segundos en preguntas abiertas
  TIME_FLASH: 15,    // ronda final
  TIME_TIE: 15,      // desempate
  ROUNDS: [
    { who: 'Cristina', q: [
      { t: 'Cristina se despierta y descubre que se ha hecho viral por un vídeo. ¿Qué creéis que está haciendo en el vídeo?', open: true },
      { t: 'Si Cristina tuviera que fingir que sabe muchísimo de un tema durante una cena, ¿de qué tema hablaría?', open: true },
      { t: 'Si Cristina tuviera que elegir a un famoso para acompañarla a una cena y hacerse amiga suya, ¿a quién elegiría?', open: true },
      { t: 'Si Cristina tuviera que sobrevivir una semana en una casa con tres personas que no soporta, ¿qué sería lo primero que haría?', open: true },
      { t: 'Le dan un micrófono en mitad de una boda y le dicen que puede decir lo que quiera. ¿Qué suelta?', open: true }
    ] },
    { who: 'Jorge', q: [
      { t: 'Jorge aparece mañana en las noticias. ¿Qué titular creéis que protagoniza?', open: true },
      { t: 'Si Jorge tuviera que salir en un programa de televisión contando una anécdota de su vida, ¿qué historia contaría?', open: true },
      { t: 'Si Jorge pudiera intercambiarse la vida durante 24 horas con un famoso, ¿con quién lo haría?', open: true },
      { t: 'Si Jorge tuviera que organizar una escapada de fin de semana para los tres y no pudiera decir adónde vais, ¿dónde acabaríais y qué habría organizado?', open: true },
      { t: 'Si Jorge tuviera que hacerse famoso mañana, ¿qué marca o aplicación sería su patrocinador oficial y por qué?', open: true }
    ] },
    { who: 'Alba', q: [
      { t: 'Alba entra en una tienda y le dicen que puede llevarse gratis todo lo que consiga meter en una bolsa en 60 segundos. ¿Qué es lo primero que coge?', open: true },
      { t: 'Si Alba tuviera que abandonar su vida actual y empezar de cero en otro país mañana, ¿qué tres cosas se llevaría?', open: true },
      { t: 'La graban durante 24 horas sin que lo sepa y tienen que ponerle un título al documental. ¿Cómo se llamaría?', open: true },
      { t: 'Si Alba pudiera leer la mente de una persona durante una noche, ¿a quién elegiría y qué querría descubrir?', open: true },
      { t: 'Si Alba tuviera que elegir a un famoso para que fuese su pareja en un reality de convivencia durante un mes, ¿a quién elegiría?', open: true }
    ] }
  ],
  /* Ronda final «El todo o nada»: dos preguntas por protagonista, en orden aleatorio. */
  FLASH: [
    { who: 'Cristina', t: 'Si Cristina tuviera que confesar una cosa en un polígrafo, ¿qué sería más probable que saliera?', o: [
      'Que alguna vez ha fingido que le caía bien alguien.',
      'Que ha cotilleado algo que prometió no contar.',
      'Que ha dicho «ya voy» estando todavía en casa.',
      'Que tiene una opinión bastante fuerte sobre alguien de la familia.'] },
    { who: 'Cristina', t: 'Si Cristina tuviera que elegir un castigo para uno de nosotros, ¿cuál sería?', o: [
      'Una semana haciendo todos los recados.',
      'Un mes sin salir de fiesta.',
      'Tener que escuchar sus consejos sin rechistar.',
      'Invitar a toda la familia a comer.'] },
    { who: 'Jorge', t: 'Si Jorge tuviera que borrar una noche de su vida para siempre, ¿qué motivo sería el más probable?', o: [
      'Una borrachera histórica.',
      'Un mensaje que nunca debería haber enviado.',
      'Una vergüenza delante de demasiada gente.',
      'Una decisión que parecía buena idea a las cinco de la mañana.'] },
    { who: 'Jorge', t: 'Si Jorge fuera detenido y tuviera que llamar a uno de nosotros, ¿a quién llamaría primero?', o: [
      'A Cristina, para que lo saque del apuro.',
      'A Alba, para que investigue qué ha pasado.',
      'A un amigo, porque la familia no puede enterarse.',
      'A nadie, porque intentaría solucionarlo él solo.'] },
    { who: 'Alba', t: 'Si Alba tuviera que elegir qué escándalo protagonizar en una revista del corazón, ¿cuál sería?', o: [
      'Se descubre que está saliendo con un famoso.',
      'La pillan en una escapada romántica secreta.',
      'Se filtran unos mensajes que no estaban destinados a hacerse públicos.',
      'Se descubre que lleva meses viviendo una doble vida.'] },
    { who: 'Alba', t: 'Alba viaja 30 años al futuro y puede descubrir una sola cosa sobre su vida. ¿Qué querría saber?', o: [
      'Si se ha hecho millonaria.',
      'Con quién está casada y cómo lo conoció.',
      'Dónde vive y qué vida lleva.',
      'Qué ha sido de todas las personas que conoce ahora.'] }
  ],
  /* Desempate: opciones ordenadas de menos a más, para poder medir quién se acerca más. {P} = protagonista. */
  TIE: [
    { t: '¿Cuánto tarda {P} en arreglarse para una cena importante?', o: ['Menos de 15 minutos', 'Media hora', 'Una hora', 'Más de una hora… y aun así llega tarde'] },
    { t: 'Si {P} dice «llego en cinco minutos», ¿cuánto tarda de verdad?', o: ['Cinco minutos, ni uno más', 'Un cuarto de hora', 'Media hora larga', 'Más de una hora'] },
    { t: '¿Cuántas veces mira {P} el móvil durante una cena familiar?', o: ['Ninguna', 'De 1 a 5', 'De 6 a 15', 'No lo suelta en toda la cena'] },
    { t: '¿Cuántas alarmas se pone {P} para levantarse un lunes?', o: ['Una y se levanta', 'Dos o tres', 'De cuatro a seis', 'Más de seis'] },
    { t: '¿A qué hora se iría {P} a dormir en Nochevieja?', o: ['Antes de la una', 'Entre la una y las tres', 'Entre las tres y las seis', 'Desayuna churros y luego ya se verá'] },
    { t: '¿Cuántos audios de WhatsApp manda {P} en un día normal?', o: ['Ninguno, solo escribe', 'Uno o dos', 'De tres a diez', 'Es un pódcast andante'] }
  ],
  INTRO: 'Bienvenidos al concurso en el que vamos a descubrir quién presta atención, quién vive en su propio mundo y quién conoce a su familia bastante menos de lo que presume.',
  SUB: 'En esta familia se sabe demasiado... o eso creemos.'
};
