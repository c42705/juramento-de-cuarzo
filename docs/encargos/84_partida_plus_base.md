# 84 · Nueva Partida Plus: la base (sin interfaz)
Plan: `docs/propuestas/nueva_partida_plus.md`, encargos 1, 2, 3, 5 y 7. Decisiones del autor en `DECISIONES.md`; mandan sobre el plan:
- Mapa: se conservan mapa y viajes rápidos. Un destino queda bloqueado mientras en ESTA partida no se haya abierto la puerta o barrera que lleva a él. Nadie debe saltarse la historia ni quedar atrapado en una zona. Lista cada destino con su condición.
- Partes del Veredicto: se conservan las que tenía; sus cofres pasan a dar monedas y materiales, según el nivel de su zona. Sigue siendo posible forjar la espada con las que falten.
- El Diezmo ya obtenido se conserva y no se entrega dos veces.
Pendiente del autor, NO lo hagas: cómo se entra (título, pantalla final), distintivo visual, varios ciclos. Déjalo preparado con un campo de ciclo numérico y una función interna que las pruebas puedan llamar.
Reglas: una partida normal no cambia en nada (compruébalo con números iguales antes y después). Las partidas guardadas viejas cargan igual. Empezar la partida plus nunca borra la guardada sin copia válida. Jefes: unos 4 minutos, medidos con simulación y semillas.
Prueba nueva `tools/pruebas/partida_plus.mjs`: qué se conserva y qué no, tercer equipo, llaves, finales, cofres del Veredicto con 0, 1, 2, 3 partes y espada forjada, viajes bloqueados y desbloqueados, guardar y recargar, niveles de enemigos, daño máximo.
Pruebas: check, contenido, `partida_plus`, `progreso`, `llaves`, `equipos` (REGLAS=1), `finales`, `bossrush`, `ascenso`, `completo teclado`.
