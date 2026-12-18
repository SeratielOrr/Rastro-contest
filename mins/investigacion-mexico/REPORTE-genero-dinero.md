# Roles de género, dinero y quién se queda en casa

**Pedido de Alan:** entender cómo los roles de género afectan cuánto dinero entra a un hogar. Hay hogares donde trabajan la mujer y el hombre y no se queda nadie en casa, y hay muchos otros arreglos, tanto con mucho dinero como con poco. Quiere saber cómo afecta todo eso.

**Qué hice:**
- Hice tablas nuevas con los microdatos anónimos de la ENIGH 2024. Las saca el script `datos/mexico/scripts/genero2024.py` y quedan en `datos/mexico/tablas/genero2024_*.csv`.
- Las crucé con la ENUT 2024 (uso del tiempo), la Cuenta Satélite del Trabajo No Remunerado 2023, la ENOE del 4.º trimestre de 2025 y un estudio sobre el efecto de la maternidad en el trabajo de las mujeres en México.
- No cambié las reglas.

Leyenda: **[dato]** = lo que dice la fuente; **[interpreto]** = mi lectura; **[propongo]** = cambio sugerido.

Definiciones:
- **Pareja:** jefa o jefe del hogar con su cónyuge, hombre y mujer.
- **Edad:** ella menor de 60 años.
- **«Trabaja»:** trabajó por pago el mes pasado.
- **Horas:** por semana.
- **Ingreso:** del hogar, en pesos de 2024 al mes.

---

## 1. Los cuatro arreglos de pareja

| Arreglo (país) | % de parejas | Ingreso mediano del hogar | % en los 3 deciles más pobres | % en los 3 más ricos | Lo que aporta ella del ingreso propio de la pareja |
|---|---:|---:|---:|---:|---:|
| **Los dos trabajan** | **51.7** | 24,376 | 18.7 | 40.8 | 37 % |
| **Solo él trabaja** | **41.6** | 18,328 | 31.6 | 24.7 | 4 % |
| Solo ella trabaja | 3.2 | 22,005 | 23.2 | 34.3 | 65 % |
| Ninguno trabaja (pensión, programas o ayuda) | 3.4 | 22,151 | 27.0 | 35.6 | 16 % |

Fuente: `genero2024_arreglos_pareja.csv`.

- [dato] El arreglo del hombre proveedor y la mujer en casa sigue siendo el de **4 de cada 10 parejas**. Que trabajen los dos ya es la mitad.
- [dato] Cuando trabajan los dos, el hogar gana alrededor de un **33 % más** (mediana de 24,376 contra 18,328).
- [dato] **El arreglo cambia mucho con el dinero.** Entre las parejas con menores de 12 años:
  - En los deciles I a III, trabajan los dos en 37 a 41 % de las parejas, y solo él en 55 a 60 %.
  - En el decil X, trabajan los dos en el **66 %** y solo él en el 30 %.
  - Fuente: `genero2024_arreglos_por_decil.csv`.
- [interpreto] La flecha va en los dos sentidos:
  - Que ella trabaje sube el ingreso.
  - Las mujeres con más escuela y mejores empleos posibles trabajan más.
  - Esta tabla no separa las dos cosas. Es descriptiva, no causal.

### Por lugar

| % de parejas | CDMX | Ciudad grande | Ciudad chica | Rural |
|---|---:|---:|---:|---:|
| Los dos trabajan | 55.7 | 52.2 | 52.1 | 49.4 |
| Solo él trabaja | 34.8 | 40.2 | 41.8 | 45.6 |
| Aporte de ella cuando los dos trabajan | 41 % | 39 % | 37 % | 31 % |
| Horas pagadas de ella cuando los dos trabajan | 38 | 37 | 35 | 27 |

[dato] En el campo, cuando los dos trabajan, el trabajo de ella suele ser de menos horas y peor pagado. Su ingreso mediano propio es de 2,459 pesos, contra 10,287 en la CDMX (`genero2024_empleo_y_menores_de_6.csv`).

