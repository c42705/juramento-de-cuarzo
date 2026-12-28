# Noche del 28-12: trabajo autónomo

Pedido del usuario: «mañana quiero una versión jugable, haz todo lo técnico que no requiere de mi atención o aprobación». Pruebas visuales permitidas (gif/video). Cuidar el disco. Usar Gemini.
Nada creativo sin él: se deja listo y anotado para que lo apruebe. No se publica nada en público ni se crean cuentas.

Orden (un solo encargo que escriba a la vez):
1. [x] Especiales: errores, luz y partículas (encargo 41)
2. [x] Compresión del juego para publicar (42)
3. [x] Rendimiento: 60 fps medidos por zona y jefe; tirones de carga (43)
4. [x] Idiomas: sacar los textos, selector y traducción al inglés (44)
5. [x] Refactor de archivos grandes, sin cambiar nada visible (45)
6. [x] Revisión de inconsistencias de la historia: solo informe (Gemini)
7. [x] Preparar la publicación web / tienda: guía, licencias, página de descarga (46)
8. [x] Animaciones: informe y arreglos técnicos (transiciones, saltos)
9. [x] Versión jugable: zip probado
Si sobra tiempo: Abadesa (40), con los textos nuevos aparte para que él los lea.

## Para que el usuario decida
- Historia: `docs/revision_historia.md`, 34 puntos; 3 corregidos. Los demás esperan su decisión; el 19 y 20 ya decididos (por programar).
- Publicar: `docs/PUBLICAR.md`. Suscripción de ElevenLabs confirmada; quedan por revisar las voces de prueba hechas con la cuenta gratis.
- Especiales: APROBADOS los tres (28-12).
- Compresión: 175 MB a 79 MB; hasta el título se bajan 14 MB en vez de 54. Son 980 archivos: muy cerca del límite de 1.000 que se cita para itch.io (si hace falta, se unen los sonidos cortos en un solo archivo).
- Pausa de 02:44 a 11:27 (PC suspendida). El encargo 43 se cortó por tiempo; se cierra con 43b_cierre.
- Por preguntar (de una en una): 12 (pista del cofre antes de la confesión), 14 (quién abre el Pozo, Ile o Sela), 23 (descuento del Clérigo), 25 («segundo despertar»), 28 (dónde reaparece Sela al salir de las salas), icono del Núcleo de Veta (faltan borradores), textos en inglés.
- Correr de Sela: los pies patinan porque la zancada dibujada es corta (1,15 m contra 2,35 m que avanza). Opciones: dejarlo, un ritmo intermedio (se vería más rápido) o dibujar una zancada más larga.
- **Versión jugable: `prueba-28-dic`** (zip completo 167 MB y zip web 76 MB en `.pruebas/entrega/`). Batería limpia. El recorrido automático falla a veces en un punto suelto (2 de 13: un farol de las Minas y una ruta en Cumbres); no se repite en el mismo sitio y parece del robot, sin confirmar.
- Inglés: borrador completo; arranca en español hasta que se apruebe (`SIGUE_AL_NAVEGADOR` en `src/i18n/index.ts`).
- Encargo 45 (archivos grandes) hecho; en curso el 47 (tirón al entrar en zonas).
