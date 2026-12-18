// Each row is an independent script, replayed in different venues. Neither
// rumors nor outcomes in these scripts introduce new product specifications.
export const scenarios = [
	[
		"Me dijeron que bastan 79 pesos para todos los conciertos del verano.",
		"Con un pago cubrimos todas las fechas, incluso la clausura.",
		"En caja entendimos que ese precio es por álbum y evento.",
		"¿Tenemos que pedir factura aparte para cada fecha?",
		"Dejamos en pausa la compra hasta recibir un desglose por evento.",
	],
	[
		"En las gradas no hay señal, pero guardé dos fotos en mi móvil.",
		"Varios logramos guardar las fotos sin internet desde la tribuna.",
		"Guardarlas aquí funciona. El resto del grupo todavía no las recibe.",
		"¿Cómo sabemos cuáles siguen pendientes en nuestro teléfono?",
		"Acordamos llevar la cuenta y contrastarla al regresar al hotel.",
	],
	[
		"Si mandan el enlace en el boleto, cualquiera podría entrar al álbum.",
		"Me preocupa que compartan el enlace de invitados fuera del grupo.",
		"En la prueba solo tuvimos acceso con una invitación. No ensayamos reenviarla.",
		"¿Cómo quitamos una invitación enviada al correo equivocado?",
		"Solicitamos por escrito el proceso de revocación. Sigue sin respuesta.",
	],
	[
		"El fotógrafo dice que vio las fotos de otros antes de recuperar la señal.",
		"Ya quedó confirmado que se pueden recibir fotos nuevas sin red.",
		"Esas fotos estaban en la galería desde ayer. La de hoy sigue en espera.",
		"¿Podemos probar con una toma nueva y dos dispositivos distintos?",
		"Repetimos la toma con un reloj a cuadro. Solo llegó al volver la conexión.",
	],
	[
		"El icono de nube me hace pensar que esto sustituye mi respaldo.",
		"Dicen que al salir podemos borrar las fotos de la cámara sin perder nada.",
		"Nadie ha verificado que se guarde una copia con la resolución original.",
		"¿Quién responde si el archivo que bajamos pesa menos?",
		"El equipo conservará las tarjetas de memoria hasta revisar los originales.",
	],
	[
		"El álbum de muestra tarda en abrir y la cuadrícula se ve cortada.",
		"En la pantalla pequeña faltan dos fotos de la última fila.",
		"Al girar mi teléfono las veo. Tal vez solo queden fuera de la pantalla.",
		"¿Tendrá que desplazarse todo el grupo para localizar su foto?",
		"Anexamos capturas verticales y horizontales al reporte de diseño.",
	],
	[
		"Nos pidieron poner los nombres de los niños debajo de cada imagen.",
		"Para compartir con las familias dicen que hay que identificar a cada menor.",
		"Esa instrucción salió de la escuela. No figura en el aviso del álbum.",
		"¿Quién revisa los permisos de imagen antes de publicar las fotos?",
		"El comité escolar suspendió la publicación mientras reúne los permisos.",
	],
	[
		"Dicen que al comprar el álbum llega también una copia impresa.",
		"Vamos a incluir la impresión de las fotos en la cuota de entrada.",
		"En el anuncio solo leí el precio de un álbum compartido.",
		"¿Y si la impresión se cobra por separado según el tamaño?",
		"Pedimos otra cotización a la imprenta y retiramos esa línea del cartel.",
	],
	[
		"Mi teléfono marca poca batería y todavía tengo las fotos en espera.",
		"El turno de noche necesita un cargador para completar la sincronización.",
		"El área de prensa nos presta dos enchufes al terminar el evento.",
		"¿Qué pasa con los archivos pendientes si se apaga el equipo?",
		"Reservamos una batería externa. La prueba de apagado quedó pendiente.",
	],
	[
		"Si no tengo saldo, usaré el wifi del salón al cierre.",
		"Esperen a la salida para compartir todo desde la red del local.",
		"El wifi de invitados se desconecta media hora antes del cierre.",
		"¿Habrá otra red disponible después del último turno?",
		"Recepción ofreció acceso al vestíbulo durante el desmontaje.",
	],
	[
		"Subí una panorámica dos veces porque la primera parecía detenida.",
		"Hay fotos repetidas en el álbum desde que volvimos a tener internet.",
		"Las dos copias tienen nombres distintos. Falta averiguar si son iguales.",
		"¿Quién puede retirar los duplicados sin afectar el resto del álbum?",
		"La persona responsable comparará las tomas con el archivo de cámara.",
	],
	[
		"El grupo que llegó tarde no recibió el enlace de invitación.",
		"Sin el mensaje inicial los voluntarios nuevos no saben dónde aportar fotos.",
		"El código del cartel apunta al programa de actividades, no al álbum.",
		"¿Podemos imprimir una invitación distinta para cada turno?",
		"Dejamos una lista de distribución en manos de cada coordinador.",
	],
	[
		"En la muestra el fondo es oscuro y la letra de las instrucciones muy pequeña.",
		"La mitad del taller confunde el botón para guardar con el de compartir.",
		"En el proyector los letreros sí se distinguen. Revisemos los móviles.",
		"¿Se podrá usar la galería con un lector de pantalla?",
		"Agendamos una sesión de accesibilidad con dos teléfonos prestados.",
	],
	[
		"Mi equipo pasó una foto por proximidad con los datos apagados.",
		"Les cuento que aquí compartimos imágenes aunque no haya señal.",
		"Lo hicimos con el menú del teléfono. En el álbum sigue faltando esa foto.",
		"¿Cómo distinguimos el envío directo de la sincronización del grupo?",
		"El instructor separó ambas demostraciones y actualizó la hoja de prácticas.",
	],
] as const;

export const venues = [
	[
		"el teatro del río",
		"En el ensayo general usamos dos móviles prestados por producción.",
	],
	[
		"el centro de artes",
		"Los talleres de la tarde comparten un solo módulo de registro.",
	],
	[
		"la feria del libro",
		"Cada editorial designó a una persona para reunir los retratos.",
	],
	[
		"el festival del maíz",
		"En la plaza principal se reúnen los comités de cinco localidades.",
	],
	[
		"el parque lineal",
		"El equipo recorre seis estaciones y termina junto al quiosco.",
	],
	[
		"la casa de cultura",
		"Los monitores dejan constancia de cada acuerdo en la libreta de sala.",
	],
	[
		"la muestra de cine",
		"La última función termina cuando ya se ha retirado la mayoría del personal.",
	],
	[
		"el jardín botánico",
		"Los guías tienen una hora para entregar el material de cada recorrido.",
	],
	[
		"la explanada norte",
		"En el puesto de información hay un teléfono por turno y un portátil.",
	],
	[
		"el encuentro de coros",
		"Participaron familias invitadas por las tres agrupaciones del barrio.",
	],
] as const;
