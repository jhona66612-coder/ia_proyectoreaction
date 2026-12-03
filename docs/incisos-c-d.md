# Punto 4: mejora del agente decisor

## c) Implementación

Implementé una tabla de transposiciones dentro del agente decisor. La memoria se crea en cada decisión y almacena hasta 12.000 entradas. Cada clave identifica el tablero simulado, el turno, el contador de jugadas y la profundidad pendiente. De esta manera, no confundo posiciones parecidas ni mezclo escenarios ocultos diferentes. Antes de expandir un subárbol, consulto la memoria. Si encuentro un valor exacto lo reutilizo; si encuentro un límite inferior o superior, ajusto alfa o beta. Guardo el resultado cuando la búsqueda termina, distinguiendo EXACT, LOWER y UPPER. Para reducir el costo de la memoria, solo almaceno subárboles con al menos dos niveles pendientes. También incorporé una opción para activarla y métricas visibles en el panel IA.

Código: [tabla de transposiciones](../shared/transposition.mjs), [agente decisor](../shared/ai.mjs), [pruebas](../tests/transposition.test.mjs).

![Memoria del agente](capturas/01-codigo-memoria.png)

![Integración con Minimax](capturas/02-codigo-minimax.png)

## d) Resultados

Comparé las dos versiones en seis posiciones de tableros de 4 × 4: tres clásicas y tres tácticas. Usé las mismas semillas, pesos, escenarios y profundidad 5, con cinco mediciones por variante y orden alternado. Todas las búsquedas completaron la profundidad solicitada y coincidieron en la jugada, valoración y cinco alternativas principales. Los estados evaluados disminuyeron de 230.615 a 200.985, una reducción del 12,85 %. Registré 1.191 reutilizaciones en la suma de una ejecución por posición. La suma de los tiempos medianos pasó de 591,44 a 565,27 ms (4,42 % menos). En una posición la memoria fue más lenta. Concluyo que en esta muestra reduje el trabajo repetido y obtuve una mejora temporal global modesta, sin afirmar que siempre será más rápido ni que jugará mejor. También comprobé la aplicación publicada en Render desde una vista móvil de 390 × 844: creé una partida, ejecuté una jugada y recuperé el estado al recargar con Supabase. En nivel Táctico completó profundidad 3, reutilizó 32 resultados y registró 285,75 ms de búsqueda. Esta comprobación de funcionamiento es independiente del experimento comparativo local.

![Comparación medida](capturas/03-resultados.png)

![Panel IA en Render](capturas/04-panel-ia-render.png)

31 pruebas automatizadas aprobadas. El experimento comprobó la equivalencia de decisiones y alternativas en las 60 ejecuciones medidas. Los tiempos corresponden a cómputo local, no a latencia de Render.

## Cómo repetir la demostración

1. Ejecutar `npm test` y `npm run compare:memory`.
2. Ejecutar `node scripts/build-memory-evidence.mjs` para actualizar el informe a partir de las mediciones.
3. Abrir el juego, elegir 4 × 4, Clásico, Observar IA contra IA y Táctico; dejar activada la memoria.
4. Empezar, avanzar un turno y abrir IA. Allí se muestran reutilizaciones y entradas de la última decisión.
5. La opción de memoria se cambia al configurar una nueva partida. El enlace del Laboratorio abre la comparación registrada.

![Configuración móvil](capturas/05-configuracion-movil.png)

En una prueba pública del nivel Experto se activó la jugada de respaldo del supervisor de tiempo. La demostración móvil adjunta utiliza Táctico; el experimento comparativo de profundidad 5 se completó localmente.

La memoria es temporal por decisión y no necesita tablas nuevas en Supabase. El servidor guarda la opción y las métricas en la sesión existente.
