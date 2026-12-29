# 71 · Caída ocasional ante Maren y peso de la web

## Parte 1: `tools/pruebas/especial_freno.mjs`
Caso «maren, weapon.vado_blade, a (solo especial), DESPUÉS»: Sela a veces cae cerca de los 5 minutos. Pasó en 4 de 10 corridas con el código de Ojos Abiertos y en 0 de 6 antes de él (commit `0e68878` más la rama `taller/luz`). Son pocas muestras: la diferencia puede ser azar.
1. La prueba siembra `Math.random`, pero los tiempos varían entre corridas. Encuentra qué queda sin sembrar o depende del reloj real y hazla repetible de verdad.
2. Ya repetible, corre ese caso con al menos 20 semillas en el código actual y en el de antes (`git show`/`git archive` del commit `77dc723` a una carpeta temporal dentro de `.pruebas/`; no cambies de rama). Haz un modo que corra solo ese caso para que sea rápido.
3. Di con números si Ojos Abiertos cambió algo o si es una pelea que ya se perdía a veces. Si hay un cambio real sin Ojos Abiertos activo, encuentra la línea y corrígela. Si es normal, NO cambies daño, vida ni patrones: explica qué golpes la derriban y propone cómo debería juzgarlo la prueba, sin aflojarla tú.

## Parte 2: la web pesa 82 MB y el tope es 80
Busca qué se puede reducir **sin pérdida visible ni audible**: archivos sin usar que entran al paquete, duplicados, formatos sin comprimir. Entrega una lista con el ahorro de cada uno. Aplica solo quitar del paquete lo que compruebes que nadie usa. No recomprimas imágenes, sonido ni video: propónlo. No borres originales.

Pasa `npm run -s check`, `publica` si cambiaste el paquete y `especial_freno` completo. No uses git para cambiar nada. Informe en español neutral con `## Findings` (números literales) y `## Status`.
