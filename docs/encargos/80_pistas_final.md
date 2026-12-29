# 80 · Pistas del Final I
Textos definitivos: no los cambies. El inglés sí lo traduces tú, igual de simple.

| Misión | Dónde | Texto |
| --- | --- | --- |
| `sq_mill_toll` | nota del peaje, `02_sendero_molino.json` | Aquí se pagan ciento cincuenta. El altar de arriba cobra mucho más. |
| `sq_vado_merchant` | rumor de Mara, `03_vado_ceniza.json` | Guarda tus monedas si piensas subir. Dicen que el altar pide cinco mil. |
| `sq_marsh` | tablón de la balsa, `05_parajes.json` | No fuerces el Pozo. El altar recuerda a quien entra sin llave. |
| `sq_mines` | pizarra del salón, `05_parajes.json` | Con tres fragmentos se abre la barrera. No hace falta romper el Pozo. |
| `sq_velas` | nota junto a las velas, `20_abadesa.json` | Falta una hoja en el Libro. Léela antes de subir. |
| `sq_peaks` | losa de la cumbre, `05_parajes.json` | Sube de noche. De día, la Madre no escucha. |
| `sq_forest` | corteza del bosque, `05_parajes.json` | Seis guardianes cuidan el camino. Mientras quede uno, la cuenta sigue abierta. |
| `sq_frost_fang` | Altar Helado, `02_sendero_molino.json` | Tres armas nacieron del Juramento: alba, escarcha y noche. Llévalas juntas al altar. |

1. Comprueba cada pista contra la condición real del Final I (`contenido/historia/04_alto_sello.json`, `contenido/finales.json`, `src/juego/finales.ts`). Si alguna dice algo falso, NO la cambies: dilo en el informe.
2. Cada una aparece una vez, como línea extra donde ya se lee o se habla en esa misión, sin tapar información necesaria ni crear pasos u objetos nuevos. Si no existe el sitio indicado, usa el texto examinable más cercano de esa misma misión.
3. Deben caber en el cuadro de diálogo en español e inglés, también en táctil.
4. Escribe `tools/pruebas/pistas.mjs`: cada pista sale en su sitio, en los dos idiomas.
Pruebas: check, contenido, idiomas revisa, `pistas`, `velas`, `progreso`, `letreros`, `completo`.
