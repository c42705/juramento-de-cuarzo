# Publicar el juego

Estado: preparado, NO publicado. Crear cuentas, aceptar términos y publicar lo hace el usuario.

## Qué se sube
`node tools/publica.mjs` genera `dist/web/` (comprimido). Con `python3 -I tools/empaqueta.py NOMBRE --web` sale el zip, con `index.html` en la raíz si es para itch.io.

## Dónde
| Sitio | A favor | Ojo |
|---|---|---|
| **itch.io** (recomendado para empezar) | Gratis, se juega en el navegador, se puede dejar en privado o con contraseña, admite donativos | Zip con `index.html` en la raíz. Límites citados en su foro: 1.000 archivos, 500 MB en total, 200 MB por archivo; confirmar en https://itch.io/docs/creators/html5 |
| **Cloudflare Pages** | Gratis, rápido, dominio propio | Hasta 20.000 archivos en el plan gratis; se citan 25 MiB por archivo, sin confirmar |
| **GitHub Pages** | Ya hay cuenta | Con cuenta gratis exige repositorio PÚBLICO: habría que usar uno aparte solo con `dist/web/` |
| **Steam** | Más alcance | Hace falta envolverlo como programa de escritorio, pagar una cuota y pasar revisión. Más adelante |

## Antes de publicar: BLOQUEOS que decide el usuario
1. **ElevenLabs.** Según `arte/sonido/gasto.json`, casi todo se hizo con la cuenta de PAGO (42734 créditos), y lo generado durante una suscripción de pago sí se puede usar comercialmente, incluso después. Con la cuenta GRATIS se hicieron 1470 créditos: reparto_centinela, reparto_maren, reparto_narracion, reparto_rey_ciego, reparto_sela. Eso no se puede vender y exige crédito.
   - Antes de vender o aceptar donativos: rehacer esos con la cuenta de pago o reemplazarlos, si están en el juego.
   - El usuario debe confirmar que la cuenta marcada «pago» tenía una suscripción activa el 26 y 27-12.
   Fuente: https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform
2. **Aviso de IA.** Steam pide declarar el contenido generado con IA que ve el jugador. En itch.io es obligatorio para recursos; para juegos, recomendable. Texto propuesto en la ficha.
3. **Arte de Gemini:** revisar sus términos de uso comercial antes de vender.
4. **Créditos:** voz Sharvard (CC-BY 3.0, cita obligatoria), fuentes (OFL), three.js y eventemitter3 (MIT).
5. **Nombre:** buscar si «Juramento de Cuarzo» ya está registrado o en uso.

## Ficha (borrador, para aprobar)
- Género: RPG de acción HD-2D. Un jugador. Teclado y mouse, o mando.
- Navegador recomendado: Chrome o Edge en computadora.
- Aviso de IA: «Parte de las imágenes, voces y sonidos se crearon con herramientas de IA y se seleccionaron y editaron a mano».
- Pendiente del usuario: descripción corta y larga, capturas favoritas, portada, clasificación por edad, precio o donativo.
