# Encargo 50: meter la Abadesa en el juego

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo
Textos APROBADOS por el autor el 28-12. Haz `docs/encargos/40_abadesa_velas.md` con estos cambios (si chocan, manda este):
- Los textos salen, literales, de `docs/abadesa_textos_corregidos.md` (NO de `abadesa_textos_nuevos.md`). Ignora su lista inicial «Para fijarse al leer». No redactes ninguno mas ni corrijas los del autor.
- La pagina del Libro se queda como esta escrita (año 1421, «colateral de pago», «Cuenta cerrada»), aunque el encargo 40 pida otra cosa.
- Aplica las ocho filas de la tabla de la escena 9 a los dialogos del autor.
- «Devolver la página» da 120 monedas aunque el texto no diga la cifra.
- La frase de Maren y el pozo solo sale en `abadesa_revelacion`, tras el Rey Ciego.
- Las marcas `llave_bosque`, `llave_minas` y `llave_cumbres` ya las lee `src/world/zonas/puertaEmblema.ts`. NO bloquees nada con ellas.
- La puerta del emblema ya esta en la subida norte de Vega: coloca a la Abadesa y las velas sin taparla.
- Ningun camino puede dejar al jugador sin Esquirla: quien ya vencio a Maren recibe su mitad al cargar.
- Primero mira `git status`: hay mucho trabajo sin guardar de otros encargos. No lo reviertas, ni git checkout/stash/reset.
- Todo texto con su ingles en `contenido/idiomas/en/`; `node tools/contenido/idiomas.mjs extrae` y `revisa`.
- En `tools/pruebas/completo.mjs`, el boton recoge antes el botin del suelo: insiste hasta que la vela prenda.
- Pagina de pruebas: `. .pruebas/listo.sh` y `PAGINA=.pruebas/lead.html`.
