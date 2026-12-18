# Piloto: llamadas de Savant hechas por `opencode run` (apartadas)

Son 176 llamadas de las formas A (165), B (1) y C (10), hechas antes de la decisión del 12-dic de pasar Savant a la API directa con el prompt de sistema del protocolo.
OpenCode añade su propio prompt de sistema (unos 770 tokens de entrada para un mensaje de 15 en la prueba), y esa variable no está controlada.
Por eso estos archivos **no** se mezclan con A, B y C. Se conservan solo como dato aparte, para estimar el efecto de la vía.
El análisis principal lee únicamente `experimento/raw/`.
