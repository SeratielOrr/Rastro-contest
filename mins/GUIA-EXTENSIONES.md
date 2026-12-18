# Guía: cómo extender a los Mins

**Para:** cualquier persona que quiera agregar una variable, un rasgo, un tipo de hogar o un grupo de Mins, sin preguntarle a nadie.
**Estado:** construida en la fase 1b (rama `mins-deciden`). Las diferencias con la guía original están en la sección 11.

---

## 1. Qué es un Min, en dos minutos

Un Min es una persona simulada. Se construye por capas, siempre en el mismo orden:

```
GENOTIPO        lo que se sortea una vez: edad, 14 rasgos, ocupación, sexo, salud…
   │
HOGAR           con quién vive: pareja, hijos, padres, compañeros; menores a cargo
   │
FENOTIPO        lo que se calcula: tiempo, dinero y energía (0 a 1), cuánto le duele
   │            y le vale cada uno, apoyo de su familia, temor al riesgo…
GRUPO           su estrato (1 a 5) y su grupo de familias
   │
LECTURA         ante un anuncio: qué gana, qué le cuesta, su gancho y su freno
   │
DECISIÓN        un modelo (Snap) elige la reacción con todo lo anterior ya calculado
```

Todo número vive en **un archivo de reglas** (`mins/reglas-0.3.json`). Tus cambios viven en **archivos de extensión** (`mins/extensiones/*.json`). El código no lleva números.

## 2. Reglas de oro

1. **Toda variable influye en algo y trae su prueba.** Si no, `revisar-reglas` la rechaza con el nombre «decorado».
2. **Cada sorteo tiene su propia clave**, con el prefijo `ext.<tu-id>.`. Así tu extensión no mueve a ningún Min en lo demás.
3. **Nada de código en los datos.** Las fórmulas se escriben con las cinco formas de la sección 4. Si necesitas otra, propón un cambio de código aparte.
4. **No se cambian los valores que ya existen.** Edad, rasgos y modificadores vienen del mundo. Puedes *agregar*, no reescribir.
5. **Una variante nunca pisa la base.** Una receta corre en `corridas/<caso>@<receta>/`.
6. **Todo es reproducible.** Mismo archivo, misma semilla, mismos sha256.

## 3. Dónde vive cada cosa

| Qué | Dónde |
|---|---|
| Reglas base (no las edites para extender) | `mins/reglas-0.3.json` |
| Tus extensiones | `mins/extensiones/<id>.json` |
| Esquema que valida tu archivo | `mins/esquemas/extension.schema.json` |
| Revisión | `node mins/scripts/revisar-reglas.mjs` |
| Correr con tu extensión | `node mins/harness.mjs --ext <id>` |
| Correr solo sus pruebas | `node mins/scripts/sensibilidad.mjs --solo <id>` |
| Ver resultados por grupo | `node mins/scripts/lente.mjs <id> --corrida <caso>` |

## 4. Las formas permitidas

**Para sortear un valor** (genotipo):

| Forma | Qué da | Ejemplo |
|---|---|---|
| `uniforme` | Número en un rango | `"rango": [0, 0.6]` |
| `categoria` | Una opción de una tabla por edad | `"tabla": [{ "hasta": 29, "p": { "renta": 0.6, "propia": 0.4 } }]` |

Cualquiera de las dos puede llevar `"probabilidad"`, que decide primero si el Min tiene la variable (si no la tiene, vale 0 o `"ninguna"`).

**Para que influya** (en `influye_en`):

| Forma | Qué hace | Cuándo se aplica |
|---|---|---|
| `ajuste` | `destino += peso × valor × escala`, donde la escala es `1` o `"ref"` (el disponible típico del segmento) | Si el destino es `tiempo`, `energia` o `disponibleMXN`: antes de que ayude la familia. En otro caso: al final |
| `multiplicador` | `destino ×= (0.5 + peso × valor)` | Al final |
| `ponderada` | `destino = base + escala × Σ peso × valor` | Para un campo nuevo del fenotipo |
| `tabla_edad` | Curva por edad con interpolación en línea recta | Para un campo nuevo que depende de la edad |
| `categoria` | Un número por cada opción: `{ "renta": -0.15, "propia": 0 }` | Como `ajuste`, con el número de su opción |

