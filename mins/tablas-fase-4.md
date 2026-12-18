> **Plan B híbrido (GH):** la puerta de la fase 3 pasó con plan B híbrido. La fórmula decide cómo responde cada Min a un cambio; Snap pone su nivel de base y la reacción visible.

# Tablas de la fase 4 · voz y panel

Generado por `node mins/scripts/voz/voces.mjs` desde lo guardado en `mins/raw/`.

## 1. Voz fiel (N7) e inválidas

- Mins que publican (100 × 7 mensajes): 227
- Voz válida al primer intento: 172; tras un reintento: 35; inválidas: 20 (8.811 %, meta ≤ 2 %)
- N7, el tema de Snap coincide con el decidido: **0.912** (207 de 227; meta ≥ 0.85). Se cuenta la voz final (primer intento o reintento).

## 2. Variedad del texto (como M3)

- {"textos":207,"distintos":1,"inicios_distintos":0.874,"jaccard_medio":0.03}

## 3. Panel (12 Mins por mensaje, Savant con contexto largo)

| Mensaje | Respondidos | No encaja | Desacuerdo | Variables que contradicen |
|---|---:|---:|---:|---|
| m1_hb17 | 12/12 | 1 | 0.083 | a compartir |
| m2_anuncioA | 12/12 | 0 | 0 |  |
| m3_a22 | 12/12 | 1 | 0.083 | generosidad |
| p_ahorra_tiempo | 12/12 | 0 | 0 |  |
| p_sin_esfuerzo | 12/12 | 0 | 0 |  |
| p_ingreso_extra | 12/12 | 0 | 0 |  |
| p_curso_largo | 12/12 | 0 | 0 |  |

Desacuerdo total del panel: **0.024**.

## 4. Diez ejemplos: ficha, decisión y frase

**m1_hb17 · share**
```
min_id: MIN-0419-01949. Edad 46, empleo, 2 a cargo. Intereses: aprendizaje, viajes.
Recursos: tiempo 0.19, dinero 0.75, energía 0.46. Escepticismo 0.26.
Gancho: dinero (gana 0.17). Freno: energia (le cuesta energia 0.33).
REACCIÓN DECIDIDA: share. TEMA: a_favor.
```
> Comparto esto: probar un presupuesto de ejemplo sin pagar primero me parece buen paso para organizarse.

**m1_hb17 · comment_critique**
```
min_id: MIN-0419-03183. Edad 49, empleo, 3 a cargo. Intereses: hábitos, ahorro.
Recursos: tiempo 0.07, dinero 0.78, energía 0.58. Escepticismo 0.93.
Gancho: dinero (gana 0.24). Freno: riesgo (le cuesta riesgo 0.14).
REACCIÓN DECIDIDA: comment_critique. TEMA: desconfianza.
```
> ¿Y qué tan segura está mi información? Un ejemplo gratis no me convence de soltar mis datos de gastos.

**m1_hb17 · comment_support**
```
min_id: MIN-0419-00072. Edad 31, hogar, 0 a cargo. Intereses: aprendizaje, hábitos.
Recursos: tiempo 0.43, dinero 0.41, energía 0.85. Escepticismo 0.02.
Gancho: dinero (gana 0.45). Freno: dinero (pide 149 MXN y tiene 669 disponibles).
REACCIÓN DECIDIDA: comment_support. TEMA: a_favor.
```
> Me gusta que puedas probar el presupuesto antes de pagar. Lo voy a intentar esta semana.

**m2_anuncioA · share**
```
min_id: MIN-0419-01949. Edad 46, empleo, 2 a cargo. Intereses: aprendizaje, viajes.
Recursos: tiempo 0.19, dinero 0.75, energía 0.46. Escepticismo 0.26.
Gancho: dinero (gana 0.17). Freno: energia (le cuesta energia 0.33).
REACCIÓN DECIDIDA: share. TEMA: a_favor.
```
> Con dos a cargo, cada peso cuenta. Ya lo comparto: si te deja probar el presupuesto antes de pagar, vale la pena verlo.

**m2_anuncioA · comment_critique**
```
min_id: MIN-0419-03183. Edad 49, empleo, 3 a cargo. Intereses: hábitos, ahorro.
Recursos: tiempo 0.07, dinero 0.78, energía 0.58. Escepticismo 0.93.
Gancho: dinero (gana 0.24). Freno: riesgo (le cuesta riesgo 0.14).
REACCIÓN DECIDIDA: comment_critique. TEMA: desconfianza.
```
> Con tanta promesa de ahorro garantizado, desconfío. Enséñenme el presupuesto de ejemplo y cómo calculan lo que ahorro.

**m3_a22 · comment_critique**
```
min_id: MIN-0419-03183. Edad 49, empleo, 3 a cargo. Intereses: hábitos, ahorro.
Recursos: tiempo 0.07, dinero 0.78, energía 0.58. Escepticismo 0.93.
Gancho: dinero (gana 0.24). Freno: riesgo (le cuesta riesgo 0.14).
REACCIÓN DECIDIDA: comment_critique. TEMA: desconfianza.
```
> Desconfío un poco: ya he pagado apps que prometen ahorros y no cumplen. Quiero ver que el presupuesto de ejemplo sea real.

**p_ahorra_tiempo · comment_critique**
```
min_id: MIN-0419-00383. Edad 37, empleo, 2 a cargo. Intereses: viajes, hábitos.
Recursos: tiempo 0.23, dinero 0.25, energía 0.72. Escepticismo 0.51.
Gancho: tiempo (gana 0.48). Freno: dinero (pide 399 MXN y tiene 382 disponibles).
REACCIÓN DECIDIDA: comment_critique. TEMA: precio.
```
> 399 al mes no es poco cuando apenas me quedan 382 libres. Prefiero hacerlos yo antes que pagar por algo que aún no pruebo.

**p_sin_esfuerzo · comment_critique**
```
min_id: MIN-0419-02795. Edad 57, sin_empleo, 1 a cargo. Intereses: ahorro, aprendizaje.
Recursos: tiempo 0.68, dinero 0.10, energía 0.45. Escepticismo 0.41.
Gancho: energia (gana 0.53). Freno: dinero (pide 249 MXN y tiene 222 disponibles).
REACCIÓN DECIDIDA: comment_critique. TEMA: precio.
```
> Me gusta ahorrar esfuerzo, pero 249 al mes es justo lo que no me sobra; ¿se puede pagar por pedido?

**p_ingreso_extra · comment_critique**
```
min_id: MIN-0419-03183. Edad 49, empleo, 3 a cargo. Intereses: hábitos, ahorro.
Recursos: tiempo 0.07, dinero 0.78, energía 0.58. Escepticismo 0.93.
Gancho: dinero (gana 0.28). Freno: tiempo (le cuesta tiempo 0.39).
REACCIÓN DECIDIDA: comment_critique. TEMA: tiempo.
```
> Con tres hijos y jornada completa, seis horas extra no existen. ¿Cuánto se gana realmente? Necesito números, no promesas.

**p_curso_largo · comment_critique**
```
min_id: MIN-0419-00383. Edad 37, empleo, 2 a cargo. Intereses: viajes, hábitos.
Recursos: tiempo 0.23, dinero 0.25, energía 0.72. Escepticismo 0.51.
Gancho: estatus (gana 0.25). Freno: dinero (pide 1500 MXN y tiene 382 disponibles).
REACCIÓN DECIDIDA: comment_critique. TEMA: precio.
```
> 1,500 pesos se me hace mucho ahorita, con dos hijos. ¿Hay beca o pago en parcialidades?