## 2. Cuando los dos trabajan, ¿quién trabaja más?

En las parejas donde los dos trabajan (país):

| Horas por semana | Ella | Él |
|---|---:|---:|
| Trabajo pagado | 34.5 | 47.4 |
| Trabajo no pagado (casa y cuidados) | 28.3 | 8.1 |
| **Total** | **62.8** | **55.5** |

Con hijos menores de 12 años:

| Horas por semana | Ella | Él |
|---|---:|---:|
| Trabajo pagado | 32.7 | 48.0 |
| Trabajo no pagado | 34.9 | 10.3 |
| **Total** | **67.6** | **58.3** |

Hallazgos:
- [dato] **Cuando ella sale a trabajar, él casi no aumenta su trabajo en casa.**
  - Él hace 8.1 horas de casa y cuidados si los dos trabajan, y 7.0 horas si solo trabaja él.
  - Ella baja de 44 a 28 horas: el trabajo de casa no se reparte, **se reduce o se pasa a otra persona** (abuela, hija o trabajadora pagada).
- [dato] La ENUT 2024 lo confirma para toda la población:
  - Las mujeres trabajan 61.1 horas por semana en total y los hombres 58.0.
  - De ese tiempo, ellas dedican el 66.8 % al trabajo no pagado (39.7 horas) y ellos el 33.2 % (18.2 horas).
  - En localidades de menos de 10,000 habitantes, la brecha en trabajo no pagado sube a 26.4 horas.
- [dato] Cuando solo trabaja ella, él hace más en casa (15.6 horas), pero sigue haciendo menos que ella (24.9 horas, además de 36 pagadas).

## 3. ¿Quién se queda en casa si los dos trabajan?

Es la pregunta de Alan. Los datos son de parejas donde los dos trabajan y hay niños menores de 12. Fuente: `genero2024_quien_cuida_si_los_dos_trabajan.csv`.

| Quién está disponible (prioridad en este orden) | País | Deciles I-III | IV-VII | VIII-X | CDMX, deciles VIII-X |
|---|---:|---:|---:|---:|---:|
| Otra mujer adulta del hogar sin empleo (sobre todo abuela o tía) | 13.3 | 11.0 | 13.2 | 14.7 | 14.8 |
| Otro hombre adulto del hogar sin empleo | 3.4 | 1.5 | 3.9 | 4.0 | 0.9 |
| Trabajadora del hogar pagada (que vive en la casa o va por día) | 5.2 | 0.5 | 1.8 | **11.7** | **19.4** |
| Guardería pagada | 1.0 | 0.1 | 0.9 | 1.6 | 2.2 |
| Solo un adolescente de 15 a 17 años | 10.5 | 9.2 | 12.4 | 9.2 | 6.4 |
| **Nadie del hogar sin empleo ni servicio pagado** | **66.5** | **77.6** | 67.8 | 58.9 | 56.3 |

**Cómo leer «nadie».** Quiere decir que en el hogar nadie está sin empleo y que no se paga a nadie por cuidar. No quiere decir que los niños estén solos. Lo que cubre ese hueco no aparece en la encuesta:
- La escuela, que es el cuidado principal de los niños de 6 a 11 años.
- Una abuela que vive en otra casa.
- Vecinas.
- Turnos que no coinciden: uno trabaja de día y el otro de noche.
- Llevar a los niños al trabajo, algo común en el comercio informal y en el campo.
- Guarderías públicas (IMSS, Bienestar), que no son un gasto del hogar.

[dato] Las guarderías públicas existen como prestación, pero la ENIGH las capta poco.

**Lo que sí muestra:**
- [dato] **Pagar por el cuidado es cosa de hogares ricos.**
  - En el decil I, el 1.2 % de los hogares paga trabajo doméstico; en el decil X, el **26.9 %**, con una mediana de 2,419 pesos al mes (`genero2024_trabajo_domestico_pagado_por_decil.csv`).
