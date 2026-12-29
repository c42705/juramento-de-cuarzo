# Encargo 64: propuestas de historia y textos para que el autor elija
Solo documentos: no toques `src/` ni `contenido/historia/`. Manda la carpeta `docs/Alto-Sello-Abbess-Narrative-Script/`; resumen en `docs/HISTORIA.md`; textos en `docs/guion_textos.json`. Lee también `docs/revision_historia.md`, `contenido/VOCABULARIO.md` y `contenido/historia/`.
Entrega `docs/propuestas/historia_29-12.md`, corto y fácil de leer, con:
1. **Cinco dudas** de la revisión (12 pista del cofre, 14 quién abre el Pozo, 23 descuento del Clérigo, 25 «segundo despertar», 28 dónde reaparece Sela al salir de las salas): qué pasa hoy en el juego (archivo y línea), 2 o 3 opciones de una frase y cuál recomiendas. Si `DECISIONES.md` ya responde alguna, cítala y márcala cerrada.
2. **Pistas del Final I** (rito de 5.000 en el Altar Helado, sin forzar el Pozo): en qué misiones secundarias van y 2 versiones de cada frase, 25 palabras como mucho, que insinúen sin revelar.
3. **Basto y la confesión del Anciano:** qué escribió ya el autor y qué líneas faltan, con borrador de cada una. El Anciano no nombra a Maren: dice «la madre de la niña».
4. **Capilla:** pagar a plazos o romper la grieta lateral: diálogos de las dos vías.
Los puntos 3 y 4 van además como `contenido/en_espera/30_basto.json` y `contenido/en_espera/31_capilla.json`, con el formato de `contenido/historia/20_abadesa.json`; `npm run -s contenido` debe seguir en BIEN.

REGLAS: trabaja SOLO en el directorio actual. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH. PROHIBIDO: git que cambie algo (commit, push, checkout, stash, reset, restore), instalar, borrar lo que no creaste, subir o publicar nada. No decidas nada creativo: el autor elige sonidos, iconos, estilo, colores y textos; tú preparas opciones apagadas por defecto. Lee `DECISIONES.md` y no propongas lo ya rechazado ni preguntes lo ya decidido. Español latino neutral, sin modismos. Guarda avances en archivos según terminas cada parte: el equipo se suspende a una hora fija y solo cuenta lo guardado.
Termina con ## Findings (qué hiciste, archivos, resultado literal de cada prueba, dudas) y ## Status.
