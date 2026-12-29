# 73 · Interfaz aprobada y minimapa completo
1. Fundido, minimapa y rotura pasan a ser lo normal, sin `?borrador=`. Quita la bandera. Respeta efectos reducidos.
2. Minimapa, pedido literal del autor: «el minimapa tiene que marcar cofres por descubrir y descubiertos. Npc y colores de misión principal y secundaria. Cofres con icono de cofre».
   - Cofres con icono de cofre: por descubrir y ya abiertos deben distinguirse de un vistazo (cerrado y abierto). Reutiliza un icono de cofre que ya exista en el juego; si no hay, uno sencillo con el mismo estilo del minimapa.
   - No marques los cofres que la historia oculta hasta cumplir una condición (por ejemplo, el del molino): sería revelar un secreto.
   - Personajes visibles en la zona, distintos de cofres y salidas. Misión principal dorada y secundarias azules, con los mismos colores que ya usa el juego.
   - Leyenda corta en español e inglés. Que se lea a 1280x720 y en táctil; máximo 5 redibujos por segundo.
3. Prueba propia `tools/pruebas/interfaz.mjs`: cofre cerrado y abierto, cofre oculto, personaje, misión principal y secundaria, minimapa oculto en diálogo y menú, fundido (morir o cargar mientras oscurece no debe teletransportar), rotura (debilidad oculta y descubierta, y al recargar).
4. Capturas en `.pruebas/interfaz/hoja.jpg`.
Pruebas: check, contenido, idiomas revisa, `interfaz`, `menus`, `letreros`, `huecos`, `fugas`, `sombreadores`, `auditoria`, `enjambre`.
