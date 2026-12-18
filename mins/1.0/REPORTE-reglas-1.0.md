# Propuesta 1.0: oficios, dinero, inseguridad y conexiones sobre 0.9

**Encargo:** item 242 (task_7fbbbabf4237). **Estado:** **PROPUESTA para Alan**. La forma oficial sigue siendo GH-P34 con reglas 0.8; 0.9 también es propuesta. El harness sigue usando 0.8 por defecto.

## Resultado
**GH-P34 (b = 2) con reglas 1.0 pasa la puerta completa en las dos muestras** (`protocolo.json → reglas_10`, fijada antes de correr). Es la primera variante (10a); no se ajustó nada mirando la puerta ni la réplica.

| GH-P34 (b = 2), reglas 1.0 | N1 (12 del plan) | N4 | M4c | Umbral | K | \|A\| | N5 | N6 | CA (índice solo) | CA − índice, IC95 | ¿Pasa? |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| Muestra original | 12 | 1.951 | 0.783 | 0.730 | 1.00 | 76 | 100 % | 0 | 0.759 (0.645) | [0.066, 0.162] | **sí** |
| Réplica | 12 | 1.895 | 0.678 | 0.656 | 1.00 | 76 | 100 % | 0 | 0.781 (0.590) | [0.122, 0.255] | **sí** |

- S1 a S12 pasan en las dos muestras. F1 (fuera del plan) sigue sin pasar, igual que en 0.8 y 0.9.
- **N5:** al repetir sin red, los 14 archivos de decisiones dan el mismo sha256.
- **1.0 no toca lo que ya funciona:** genotipos, fenotipos, hogares y grupos tienen el mismo sha256 que en 0.9 (`medir-10`). Lo único que cambia en la decisión son tres líneas más en las fichas que lee Snap.
- **Comparado con 0.9:** M4c original 0.790 → 0.783, réplica 0.688 → 0.678; CA 0.756 → 0.759 y 0.786 → 0.781. El margen de la réplica baja de +0.032 a **+0.022**.
- En el anuncio A, la reacción cambia en 3 de 100 Mins y la lectura de Snap se mueve 0.028 en promedio (máximo 0.106).
- **Llamadas:** 2,976 a Snap para la puerta (SubQ 2 y SubQ 3).

## Qué agrega 1.0
| Capa | Qué tiene cada Min | Datos (archivo de calibración) |
|---|---|---|
| Posición | asalariado, empleador, por su cuenta, sin pago, desocupado o no activo | ocupación de 0.9 (ENIGH 2024) y «sin pago» de la ENOE 3T-2026 |
| Oficio | subgrupo SINCO 2019 (137 de 163 aparecen), con la mediana y el **tope (p99)** del ingreso de su oficio en su posición | ENOE 3T-2026, microdatos, 60.2 M de ocupados |
| Sector | uno de los 20 sectores SCIAN, sorteado según dónde trabaja ese oficio | ENOE 3T-2026 |
| Estado | entidad, por hogar | Censo 2020 |
| Seguridad | colonia segura o insegura (por estado × lugar); hábitos que dejó por miedo (comprar en línea, banca en el celular, salir de noche, efectivo, tarjeta, centros comerciales); confianza en vecinos y compañeros; si fue víctima en 2025 | ENVIPE 2026, microdatos |
| Conexiones | centro de trabajo (compañeros y jefe dueño), escuela (maestros, familias y estudiantes), tienda, farmacia y consultorio (comerciante o médico con sus familias clientes) | DENUE (25-nov-2026, 6.1 M de establecimientos) |

**Cómo se elige el oficio sin cambiar el dinero:** el ingreso del Min sigue siendo el de 0.9 (ENIGH × INPC, salario mínimo y cola del WID). El oficio se sortea con el peso de la ENOE (posición × lugar × escolaridad) multiplicado por qué tan creíble es el ingreso del Min en ese oficio. Si el Min gana más que el tope de un oficio, ese oficio queda descartado. Así **un barrendero no llega a millonario**: de los 175 Mins de limpieza (SINCO 962), el que más gana tiene 30,745 MXN al mes.

**Cómo entra en la decisión:** sin ningún peso nuevo. Las fichas P3 y P4 terminan con tres líneas:
```
TRABAJO: Directores y gerentes en producción agropecuaria, industrial, construcción y mantenimiento; es dueño de un negocio y tiene empleados; sector: Construcción. En su oficio la mitad gana menos de 21,500 MXN al mes y casi nadie más de 86,000 (ENOE).
SEGURIDAD: vive en Oaxaca y siente segura su colonia. Por miedo al delito dejó de: nada. Confía en sus vecinos: sí.
CONEXIONES: tiene 2 empleados que conoce; sus hijos van a una escuela del barrio.
```
Snap lee la ficha, y su lectura entra en la intención con el mismo b = 2 de la forma oficial.