- [dato] En la ENOE había 2.3 millones de trabajadoras del hogar a mediados de 2025. Nueve de cada diez son mujeres y más del 90 % no tiene seguridad social (INEGI a propósito del 30 de marzo; El Economista con datos de la ENOE).
- [interpreto] **El hogar rico compra el cuidado; el pobre lo resuelve con la familia o lo deja sin cubrir.**
  - En los deciles bajos, el 78 % de las parejas que trabajan los dos no tiene ni a alguien en casa ni un servicio pagado.
  - Ahí el cuidado recae en la propia madre (que trabaja menos horas), en hijas adolescentes, en la escuela o en la red de afuera.
  - Por eso **trabajar los dos no significa lo mismo con mucho y con poco dinero**:
    - Con mucho dinero, suma ingreso y compra tiempo.
    - Con poco, suma algo de ingreso a cambio de dobles jornadas y menos tiempo para cuidar.

## 4. Los hijos cambian el trabajo de ella, no el de él

Personas en pareja de 20 a 44 años, según cuántos hijos menores de 6 años hay en el hogar. Fuente: `genero2024_empleo_y_menores_de_6.csv`.

| | Sin menores de 6 | 1 menor de 6 | 2 o más |
|---|---:|---:|---:|
| **Mujeres que trabajan por pago** | 61.9 % | 49.2 % | 43.4 % |
| Horas pagadas de ellas | 22.7 | 16.0 | 14.3 |
| Horas no pagadas de ellas | 31.7 | 45.1 | 48.3 |
| Ingreso propio mediano de ellas (si tienen) | 7,076 | 4,918 | 3,180 |
| **Hombres que trabajan por pago** | 97.6 % | 98.1 % | 97.8 % |
| Horas pagadas de ellos | 47.5 | 48.2 | 49.0 |
| Horas no pagadas de ellos | 7.6 | 11.1 | 11.9 |

- [dato] Con hijos pequeños, el empleo de ellas baja 13 a 19 puntos. El de ellos no se mueve; trabajan incluso un poco más horas.
- [dato] El estudio causal de Aguilar-Gómez, Arceo-Gómez y De la Cruz Toledo (2020, con microdatos panel de la ENOE) mide el efecto un año después del primer hijo:
  - La participación laboral de las madres baja 28 %.
  - Su ingreso laboral baja 33 %.
  - El de los padres sube 11 % (citado por el CEEY).
- [dato] Un estudio para 18 países de América Latina encuentra que, con la maternidad, las madres pasan a trabajos más flexibles pero más precarios: medio tiempo, por cuenta propia e informales (World Development, 2023).
- [interpreto] Esta tabla se parece al efecto causal, pero no lo mide: compara mujeres distintas, no a la misma mujer antes y después.

## 5. Hogares sin pareja: las jefas solas

Hogares con niños menores de 12 años. Fuente: `genero2024_hogares_con_menores_por_tipo.csv`.

| | % de los hogares con menores | Ingreso mediano del hogar | Ingreso mediano por persona | La jefa o el jefe trabaja | En los deciles I-III |
|---|---:|---:|---:|---:|---:|
| Pareja | 74.9 | 20,685 | 4,462 | 90 % (casi siempre él) | 26.4 % |
| **Jefa sin pareja** | **21.6** | 17,386 | 4,407 | 66 % | **35.5 %** |
| Jefe sin pareja | 3.4 | 23,043 | 5,178 | 73 % | 21.3 % |

- [dato] **Uno de cada cinco hogares con niños lo encabeza una mujer sin pareja** (28 % en la CDMX). Hay seis veces más jefas solas que jefes solos.
- [dato] Su ingreso por persona es casi el de una pareja, porque estos hogares suelen ser ampliados: vive la abuela u otros adultos que aportan, y llegan pensiones y transferencias. Aun así, caen más en los deciles pobres.
- [dato] La ENIGH 2024 (presentación, lámina 30) reporta que los hogares con jefatura femenina ganan 12.4 % menos que los de jefatura masculina.

