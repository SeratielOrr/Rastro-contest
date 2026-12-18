# Mins 1.0 · Mapa del contexto (item 242)

Rama `mins-1-0`, sale de `mins-deciden` en 2fe7f9d. Lo de otras ramas solo se leyó con `git show`.

## 1. Qué es Rastro
- **Producto:** un laboratorio de campañas. Simula una sociedad de personas sintéticas (los **Mins**) que ven una propuesta (un anuncio, una publicación de un contacto), reaccionan (comparten, apoyan, critican, ignoran o leen en silencio) y deciden si la prueban. El objetivo es encontrar dónde cambia o se pierde la promesa de un producto antes de lanzarlo.
- **Piezas** (`rastro-app`, ramas `mexico-datos` y `ciudad-mins`):
  - **Nimbo** (`/`): caso guiado con la ciudad ilustrada; Savant leyó 1,105 publicaciones en una petición y encontró el mismo hilo en los dos mundos (Kit-ContextMax).
  - **Campaña** (`/?campana`): formulario, lugares («¿Dónde vive tu población?»), ficha contra el país, roles en el hogar e informe (`src/campaign/places.ts`, `roles.ts`, con `mx-2024-lugares.json`, formato `mx-lugares-1`).
  - **Bolsillo · 10,000 Mins** (`/ciudad`, rama `ciudad-mins`): ciudad isométrica de 10 barrios × 10 manzanas × 10 edificios × 10 viviendas, generada por script con la semilla 419; cero inferencia. Bolsillo B: 6,583 alcanzados, 607 autores, 1,103 entregas sociales.
- **Campañas de prueba:** **Bolsillo** (app de educación financiera, 149 MXN, «Probar un presupuesto de ejemplo»; titulares A «¡Controla tus gastos ahora! Ahorro garantizado.» y B «Prueba un plan de ahorro de 7 días con tus gastos.») y **Nimbo** (álbum de fotos; la promesa «guardar sin conexión» que se vuelve «enviar sin conexión»).
- **Concurso #BuiltWithSavant / ContextMax:** cierra el 15-dic a las 23:59 PT. La tesis que falta probar, según el propio Kit: «La ventaja general del contexto largo… sigue abierta».

## 2. Cómo deciden hoy los Mins
- **Mundo:** 10,000 Mins de `makeWorld` y `minProfile` (rastro-app), con edad, 14 rasgos (los siete pecados y siete virtudes), curiosidad, apertura, escepticismo, presión social, sensibilidad al precio, afinidad, intereses y segmento de la campaña. Esto no se toca.
- **Reglas (genotipo → hogar → fenotipo):** lugar (CDMX, ciudad grande, ciudad chica, rural), ocupación por lugar y edad (8 categorías), escolaridad, hogares de hasta 8 con roles de pareja (sin leer el sexo, decisión de Alan), salud, transferencias, ingreso por decil del lugar (ENIGH 2024 × INPC), salario mínimo como piso de los formales, cola alta de Pareto (WID), margen que puede ser negativo, patrimonio, exposición (ENDUTIH 2024), estratos y grupos (barrios) con homofilia 0.8 y 4 contactos de grupo.
- **Forma oficial (vigente, `DECISION-forma-oficial.md`):** **GH-P34 (b = 2) con reglas 0.8.**
  - Snap (subq-snap-1.3) lee la ficha **P4** (ficha del Min + inclinación a criticar + «le alcanza» + línea HOGAR) y da la **reacción** visible (con sorteo fijo por Min).
  - La **intención** = σ(logit(fórmula) + 2 · logit(Snap con la ficha **P3**)). Candado: si pide dinero y no le alcanza, 0.