Un rasgo se usa siempre llevado a 0–1: `x(r) = (r − 10) / 90`.

## 5. Ejemplo completo: agregar la variable «deuda»

**Idea:** algunos Mins pagan deudas. Eso les quita dinero disponible y los hace más cautelosos.

### 5.1 El archivo `mins/extensiones/deuda.json`

```json
{
  "tipo": "variable",
  "id": "deuda",
  "version_reglas": "0.3",
  "autor": "tu-usuario",
  "descripcion": "Parte del ingreso que se va en pagar deudas, de 0 a 0.6.",
  "capa": "genotipo",
  "sorteo": {
    "forma": "uniforme",
    "clave": "ext.deuda.valor",
    "rango": [0, 0.6],
    "probabilidad": {
      "clave": "ext.deuda.tiene",
      "segun": "edad",
      "tabla": [ { "hasta": 29, "p": 0.30 }, { "hasta": 59, "p": 0.50 }, { "hasta": 999, "p": 0.25 } ]
    }
  },
  "influye_en": [
    { "destino": "fenotipo.disponibleMXN", "forma": "ajuste", "peso": -0.5, "escala": "ref" },
    { "destino": "fenotipo.teme_riesgo",   "forma": "ajuste", "peso":  0.15 }
  ],
  "pruebas": [
    { "nombre": "deuda +0.3 → baja el dinero",
      "cambio": { "op": "sumar", "valor": 0.3, "max": 0.6 }, "mide": "fenotipo.dinero", "signo": "-" },
    { "nombre": "deuda +0.3 → sube lo que le cuesta el riesgo en Bolsillo",
      "cambio": { "op": "sumar", "valor": 0.3, "max": 0.6 }, "mide": "lectura.bolsillo.cuesta.riesgo", "signo": "+" }
  ],
  "fuente": "Ejemplo inventado para esta guía. Sin calibrar."
}
```

Cómo leerlo:
- **`sorteo`**: el 30 % de los jóvenes, el 50 % de los adultos y el 25 % de los mayores tienen deuda. Quien la tiene, sortea cuánta, de 0 a 0.6.
- **`influye_en`**: la deuda resta hasta 0.3 del disponible típico (`−0.5 × 0.6 × ref`) **antes** de que ayude la familia. Así, un joven endeudado puede recibir apoyo de sus padres. También sube el temor al riesgo.
- **`pruebas`**: dos cambios de un solo número, cada uno con el sentido que esperas.

### 5.2 Revisar

```
node mins/scripts/revisar-reglas.mjs
```

Si falta algo, el comando falla y dice qué. Por ejemplo, sin `pruebas`:

```
revisar-reglas: FALLA (1)
  - deuda: decorado (sin pruebas)
```

### 5.3 Probar la influencia

```
node mins/scripts/sensibilidad.mjs --solo deuda
```

Esta es la forma de la salida; los números dependen de la corrida:

```
deuda +0.3 → baja el dinero                                   2000 · en sentido <n> · sin cambio <n> · al revés 0
deuda +0.3 → sube lo que le cuesta el riesgo en Bolsillo      2000 · en sentido <n> · sin cambio <n> · al revés 0
```

**La meta es 0 al revés.** «Sin cambio» es normal cuando el Min ya está en un tope; por ejemplo, ya tenía deuda 0.6.

### 5.4 Correr y comprobar que no moviste nada más

```
node mins/harness.mjs --ext deuda
```

- Escribe en `mins/corridas/bolsillo-10000@deuda/`.
- El manifiesto lista `deuda.json` con su sha256.
- La etapa `identidad` comprueba que la edad, los rasgos y los sorteos de los demás Mins son idénticos a los de la base.

