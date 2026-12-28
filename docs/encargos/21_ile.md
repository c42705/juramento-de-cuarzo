# Encargo: la hermana Ile

Solo diálogos y un personaje. NO hay misión (no la inventes). Todos los ids empiezan por `ile`.

## Textos
Copia PALABRA POR PALABRA las claves `dlg.ile.*` de `docs/Alto-Sello-Abbess-Narrative-Script/01-dialogos-vado.md` («CLAVES FINALES»). `04-revision-continuidad.md`, en la misma carpeta, manda en `ile.final.2` y `.3` (R-07), `ile.both_done.1` (R-11) y `ile.waiting.1` (R-12). Si un texto trae un salto de línea en medio de una palabra, únelo. Las frases que dice Sela van entre « ».

## Personaje `ile`
- Voz nueva `ile`, nombre «Hermana Ile», SIN retrato (falta su dibujo). Imagen `ile` (ya registrada en `contenido/dibujos.json`).
- Zona `vado_ceniza`, sitio libre a pocos pasos del pozo (`vado_well`), sin taparlo ni estorbar el paso. Etiqueta «Hablar con la hermana Ile». Quieta.
- `dialogo`, en este orden:
  1. `vencido:rey_ciego` -> ile_final
  2. `vencido:maren` y `vencido:centinela` -> ile_ambos
  3. `vencido:maren` -> ile_tras_sima
  4. `vencido:centinela` -> ile_tras_vega
  5. `marca:pozo_abierto` -> ile_tras_sello
  6. `marca:ile_conocida` -> ile_espera
  7. si no -> ile_saludo

## Diálogos (habla siempre Ile; las opciones son de Sela)
- ile_saludo: intro.1, .2. Opciones: intro.opt.lore -> ile_sello; intro.opt.leave. Las dos ponen `marca:ile_conocida`.
- ile_sello: lore.1, .2. Una opción: «Marcharse».
- ile_espera: waiting.1. Opciones: `ile.opt.deliver`, solo visible con `tiene:quartz_key`, que lleva (`va`) al diálogo del pozo que ya existe para abrirlo con la llave (mira `vado_well` en `contenido/historia/03_vado_ceniza.json` y usa el suyo, sin copiar sus efectos); y `ile.opt.not_yet`.
- ile_tras_sello: after_seal.1. ile_tras_sima: after_pit.1, .2. ile_tras_vega: after_warden.1, .2. ile_ambos: both_done.1, .2. ile_final: final.1, .2, .3. Cada uno con una sola opción «Marcharse».

Apunta en «Dudas» cualquier choque con lo que ya dice el juego sobre el pozo o la llave.