- **Propuesta 0.9** (sin decisión de Alan): por su cuenta ×0.481, cola alta al 25.6 % del WID, dispersión del margen entre hogares (28.9 % en negativo, ENIGH 29.1 %), hogares por tamaño a menos de 1 punto. Pasa la puerta: original M4c 0.790 (umbral 0.730), réplica 0.688 (0.656); CA 0.756 y 0.786.
- **La puerta** (`protocolo.json → reglas_07/08/09`): N1 12 de 12 pruebas de sensibilidad (≥ 80 % e IC sin 0), N4 ≥ 1.7902 bits, N5 100 % repetible, N6 = 0 bajan al rebajar el precio, M4c ≥ umbral (E del 235 sobre A − 0.10) con K = 1 y |A| ≥ 60, y CA ≥ índice + 0.05 con IC > 0, en la muestra original (100) y en la réplica (100, semilla 236).
- **Lo que dice el informe comparativo:** el sistema es más coherente y más parecido a México que Snap solo; no está demostrado que prediga mejor a personas reales.

## 3. Qué datos tienen
| Tema | Fuente | Dónde |
|---|---|---|
| Edad, sexo, lugar | Censo 2020 (ITER) | `datos/mexico/tablas/censo2020_*` |
| Hogares, ocupación (8 categorías), ingreso por decil, margen, escolaridad, patrimonio, uso del tiempo | ENIGH 2024 | `enigh2024_*` |
| Internet y redes | ENDUTIH 2024 | `endutih2024_*` |
| Política por barrio | PREP 2024 | `prep2024_*` |
| Riqueza y cola alta | WID 2026, CEPAL | `riqueza_publicada.csv` |
| Salario mínimo | DOF 2026, ENOE 3T-2026 (boletín) | `calibracion.json → salario_minimo` |
| Rama `mexico-datos` | `mx-2024-lugares.json` y `roles_06` («como en México», lee el sexo) | no reconciliada con 0.8/0.9 (auditoría §4.2) |

## 4. Qué les falta para la visión de Alan (y qué agrega 1.0)
| Pide Alan | Hoy | 1.0 |
|---|---|---|
| Profesión real con su sueldo y su tope («como barrendero nunca serás millonario») | 8 categorías gruesas (empleo, por su cuenta, patrón…) | Oficio SINCO 2019 (subgrupo de 3 dígitos, 163 posibles) y sector SCIAN, con el rango y el tope (p99) de la **ENOE 3T-2026** por oficio × posición |
| Trabajador o dueño | patrón / empleo / independiente | Posición de la ENOE: asalariado, empleador, por su cuenta, sin pago, desocupado, no activo |
| Inseguridad | nada | **ENVIPE 2026**: estado, colonia segura o insegura, inseguridad en 12 espacios, y hábitos que cambió por miedo (comprar en línea, salir de noche, efectivo, tarjeta) |
| Conexiones: escuelas, negocios, farmacias, trabajadores | hogar + grupo de barrio (4 contactos) | **DENUE**: centros de trabajo (dueño ↔ trabajadores), escuelas (maestros ↔ familias), farmacias y tiendas (comerciante ↔ clientes) |
| Crítica desde muchos lados | reacción en 5 categorías y voz de prueba en la fase 4 | Cada Min dice su **hueco** y **qué cambiaría** (Snap, con su ficha nueva) y una crítica escrita desde su ficha (sin inventar) |
| Informe por sector, con probabilidades y alcance por redes | informe de mercado de Campaña (por segmento) | Informe por sector, oficio, ingreso, lugar y hogar sobre los 10,000; difusión por las conexiones; Savant lo lee completo en una petición y se compara con controles cortos |

## 5. Restricciones que respeta 1.0
- Lo de país vive en un archivo de calibración (`mins/datos-pais/mx-inegi-2024/calibracion-1.0.json`); reglas sin datos de país.
- Las reglas 1.0 no cambian el genotipo, el hogar ni el fenotipo de 0.9 (mismo sha256): solo agregan la capa de trabajo, seguridad y conexiones, que entra a la decisión por la ficha que lee Snap.
- La variante se fija en `protocolo.json → reglas_10` antes de correr la puerta.