### 5.5 Proponer el cambio

En tu propuesta (pull request) incluye:
- [ ] El archivo en `mins/extensiones/`.
- [ ] La salida de `revisar-reglas` (ok).
- [ ] La tabla de `sensibilidad --solo <id>`, con 0 al revés.
- [ ] Una línea de **por qué** influye así, y su fuente si la hay. Si es una suposición tuya, dilo.

## 6. Agregar un rasgo

Los 14 rasgos (los 7 pecados y sus 7 virtudes) vienen del mundo (`rastro-app/src/world/traits.ts`) y suman 700 por Min. **No se agrega un rasgo 15 a ese reparto**, porque cambiaría a todos los Mins. Hay dos caminos:

- **Rasgo derivado:** una variable con forma `ponderada` de rasgos que ya existen. Por ejemplo, `impulsividad = 0.2 + 0.8·(0.5·x(gula) + 0.3·x(ira) + 0.2·(1 − x(templanza)))`. Usa `"capa": "fenotipo"`.
- **Rasgo nuevo e independiente:** una variable con sorteo `uniforme` en `[10, 100]` y su clave `ext.<id>.valor`. No entra en la suma de 700.

En los dos casos valen las mismas reglas: `influye_en`, `pruebas` y 0 al revés.

## 7. Agregar un tipo de hogar

Un tipo de hogar es un **rol nuevo** en la tabla por edad, más **cómo se arma**. Para no escribir código, el armado usa uno de cuatro patrones:

| Patrón | Qué hace |
|---|---|
| `pareja` | Se empareja con otro Min del mismo rol (edad y homogamia) |
| `solo` | Hogar de uno |
| `companeros` | Grupo de 2 o 3 de edad parecida |
| `se_une_a` | Se suma a un hogar con un adulto en una ventana de edad, con la relación que indiques |

Ejemplo: abuelos que crían a sus nietos.

```json
{
  "tipo": "hogar",
  "id": "abuelos-crian-nietos",
  "version_reglas": "0.3",
  "rol": "cria_nietos",
  "tabla_rol": [ { "hasta": 999, "desde": 55, "p": 0.05, "toma_de": "solo" } ],
  "armado": { "patron": "solo", "menores": [1, 2] },
  "influye_en": [ { "destino": "genotipo.a_cargo", "forma": "ajuste", "peso": 1 } ],
  "pruebas": [
    { "nombre": "con la receta, sube a_cargo de los mayores", "compara": "variante_vs_base",
      "mide": "media(genotipo.a_cargo | edad >= 60)", "signo": "+" },
    { "nombre": "con la receta, baja el tiempo de los mayores", "compara": "variante_vs_base",
      "mide": "media(fenotipo.tiempo | edad >= 60)", "signo": "-" }
  ]
}
```

- `"toma_de": "solo"` quita esa probabilidad a «solo», para que la tabla siga sumando 1.
- Las pruebas de un tipo de hogar comparan el mundo con el tipo contra el mundo base (`variante_vs_base`), porque cambian a muchos Mins a la vez.
- Corre con `node mins/harness.mjs --ext abuelos-crian-nietos`.

## 8. Definir un grupo de Mins

Hay dos clases de grupo. Elige según lo que quieras:

| Quiero… | Uso | ¿Cambia a algún Min? |
|---|---|---|
| **Ver** los resultados de cierta gente | Una **lente** | No |
| **Crear** un mundo con otra mezcla de gente | Una **receta** | Sí, en una variante con nombre propio |

### 8.1 Lente: «jóvenes con apoyo de su familia»

```json
{
  "tipo": "lente",
  "id": "jovenes-con-apoyo",
  "descripcion": "Jóvenes que viven con sus padres y reciben al menos un 25 % del disponible típico.",
  "filtro": { "todos": [
    { "campo": "edad", "entre": [18, 29] },
    { "campo": "hogar.rol", "es": "hijo" },
    { "campo": "fenotipo.apoyo", "mayor_o_igual": 0.25 }
  ] }
}
```

