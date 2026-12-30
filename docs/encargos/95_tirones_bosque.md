# 95 · Tirones en el Bosque con muchos enemigos
Tras el encargo 85, el Bosque Petrificado sigue con cuadros de 850 a 1.178 ms con 12 y 22 enemigos (`enjambre`), aunque ya no crecen geometrías, texturas ni programas. Se midió con carga: repite con la máquina libre.
1. Encuentra QUÉ ocurre en el cuadro más lento (perfil de CPU de Chrome, compilación de programas, subida de texturas, recolección de memoria, sombras). Prueba la causa con números antes de tocar.
2. Corrígela sin cambiar aspecto, sonido, reglas ni cantidad de enemigos. Meta: ningún cuadro de más de 150 ms y mediana de CPU por debajo de 16 ms con 12.
3. `vega_cuarzo` añade 2 programas al entrar: encuéntralos.
4. `sima_cuarzo` y `raiz_padre` tienen los peores 5 s (524 y 239 ms): misma búsqueda.
Mide tres veces antes y tres después, alternadas. Actualiza `docs/rendimiento.md`. Capturas iguales antes y después de cada zona tocada.
Pruebas: check, `enjambre`, `fugas`, `sombreadores`, `huecos`, `bossrush`, `completo teclado`.