## Pruebas de la capa (`medir-10`: 13 de 13)
Detalle en `mins/1.0/tablas-reglas-1.0.md`.
- Posición de los ocupados con pago = ENIGH 2024 ±5 puntos: 75.9 / 9.2 / 14.9 frente a 77.0 / 8.9 / 13.8.
- Ningún Min supera el tope de su oficio (0 de 6,274). Ingreso del Min frente a la mediana de su oficio: ρ 0.68.
- Sectores = ENOE ±3 puntos (el más lejano, comercio al por menor: 14.9 frente a 16.9).
- Estados = Censo (error 0.32 puntos). Colonia insegura = ENVIPE por lugar (CDMX 47.7 frente a 45.1; rural 26.1 frente a 26.4).
- Dejó de comprar en línea: 25.5 % (ENVIPE 24.6); 21.1 % con colonia segura y 33.3 % con colonia insegura (ENVIPE 21.1 y 30.7).
- Todos los asalariados están en un centro de trabajo y todos los hogares tienen tienda. Los contactos por Min pasan de 5.2 a 12.5. La capa es determinista.

## Qué queda débil
- **Posición:** viene de la ENIGH, así que frente a la ENOE hay 14.9 % por su cuenta (ENOE 22.2) y 9.2 % empleadores (6.2). Corregirlo cambia el genotipo de 0.9 y la puerta.
- **Margen de la réplica:** +0.022, más chico que el +0.032 de 0.9.
- **La escala de las conexiones es un supuesto.** Cada Min representa a ~8,700 adultos, así que un centro junta de 2 a 12 Mins. Las cercanías de cada capa (trabajo 0.7, jefe 0.8, escuela 0.5, comercio 0.4) no tienen dato.
- **Hábitos por miedo:** comparten un miedo común (mezcla 0.6), que es un supuesto. Cada hábito por separado sí cuadra con la ENVIPE.
- **Hay pocos maestros y farmacias:** 44 escuelas y 26 farmacias atendidas por Mins. Con 10,000 Mins un oficio de 1 % da unos 60 Mins.
- **Ingreso de la ENOE:** es el de la ocupación principal, y arriba declara de menos. Se usa solo para el rango y el tope del oficio, no para el dinero.
- **Sexo:** no se lee, por la decisión de Alan; los Mins no reproducen la brecha por sexo en los oficios.

## Reglas 1.1 (agregado de Alan): zona, seguridad por zona, medios y casos raros
**Resultado:** la puerta completa pasa en las dos muestras con la variante 11a, fijada antes de correr (`mins/protocolo.json` → `reglas_11`):
- Original: M4c 0.786 (umbral 0.730), CA 0.770.
- Réplica: M4c 0.683 (umbral 0.656), CA 0.777.
- N1 12/12; N4 1.957 y 1.919; N5 14 de 14; N6 0. F1 sigue sin pasar, como en 0.8–1.0.

**Qué agrega:** 1.1 es 1.0 más un bloque `zona`.
- La zona es el estrato INEGI de la manzana. Se sortea por hogar desde P(zona | lugar, decil) y los vecinos de una cuadra comparten el 70 % del sorteo.
- La zona mueve la colonia insegura, la víctima y los hábitos de 1.0 (razón zona/lugar de la ENVIPE).
- Agrega la confianza en la policía y el MP, los servicios de la casa, los medios por lugar × zona × edad y los casos raros.
- La ficha gana dos líneas: ZONA y MEDIOS.
- El ingreso no cambia con la zona.
- La difusión deja ver el anuncio digital solo a quien usa esos canales.

**Pruebas (`medir-11`): 7 de 10.** Las tres que fallan se informan sin mover las tolerancias:
- zona por decil, error 3.0 (tolerancia menor que 3);
- colonia insegura en ciudad_chica zona baja, 6.4 (tolerancia 6);
- TikTok de 18–29 en zona baja, 5.4 (tolerancia 5).

Los casos raros caen dentro del IC95 de la ENIGH. Tablas en `mins/1.0/tablas-reglas-1.1.md`; el formato del archivo de país está en `mins/GUIA-calibracion.md` («Desde 1.1»).

**Qué queda débil:**
- el 70 % por cuadra es un supuesto;
- las apps se sortean sin correlación entre sí;
- la exposición real a anuncios por canal no tiene dato público;
- la ENVIPE no da los días hasta resolver un delito.

## Cómo reproducir
```
python datos/mexico/scripts/enoe2026_oficios.py      (y envipe_inseguridad.py, denue_conexiones.py, censo2020_entidad_lugar.py)
node mins/scripts/calibracion-mx-10.mjs
MINS_REGLAS=1.0 node mins/scripts/revisar-reglas.mjs
MINS_REGLAS=1.0 node mins/scripts/trabajo.mjs
MINS_REGLAS=1.0 node mins/scripts/medir-10.mjs
MINS_REGLAS=1.0 MINS_PLANTILLA=P1 MINS_P03=P34 MINS_JOV=0 MINS_B=2 node mins/scripts/fase3-reglas03.mjs   (y con MINS_MUESTRA=replica)
node mins/scripts/concordancia-a.mjs mins/corridas-1.0 [--replica] --formas=P34-b2
```
Las corridas de 1.0 parten de una copia de `corridas-0.9`: `medir-10` comprueba que los sha256 son iguales.

