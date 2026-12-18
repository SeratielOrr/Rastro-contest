# Lectura a ciegas · experimento 235

Hecha con Savant 1.4 por la API directa, en una sola llamada (`experimento/scripts/lectura-ciegas.mjs`). Recibió las respuestas de la corrida 1 de las cinco formas, los números calculados por script y las fichas resumidas. Las letras se asignaron con la semilla 235 y la lectura no las conocía. La entrada está en `ciegas/entrada.txt` y la respuesta cruda en `ciegas/respuesta.json`.

**Clave, revelada después de la lectura:** Z = A · W = B · Y = C · X = D · V = E

## ¿Alguna forma hace que los Mins suenen o decidan igual?
W es el más repetitivo en texto: casi todas sus razones son una plantilla breve del tipo «Afinidad alta y X; Y». Ejemplos: MIN-0419-02041, MIN-0419-02786 y MIN-0419-00995 comparten la misma fórmula «Afinidad alta y curioso…». V no produce texto, pero sus decisiones sí se repiten: en m1_hb17 muchos reciben read_silent con i alta, por ejemplo MIN-0419-01331 (i=0.87) y MIN-0419-02759 (i=0.96). X concentra la moda en read_silent (peso de la moda 0.8233), con razones que suelen cerrar en «prefiere comprobar detalles antes de comentar ni compartir»: MIN-0419-02628 y MIN-0419-03554. Y y Z varían más: la fracción de razones distintas es 1 y el peso de la moda ronda 0.40–0.50.

## ¿Alguna contradice las fichas?
X: MIN-0419-03696 tiene escepticismo 0.22, afinidad 0.86 y sensibilidad al precio 0.09, pero X le da ignore con i=0.99 y una razón que atribuye «baja curiosidad y paciencia». MIN-0419-01331 tiene escepticismo 0.01 y disponibilidad 857 MXN, pero X le da ignore con i=1 y la razón menciona «curiosidad mínima (0.04)». MIN-0419-00072 tiene escepticismo 0.02, pero X le da ignore con comparte=true e i=1. V: MIN-0419-00383 (sensibilidad al precio 1 y 341 MXN disponibles) recibe comment_critique con i=0.93, y MIN-0419-03522 (escepticismo 0.83) recibe comment_critique con i=0.52 pese a su alta desconfianza. En sentido inverso, MIN-0419-03660 (sensibilidad al precio 0.06, disponibilidad 1168 MXN) recibe ignore de V pese a su perfil favorable. Y: MIN-0419-03983 recibe share con alta afinidad, pero MIN-0419-07456, con escepticismo 0.84, recibe comment_critique coherente; en cambio MIN-0419-03183 recibe share pese a escepticismo 0.93. Z es el que menos contradicciones claras muestra en estos ejemplos: MIN-0419-02532 (escepticismo 0.97) recibe comment_critique y MIN-0419-03660 (escepticismo 0.11) recibe comment_support.

## Otras diferencias
Tono y longitud: W escribe frases cortas y casi telegráficas; Y y Z desarrollan más matices (precio, privacidad, curiosidad) y a veces citan cifras. V no da texto y sus decisiones son más extremas: muchos comment_critique con i alta, y algunos share con comparte=false. X es el más silencioso: en m1_hb17 llega a 0.01 de comment_support y 0.01 de comment_critique; además, su acuerdo con Z es bajo (kappa -0.0001). Y es el más variable en sentimiento (sd 0.859 y desacuerdo entre corridas de 0.3933) y el que más ignora (0.1083). Z es el más determinista en would_share (acuerdo 0.9933) y tiene la mayor entropía (2.037 en Y, 1.905 en W, 1.541 en Z). W tiene la menor coincidencia de razones entre corridas (jaccard 0.0664) y la mayor fracción de inicios distintos (0.8329).

## Qué se pierde sin texto
V y varias respuestas de X (por ejemplo MIN-0419-01681 y MIN-0419-03006) no tienen texto. Se pierde la explicación de por qué deciden: si el silencio se debe a precio, privacidad, escepticismo o simple desinterés. V se puede juzgar por sus decisiones, pero como da i alta incluso en read_silent o ignore, no se sabe si quiere probar o solo no interactúa. X sin texto es aún más opaco: solo se ve la acción, no si contradice o matiza la ficha. También se pierde evaluar si el texto usa bien los rasgos; para V no se puede calcular ni la fracción de razones distintas.

## Preferencia del lector (seguridad: media)
Usaría Z: es el que muestra razones más variadas (fracción de razones distintas 1, jaccard bajo 0.1357), la segunda entropía más alta (1.5407) y buena coherencia con las fichas (rho 0.6704, signos 6/6). Y tiene más entropía (2.037) y también 6/6, pero su sentimiento es más ruidoso entre corridas (diferencia de 0.3933) y su acuerdo de reacción es bajo (0.5333). W es menos variado en texto y X es demasiado silencioso y contradice fichas. No usaría V por su falta de texto y sus decisiones extremas.

## Ejemplos
- **W** · MIN-0419-02041: Razón de plantilla: «Afinidad alta y curioso…»; se repite en otros Mins con mínima variación.
- **X** · MIN-0419-03696: Ficha favorable (escepticismo 0.22, sensibilidad al precio 0.09), pero X da ignore con i=0.99 y atribuye baja curiosidad y paciencia.
- **X** · MIN-0419-01331: Escepticismo 0.01 y 857 MXN disponibles; X da ignore con i=1 y menciona curiosidad mínima de 0.04.
- **V** · MIN-0419-00383: Sensibilidad al precio 1 y 341 MXN disponibles; V da comment_critique con i=0.93.
- **V** · MIN-0419-03660: Sensibilidad al precio 0.06 y 1168 MXN; V da ignore pese al perfil favorable.
- **Y** · MIN-0419-03183: Escepticismo 0.93; Y da share con i=0.5, lo que no encaja con su alta desconfianza.
- **Z** · MIN-0419-02532: Escepticismo 0.97; Z da comment_critique, coherente con la ficha.
- **Z** · MIN-0419-03660: Escepticismo 0.11; Z da comment_support, coherente con la ficha.

---
*Esto es una interpretación del modelo, no una medición. Las cifras que cita la lectura vienen de `numeros.json`. Cruce con la evidencia: la lectura atribuye mal algunas cifras. Por ejemplo, dice que la entropía de 1.54 de Z (= A) es «la segunda más alta», cuando es la más baja entre A, B y C. Las cifras correctas están en `tablas.md`.*