## 6. Lo que vale el trabajo que no se paga

- [dato] La Cuenta Satélite 2023 del INEGI valúa el trabajo doméstico y de cuidados no pagado en 8.4 billones de pesos, el **26.3 % del PIB**. Las mujeres hacen el 71.5 %.
  - Cada mujer aporta en promedio el equivalente a 86,971 pesos al año (unos 7,250 al mes); cada hombre, 36,471.
- [interpreto] Cuando una mujer deja de cuidar para trabajar por pago, el hogar gana su sueldo, pero pierde trabajo de cuidado que valía unos 7,000 pesos al mes. Ese trabajo:
  - lo compra (si le alcanza),
  - lo pasa a otra mujer de la familia,
  - o lo deja de hacer.
- [interpreto] Por eso, en los deciles bajos, que ella trabaje deja una ganancia neta menor de lo que parece: su ingreso propio mediano en el campo es de 2,459 pesos.

---

## 7. Qué significa para los Mins

**Lo que hacen hoy (reglas 0.5):**
- [dato] Los roles se sortean por hogar sin leer el sexo: «dos proveen» en 55 % de los casos y «provee y cuida» en 45 % (decisión de Alan).
- [dato] Quien cuida recibe 0.4 del ingreso, +0.15 de tiempo y +0.05 de energía.
- [dato] No existe el arreglo «ninguno trabaja», ni otro adulto que cuide, ni cuidado pagado.

**Contra los datos:**
- [interpreto] El reparto 55/45 se parece al del país: 52 % «los dos» y 42 % «solo él». Para el promedio nacional, el número está bien.
- [interpreto] Lo que falta:
  1. **El reparto debería depender del decil y del lugar.** En el decil X son 66/30; en los deciles pobres, 38/60. Hoy es igual para todos.
  2. **«Dos proveen» no es simétrico.** Hoy «ambos» da a los dos ingreso 1 y tiempo 0. En los datos, cuando los dos trabajan:
     - ella aporta el 37 % del ingreso y trabaja menos horas pagadas (34 contra 47);
     - ella carga con 28 horas de casa y él con 8;
     - el que más pierde tiempo es quien hace las dos cosas.
  3. **Quién cuida si los dos trabajan.** El tiempo libre de los dos depende de si hay:
     - otra mujer adulta en casa (13 %),
     - cuidado pagado (6 %, y 13 % en los deciles altos),
     - o nadie (67 %; 78 % en los deciles bajos).
     Hoy eso no existe.
  4. **El supuesto de Alan sobre el cuidado** (+0.15 de tiempo) se cumple para quien solo cuida. Pero quien trabaja y cuida tiene **menos** tiempo que nadie: 63 a 68 horas de trabajo total por semana.
  5. **Hogares de jefa sola** (22 % de los hogares con niños): hoy aparecen como «monoparental», pero sin la carga doble ni las transferencias.

## 8. Propuesta [propongo, no aplicada; lo decide Alan]

1. **Reparto de roles por decil y lugar.** Se toma de `genero2024_arreglos_por_decil.csv` y `_arreglos_pareja.csv`, en lugar del 55/45 fijo. Se sigue sorteando con la clave `vida.roles.reparto`, pero la probabilidad depende del decil del hogar.
2. **Cuatro arreglos en lugar de dos:**
   - Los dos trabajan.
   - Uno provee y el otro cuida.
   - Uno provee y el otro cuida y trabaja poco (medio tiempo o informal).
   - Ninguno trabaja (pensión o programas).