- `node mins/scripts/lente.mjs jovenes-con-apoyo --corrida bolsillo-10000` devuelve cuántos Mins entran y su reacción, intención, gancho y freno frente al resto.
- Operadores: `es`, `en` (lista), `entre`, `mayor_o_igual`, `menor_o_igual`, y para combinar, `todos` y `alguno`.
- Una lente no lleva `influye_en` ni `pruebas`, porque no cambia a nadie. Sí falla si usa un campo que no existe.

### 8.2 Receta: «barrio con dinero»

```json
{
  "tipo": "receta",
  "id": "barrio-con-dinero",
  "base": "bolsillo-10000",
  "descripcion": "Las familias con más ingreso se juntan casi siempre entre ellas, y ganan 50 % más.",
  "cambios": [
    { "fijar": "grupos.homofilia", "valor": 0.95 },
    { "factor_ingreso": 1.5, "filtro": { "campo": "genotipo.u_ingreso", "mayor_o_igual": 0.8 } }
  ],
  "pruebas": [
    { "nombre": "sube la parte de contactos de grupo del mismo estrato", "compara": "variante_vs_base",
      "mide": "grupos.mismo_estrato_pct", "signo": "+" },
    { "nombre": "sube el dinero medio del 20 % con más suerte de ingreso", "compara": "variante_vs_base",
      "mide": "media(fenotipo.dinero | genotipo.u_ingreso >= 0.8)", "signo": "+" }
  ]
}
```

- `fijar` cambia un número de las reglas por su ruta. Solo se permiten rutas de los bloques `hogar`, `salud`, `transferencias`, `grupos` y `red`, nunca las de rasgos.
- `factor_ingreso` multiplica el ingreso de quienes cumplen el filtro.
- Corre con `node mins/harness.mjs --receta barrio-con-dinero` y escribe en `corridas/bolsillo-10000@barrio-con-dinero/`.
- Para «familias promedio con y sin dinero», la receta es la misma con `factor_ingreso` 2.5 o 0.4, filtrada por `hogar.estrato` en `[3]`.

## 9. Errores frecuentes

| Mensaje | Qué pasó | Qué hacer |
|---|---|---|
| `<id>: decorado (sin influye_en)` | La variable no toca nada | Di en qué influye, o no la agregues |
| `<id>: decorado (sin pruebas)` | No hay cómo comprobar que influye | Agrega una prueba con `cambio`, `mide` y `signo` |
| `<id>: clave de sorteo sin prefijo ext.<id>.` | Tu sorteo podría chocar con otro | Usa el prefijo |
| `<id>: forma desconocida «…»` | Usaste una forma que no existe | Usa una de las cinco de la sección 4 |
| `<id>: campo inexistente «…»` | Filtro o destino mal escrito | Revisa la lista de campos en `mins/tablas-fase-1b.md` |
| `<id>: prueba al revés (<n>)` | La variable empuja hacia el lado contrario | Revisa el signo del peso o el de la prueba |
| `identidad: DISTINTA` | Tu extensión movió algo que no debía | Casi siempre es una clave de sorteo repetida |

## 10. Preguntas frecuentes

**¿Puedo cambiar el peso de algo que ya existe?** No desde una extensión de variable. Usa una receta con `fijar`: queda como variante con nombre propio y la base no cambia.

**¿Mi variable llega a Snap?** Solo si cambia algo de lo que Snap recibe: recursos, la tarjeta de porqué o la línea `HOGAR`. Si quieres que aparezca por su nombre en el estado, agrega `"en_estado": "deuda: {valor}"`. La revisión exige que, aun así, influya por fórmula.

**¿Y si mi idea no se puede expresar con las cinco formas?** Escríbela como propuesta de código aparte, con la fórmula, su prueba y por qué hace falta. Una forma nueva cambia el motor, así que se revisa como código.

