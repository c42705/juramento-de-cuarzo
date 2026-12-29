# Para la mañana del 29-12

Todo está unido en `main` de esta computadora. **No está publicado ni subido a GitHub.**

## Terminado y probado
- Entrar al Bosque por primera vez: el tirón baja de 187 a 64 ms (medido por Gemini).
- Guardar en las salas de los tres jefes ya no devuelve a Vado Ceniza al cargar. **La Prueba 7 publicada sí tiene ese fallo.**
- Ojos Abiertos y quinto segmento de ATB al vencer al Rey Ciego. Textos y número de niveles (5) sin aprobar.

## Borradores apagados, esperan tu decisión (`.pruebas/manana/`)
1. Relámpago A, B o C.
2. Fundido, minimapa y rotura. Los arreglos del fundido (morir o cargar mientras oscurece) no tienen prueba propia.
3. Ocho iconos, láminas A y B.
4. Doce logotipos de lugares y cuatro anuncios de combate.
5. Equipo 34 a 99 y vida de jefes: `docs/propuestas/equipo_34_99.md`.
6. Historia (Final I, Basto, Anciano, Capilla): `docs/propuestas/historia_29-12.md`.

## Sin resolver
- `especial_freno`: Sela, usando solo el especial con la Hoja de Vado contra Maren, a veces cae cerca de los 5 minutos.
  Ocurrió en 4 de 10 corridas de las versiones con Ojos Abiertos y en 0 de 6 de la rama sin él. Causa sin encontrar.
  Se corrigió de paso la curva de ralentización de desvíos y remates, que había cambiado sin querer, pero no bastó.
- El paquete web pesa 82 MB y el tope propio es 80. Ya era así en la Prueba 7.
- La batería completa pasó antes de los últimos arreglos; después solo se repitieron las pruebas afectadas.