3. **Una regla de «doble jornada».** El Min que trabaja por pago **y** es el principal cuidador del hogar recibe −tiempo y −energía: unas 63 horas totales contra 55 del otro. Su ingreso es el 37 % del de la pareja, no el 50 %.
4. **«Quién cubre el cuidado» como dato del hogar:**
   - otro adulto (abuela),
   - servicio pagado (solo si alcanza: cuesta unos 2,400 pesos al mes en el decil X; se resta del margen),
   - o nadie.
   Si es «nadie», los dos adultos pierden tiempo y hay más estrés (energía mental).
   - Es un buen caso para productos que «ahorran tiempo»: el hogar sin nadie que cuide es el que más los valora y el que menos puede pagarlos si es pobre.
5. **Efecto de los hijos pequeños:** con menores de 6 en el hogar, baja la probabilidad de que la cuidadora trabaje (de 62 % a 49 % y a 43 %) y sus horas pagadas.
6. **Sexo: la decisión sigue siendo de Alan.** Hay tres opciones:
   - **(a) Neutral (como hoy):** el rol no lee el sexo. Los Mins no reproducen la brecha: habrá tantos hombres cuidadores como mujeres.
   - **(b) Realista:** el rol lee el sexo con las probabilidades de los datos. Quien cuida es mujer en más del 95 % de las parejas «solo uno trabaja». Reproduce la brecha de ingreso (mediana de 6,114 contra 9,457) y de tiempo.
   - **(c) Las dos:** se corre la misma campaña con (a) y con (b) y se compara. Sirve para ver si un producto le habla a quien de verdad toma las decisiones de tiempo y gasto en el hogar.
   - [interpreto] Para calibrar contra México, (b) es la que corresponde. (a) sirve para explorar «qué pasaría si». No elijo.
7. **Dashboard** (se suma a `PROPUESTA-dashboard-poblacion.md`):
   - Un selector «Roles en el hogar: como en México / neutral / comparar».
   - En la ficha, tres líneas:
     - «% de hogares donde los dos trabajan»,
     - «% donde nadie queda en casa»,
     - «horas totales de trabajo de quien cuida».
   - En «¿Cómo afecta?»:
     - «Más hogares con doble jornada → menos tiempo para leer y probar; más valor a lo que ahorra tiempo, si lo pueden pagar».
     - «Más hogares de proveedor y cuidadora → la decisión de gasto puede estar repartida: uno gana y otra administra el día a día».

## 9. Qué tan confiable es y qué falta

| Tema | Confianza | Por qué |
|---|---|---|
| Arreglos de pareja y su relación con el decil | Alta | ENIGH 2024, 45,000 parejas; los números grandes son estables |
| Horas pagadas y no pagadas por arreglo | Media-alta | Módulo corto de la ENIGH; da el mismo orden que la ENUT 2024 (brecha de 21.5 horas) |
| «Quién cuida si los dos trabajan» | **Media-baja** | Solo ve el hogar. Escuela, abuela en otra casa, guardería pública y redes no se miden. En la CDMX por decil hay menos de 30 casos en algunas celdas (por ejemplo, 25 en los deciles I-III) |
| Efecto de los hijos | Media | Mi tabla es descriptiva; el efecto causal (−28 % de empleo, −33 % de ingreso) viene del estudio con panel de la ENOE (datos 2005-2015) |
| Trabajo doméstico pagado | Media | Combina a quienes viven en la casa con lo que se gasta en el servicio. Puede faltar el que se paga en especie o de manera irregular |
| Quién decide el gasto | **No hay dato** | La ENIGH no pregunta quién decide. La ENDIREH (INEGI) sí tiene preguntas de toma de decisiones en el hogar; sería la siguiente fuente |
| Parejas del mismo sexo | No se analizó | Son pocas en la muestra; quedan fuera de estas tablas |

## Reproducir
```
python datos/mexico/scripts/enigh2024.py      # deja la caché de la ENIGH 2024
python datos/mexico/scripts/genero2024.py     # baja además gastoshogar (54 MB, caché)
```
