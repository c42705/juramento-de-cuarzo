# 77 · Corregir los fallos técnicos de los informes A y B
Los informes completos se copian abajo de la carpeta: `.pruebas/informes/A_codigo.md` y `.pruebas/informes/B_atascos.md`.
Corrige SOLO esto, comprobando antes que el fallo sea real:
- A1: partidas viejas que ya abrieron el cofre no reciben las recetas nuevas.
- A2: el minimapa enseña jefes desde lejos y cofres o salas secretas detrás de muros agrietados, tapones, rocas o hielo. Un jefe aparece cuando Sela lo tiene cerca y a la vista o ya pelea con él. Lo secreto aparece al descubrirse.
- A3: abrir un menú, diálogo o tienda durante el oscurecimiento no debe viajar por detrás; bloquea la entrada mientras oscurece.
- B4: tras el Final I y «Continuar», el altar no vuelve a cobrar 5.000. No cambies qué finales se ofrecen.
- B5: la Abadesa no debe decir que ya tienes la mitad de Maren si sigue en el suelo. Solo condiciones, reutilizando diálogos que ya existen; si hace falta un texto nuevo, no lo escribas: anótalo.
- B6: la misión del Rey Ciego no debe activarse sin la Esquirla del Sello.
- B7: el Ascua en el Altar Helado revive ahí mismo y conserva braseros y oleada.
NO toques textos de historia, precios, estadísticas, B1, B2, B3, B8 ni B9: los decide el autor.
No toques `src/systems/nivel.ts`, `src/juego/llaves.ts`, `contenido/objetos.json` ni `src/data/recipes.ts` salvo que A1 lo exija: otro trabajo los está editando.
Escribe `tools/pruebas/arreglos_29.mjs` con un caso por fallo, que falle con el código anterior.