**¿Cuánto tarda correr los 10,000?** La parte sin modelos tarda segundos (el mundo, unos 2 s en la fase 1). Las decisiones con Snap son otra etapa y tienen su propio costo (`plan.md`, §9).

**¿Mis números son «la verdad»?** No. Son tu modelo. Pon su fuente si la tienes y, si no, dilo en `fuente`.

## 11. Diferencias con la guía original (fase 1b)
| Guía | Construido |
|---|---|
| `node mins/harness.mjs --ext <id>` | Las variables de extensión se **revisan** (`revisar-reglas.mjs`) y su sorteo y `ajuste`/`multiplicador` están en `scripts/extensiones.mjs`, pero todavía **no** entran al harness como corrida aparte. Pendiente. |
| `node mins/scripts/sensibilidad.mjs --solo <id>` | Pendiente: las pruebas de una variable de extensión aún no corren solas. |
| `node mins/harness.mjs --receta <id>` | Hecho. Escribe en `mins/corridas-0.3/<base>@<receta>/` (la base 0.3 vive en `corridas-0.3/`, no en `corridas/`). |
| `node mins/scripts/lente.mjs <id> --corrida <caso>` | Hecho; reglas 0.3 con `MINS_REGLAS=0.3`. |
| Tipo «hogar» (patrones) | Se valida el patrón; el armado de un tipo nuevo no está construido. |
| Revisión con extensiones de otra carpeta | `node mins/scripts/revisar-reglas.mjs --extensiones <carpeta>`. |


## 12. Datos de país (reglas 0.4): calibrar el ingreso con datos oficiales
El ingreso por hogar se puede calibrar con una tabla oficial **sin tocar código**.

1. Copia `mins/datos-pais/mx-inegi-enigh-2022/` a una carpeta nueva (por ejemplo, `mins/datos-pais/co-dane-2023/`).
2. Guarda ahí el archivo original de la fuente (PDF, XLSX o CSV) tal como se descargó.
3. Edita `datos-pais.json` (formato `datos-pais-1`):
   - `id`, `pais`, `fuente` (institución, encuesta y cuadro), `anio` y `url` (enlace directo al archivo original).
   - `archivo_original` y `sha256_original` (`Get-FileHash <archivo>` o `sha256sum <archivo>`).
   - `unidad` (moneda y año de los precios), `periodo` y `meses_por_periodo` (3 si es trimestral, 1 si es mensual, 12 si es anual).
   - `medida` (qué ingreso: corriente, monetario, disponible…) y `tabla`: `{ "tipo": "deciles_promedio", "deciles": [10 números, del más pobre al más rico] }`.
4. En una copia de `reglas-0.4.json`, cambia `datos_pais.archivo` a la ruta nueva.
5. Corre `node mins/harness.mjs --reglas 0.4` y `MINS_REGLAS=0.4 node mins/scripts/medir-04.mjs`. La sección 3 de `tablas-reglas-0.4.md` compara decil por decil.

**Cómo se usa** (`mins/scripts/roles-pais.mjs`): los hogares se ordenan por su ingreso total, ya con el rol de pareja; se parten en 10 deciles del mismo tamaño, y el ingreso de cada decil se escala para que su promedio mensual sea el oficial. El orden dentro de cada decil se conserva. Sin el bloque `datos_pais` no se calibra. Solo se acepta `deciles_promedio`: otra forma de tabla (cortes, percentiles) necesita su propio método en `calibrar()`.

**Roles de pareja** (`reglas-0.4.json → roles`): el reparto (los dos aportan, o uno provee y otro cuida), quién decide las compras y los efectos de cada rol en el ingreso, el tiempo y la energía. El rol se sortea por hogar y **nunca lee el sexo**; la prueba «con el rol fijo, cambiar el sexo no mueve nada» lo comprueba en los 10,000 Mins.
