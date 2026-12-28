# Encargo: tres especiales con dibujos cuadro a cuadro

Proyecto: /media/carlos/0AF2B92BF2B91BBF3/Projectos/github/juramento-de-cuarzo. export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH
Lee `docs/estilo_efectos.md`. El usuario eligió los diseños y ya hay dibujos: `assets/efectos/{marea,corriente,derrumbe}.png`, 1536x768, 8 cuadros en 4x2 (de izquierda a derecha y de arriba abajo), fondo transparente, dibujados mirando a la DERECHA. Diseños elegidos: `.pruebas/especiales/eleg_{marea,corriente,derrumbe}.png`. Tu trabajo es animarlos en el juego; NO los modifiques.

## Qué hacer (en `src/systems/legendVfx.ts` o en un archivo nuevo al lado)
Sustituye el dibujo por código de Corriente del Vado, Marea Blanca y Derrumbe (tipos 5, 7 y 8; borra sus sombreadores viejos) por láminas que reproducen los cuadros. Último Filo, Mil Facetas, Aguja del Cuarzo y las legendarias NO se tocan.
- Lámina vertical de cara a la cámara, base apoyada en el suelo. Si el golpe va hacia la izquierda de la pantalla, se voltea en horizontal. Hacia arriba o abajo de la pantalla: misma lámina, colocada a lo largo del camino.
- Mezcla normal con alfa (hay partes oscuras), sin iluminación, `depthWrite` false, `toneMapped` como el resto de efectos. Textura sRGB, con filtro lineal y mipmaps, sin que un cuadro se cuele en el vecino (recorta medio píxel la UV). Carga anticipada: nada de tirones en el primer uso.
- Resplandor: una segunda pasada aditiva del mismo cuadro, desenfocada barato (mipmap alto con `textureLod` o sesgo) y agrandada un 15 %, con el color del arma, intensidad 0,5. Y luz en el suelo: mancha ovalada suave aditiva bajo el efecto.
- Los cuadros no van a ritmo fijo: tabla de duraciones por especial, comentada. Los cuadros 3 y 4 se sostienen; 1 y 2 son muy rápidos. No hay fundido de transparencia: el final ya viene roto en los cuadros 6 a 8.

| Especial | Montaje | Tamaño y tiempos |
|---|---|---|
| Marea Blanca | UNA lámina que recorre los 8 m mientras pasa los cuadros 1 a 5; rompe al final con 6 a 8. Detrás, la sal en el suelo que ya existe, más tenue | alto 4 m en el cuadro 4. Cuadros: 60, 60, 90, 200, 120, 90, 90, 80 ms, ajustados al avance real del daño |
| Corriente del Vado | CINCO láminas, una por tajo, cuando golpea cada uno, a lo largo de los 5 m. Alternan volteo vertical (arriba/abajo), giro de ±25° y escala de 0,9 a 1,15; la quinta, 1,4 | alto 2,8 m. Cuadros: 25, 25, 50, 70, 50, 50, 50, 40 ms |
| Derrumbe | CINCO láminas en fila cada 1,5 m, que brotan una tras otra cada 60 ms alejándose de Sela. Escalas 0,6; 0,8; 1,3; 0,9; 0,7. Volteo e inclinación (máx. 10°) alternos para que no se note la repetición | alto base 3 m. Cuadros: 50, 40, 60, 160, 80, 80, 80, 60 ms |

- Conserva los avisos (fase 0) solo si siguen viéndose bien; el del Derrumbe y el de la Marea, máximo 0,15 s.
- Sacudida de cámara leve en el golpe si el juego ya tiene una; ninguna con efectos reducidos. Con efectos reducidos, sin resplandor.
- Máximo 12 llamadas de dibujo por especial; usa InstancedMesh si hace falta. Reutiliza objetos: nada de `new` por fotograma.
- NO cambies daños, alcances, tiempos del golpe, textos, sonidos ni colores. El dibujo se ajusta al daño, no al revés.
- El empaquetado del juego (`tools/empaqueta.py` y el build) tiene que incluir `assets/efectos/`. Compruébalo.

## Pruebas
En `tools/pruebas/especiales.mjs`: las texturas cargan; número de láminas por especial (1, 5, 5); se voltean al golpear a la izquierda; al acabar no queda ninguna visible. Tiras nuevas `tira_{hoja_de_vado,sable_salino,mandoble_de_ceniza}.png` con 6 momentos: deben cubrir la carga, el cuadro 4 y la ruptura. Una más hacia la izquierda y otra hacia arriba para Marea: `tira_marea_{izquierda,arriba}.png`. Míralas si puedes. FPS antes y después.
Pasa `npm run -s check`, `. .pruebas/listo.sh` y con `PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/X.mjs`: especiales, armas, particulas, hechizos.
PROHIBIDO: git commit/push, instalar, quitar comprobaciones, editar los PNG. Termina con ## Findings y ## Status. Máximo 30 líneas.
