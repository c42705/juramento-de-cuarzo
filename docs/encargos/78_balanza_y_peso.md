# 78 · Icono de la balanza y web por debajo de 80 MB
## Parte 1
Lámina: `/media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-cinematicas/borradores_iconos/diezmo_opciones.jpg` (2x2; solo leerla). El autor eligió la de **abajo a la izquierda**, la balanza. Recórtala entera, con fondo transparente y sin halo, igual que los demás accesorios de `assets/icons`, y úsala en `acc.ascenso` (inventario, aviso y mejoras). No redibujes. En los textos `ascenso.*` quita «[borrador]» y «[draft]» y actualiza `tools/pruebas/ascenso.mjs` si los exige.
## Parte 2
`node tools/publica.mjs` da unos 81,5 MB y el tope es 80. Baja a 79 MB o menos **solo en el paquete `dist/web`**, sin tocar originales y sin pérdida visible ni audible. Candidatos: vista previa del menú de equipo (carga hojas completas `sela_*.webp`, casi 5 MB: genera solo el cuadro que se enseña, comprobando antes que nadie más use esas hojas), letras Spectral a WOFF2, sonidos sin ninguna llamada. No recomprimas música, voces ni video.
Comprueba con el paquete `dist/web` abierto en el navegador que el menú de equipo se ve igual (captura antes y después) y que no hay archivos perdidos.
Pruebas: check, contenido, idiomas revisa, `ascenso`, `menus`, `equipos` (REGLAS=1), `publica`.
