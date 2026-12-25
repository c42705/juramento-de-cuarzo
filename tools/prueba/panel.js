// Panel de la prueba de batalla y piloto de exhibicion. Usa el juego real a traves de window.game y del teclado.
(() => {
  const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; }, w = (s) => new Promise((r) => setTimeout(r, s * 1000));
  const JEFES = [['vega_cuarzo', 'Centinela', -2, 2], ['sima_cuarzo', 'Maren', -7, 4], ['alto_sello', 'Rey Ciego', -2.4, 3]];
  const ARMAS = [['sun_edge', 'Filo del Alba', 'Quemadura · Ignición', '#ff7a1e'], ['frost_fang', 'Colmillo de Escarcha', 'Escarcha · Fractura', '#58dcff'], ['night_verdict', 'Veredicto Nocturno', 'Marcado · Veredicto', '#a24dff'], ['quartz_dagger', 'Daga de Cuarzo', ''], ['vado_blade', 'Hoja de Vado', ''], ['cracked_sword', 'Espada mellada', '']];
  const ROPA = [['worn_coat', 'Abrigo'], ['marked_rags', 'Harapos'], ['ash_vest', 'Chaleco'], ['sentinel_cuirass', 'Coraza'], ['frost_mantle', 'Manto'], ['eternal_regalia', 'Regalia']];
  const ATAQUES = [['weapon_slash', 'Tajo'], ['shards', 'Esquirlas'], ['giro', 'Giro'], ['salto', 'Salto'], ['nova', 'Nova'], ['verdugo', 'Verdugo'], ['furia', 'Furia de Maren']];
  const COMBOS = [['ddddd', 'Luna de Cuarzo'], ['ddddf', 'Juramento Cumplido'], ['dddff', 'Lluvia de Esquirlas'], ['ddfdf', 'Vendaval de Cuarzo'], ['ddff', 'Sentencia'], ['dfdf', 'Sepultura'], ['dff', 'Caída de Estrella'], ['fff', 'Martillo del Juramento'], ['fddf', 'Torbellino'], ['fdff', 'Cometa'], ['ffdf', 'Quebranto']];
  const E = { jefe: 0, arma: 0, ropa: 0, exhibe: false, inmortal: true, turno: 0 }, abajo = new Set();
  const tecla = (code, baja) => { if (baja === abajo.has(code)) return; baja ? abajo.add(code) : abajo.delete(code); dispatchEvent(new KeyboardEvent(baja ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
  const toca = async (code, s = 0.04) => { tecla(code, true); await w(s); tecla(code, false); };
  const suelta = () => [...abajo].forEach((c) => tecla(c, false)), b = () => game.debugBoss(0);
  const lema = $('<div id="pb-lema" aria-live="polite"></div>'); let lt; const di = (s, t = 2.6) => { lema.textContent = s; lema.classList.add('ver'); clearTimeout(lt); lt = setTimeout(() => lema.classList.remove('ver'), t * 1000); };

  const panel = $(`<aside id="pb" aria-label="Panel de la prueba"><button class="asa" data-a="cerrar" aria-label="Plegar panel">Panel</button>
    <h3>Custodio</h3><div class="fila jefes">${JEFES.map((j, i) => `<button data-jefe="${i}">${j[1]}</button>`).join('')}</div>
    <h3>Fase</h3><div class="fila fases"><button data-fase="1">I</button><button data-fase="2">II</button><button data-fase="3">III</button><button data-a="rodillas">De rodillas</button><button data-a="derrota">Derrota</button></div>
    <h3>Que ataque con</h3><div class="fila">${ATAQUES.map((a) => `<button data-ataque="${a[0]}">${a[1]}</button>`).join('')}</div>
    <h3>Arma de Sela</h3><div class="fila armas">${ARMAS.map((a, i) => `<button data-arma="${i}" title="${a[1]}${a[2] ? ' · ' + a[2] : ''}" aria-label="${a[1]}" ${a[3] ? `class="leg" style="--c:${a[3]}"` : ''}><img src="assets/icons/weapon_${a[0]}.png" alt=""></button>`).join('')}</div><p class="arma-t"></p>
    <h3>Armadura</h3><div class="fila">${ROPA.map((a, i) => `<button data-ropa="${i}">${a[1]}</button>`).join('')}</div>
    <h3>Mazmorras</h3><div class="fila"><button data-maz="cripta_ceniza:16.5:0">Cripta</button><button data-maz="capilla_escarcha:0:-16.2">Capilla</button><button data-maz="claustro_juicio:-16.5:0">Claustro</button></div>
    <h3>Mundo</h3><div class="fila"><button data-mundo="hoy">Pintado</button><button data-mundo="a">Píxel fino</button><button data-mundo="b">16 bits</button><button data-mundo="c">Retro</button></div>
    <h3>Ver en acción</h3><div class="fila"><button data-a="exhibe">Exhibición</button><button data-a="arte">Arte del arma</button><button data-a="inmortal">Sela invencible</button></div>
    <h3>Remates</h3><p>Rombo hueco <kbd>J</kbd> débil, macizo <kbd>K</kbd> fuerte. Pulsa uno para verlo.</p><div class="combos">${COMBOS.map((c) => `<button data-combo="${c[0]}"><span class="p">${[...c[0]].map((x) => `<i class="${x}"></i>`).join('')}</span><span class="r">${c[1]}</span></button>`).join('')}</div>
    <h3>Controles</h3><p><kbd>WASD</kbd> mover <kbd>J</kbd> débil <kbd>K</kbd> fuerte <kbd>L</kbd> arte del arma <kbd>Espacio</kbd> esquivar <kbd>F</kbd> escudo y parry. Ataca en plena esquiva o justo tras un parry para sus golpes especiales.</p></aside>`);
  const marca = () => { const q = (s, i) => panel.querySelectorAll(`[data-${s}]`).forEach((e) => e.classList.toggle('on', +e.dataset[s] === i)); q('jefe', E.jefe); q('arma', E.arma); q('ropa', E.ropa); q('fase', b()?.fase ?? 0); panel.querySelector('[data-a=exhibe]').classList.toggle('on', E.exhibe); panel.querySelectorAll('[data-mundo]').forEach((e) => e.classList.toggle('on', e.dataset.mundo === game.estiloMundo())); panel.querySelector('[data-a=inmortal]').classList.toggle('on', E.inmortal); const a = ARMAS[E.arma]; panel.querySelector('.arma-t').textContent = a[1] + (a[2] ? ': ' + a[2] : ''); };
  const equipa = () => { game.equipa('weapon.' + ARMAS[E.arma][0], 'armor.' + ROPA[E.ropa][0]); marca(); };
  const entra = (i) => { E.jefe = i; E.turno++; suelta(); const [z, , x, zz] = JEFES[i]; game.combate(z, x, zz); equipa(); };
  // un combo entero: pulsa cada golpe en cuanto el anterior lo deja; el juego guarda la pulsacion
  const combo = async (s, vivo = () => true) => { for (const c of s) { if (!vivo()) return; await toca(c === 'd' ? 'KeyJ' : 'KeyK', 0.03); let n = 0; const antes = document.querySelectorAll('#cadena i').length; do await w(0.045); while (vivo() && ++n < 24 && !(await listo(antes, s))); } };
  const listo = async () => game.state.attackReady;
  const acerca = async (d, vivo) => { for (let n = 0; n < 90 && vivo(); n++) { const q = b(); if (!q) break; const dx = q.x - game.state.player.x, dz = q.z - game.state.player.z, l = Math.hypot(dx, dz); if (l < d + q.talla * 0.3) break; tecla('KeyD', dx > 0.35); tecla('KeyA', dx < -0.35); tecla('KeyS', dz > 0.35); tecla('KeyW', dz < -0.35); await w(0.05); } suelta(); };

  async function exhibicion() {
    const t = ++E.turno; E.exhibe = true; panel.classList.add('cerrado'); const vivo = () => E.exhibe && E.turno === t; let k = 0; marca();
    for (let j = E.jefe; vivo(); j = (j + 1) % 3) {
      E.jefe = j; E.arma = j; suelta(); const [z, n, x, zz] = JEFES[j]; game.combate(z, x, zz); equipa(); di(`${n} · Fase I · ${ARMAS[j][1]}`); await w(1.2);
      let fase = 1, t0 = performance.now(), def = 0;
      // solo en la exhibicion: cada fase aguanta lo bastante para lucir sus ataques
      const aguanta = setInterval(() => { if (!vivo()) return clearInterval(aguanta); const e = game.interno.enemies.find((x) => x.rig && !x.dead); if (!e || e.invulnerable) return; const s = (performance.now() - t0) / 1000, f = e.furia ? 4 : e.phase; if (f === fase && s < [0, 12, 14, 12, 10][f]) e.hp = Math.max(e.hp, e.maxHp * [0, 0.2, 0.4, 0.25, 0.1][f]); }, 30);
      while (vivo()) {
        const q = b(); if (!q) break;
        if (q.furia) q.fase = 4; if (q.fase !== fase) { fase = q.fase; t0 = performance.now(); marca(); di(fase === 4 ? `${n} · Furia Abisal` : `${n} · Fase ${'I'.repeat(fase)}`); await w(1); continue; }
        if (q.transicion !== 'none') { di(`${n} cae de rodillas`, 0.8); suelta(); const dx = game.state.player.x - q.x; if (Math.hypot(dx, game.state.player.z - q.z) < 5) { tecla(dx >= 0 ? 'KeyD' : 'KeyA', true); await w(0.3); suelta(); } await w(0.4); continue; }
        const s = (performance.now() - t0) / 1000; if (s > [0, 15, 17, 14, 11][fase]) game.danoJefe(fase === 2 ? 0.29 : fase === 3 && j === 1 ? 0.149 : 0.04); if (s < 3 && s > 0.5 && def === 0) game.debugBoss(Math.min(3, fase), fase === 1 ? 'weapon_slash' : fase === 2 ? (j === 2 ? 'verdugo' : 'giro') : fase === 4 ? 'nova' : 'salto');
        if (q.aviso > 0) { // deja ver la anticipacion y responde: parry, esquiva con estocada o esquiva
          for (let i = 0; i < 40 && vivo(); i++) { const a = b(); if (!a || a.aviso <= 0 || a.aviso < 0.2) break; await w(0.03); }
          if (def++ % 3 === 0 && !/salto|verdugo/.test(q.tipo)) { await toca('KeyF'); await w(0.35); if (vivo()) await toca('KeyJ', 0.03); await w(0.9); } else { const a = b(); if (a) tecla(a.x > game.state.player.x ? 'KeyA' : 'KeyD', true); await toca('Space'); suelta(); await w(0.45); }
          continue;
        }
        await acerca(1.5, vivo); if (!vivo()) break;
        if (game.state.atb >= 2.6 && k % 3 === 2) { await toca('KeyL'); di(['Amanecer', 'Invierno de la Sima', 'Juicio Nocturno'][j], 1.6); k++; await w(1.5); continue; }
        await combo(COMBOS[k++ % COMBOS.length][0], () => vivo() && (b()?.transicion ?? 'x') === 'none'); await w(0.35);
      }
      clearInterval(aguanta);
      if (vivo()) { suelta(); di(`${n} derrotado`, 4); await w(6); }
    }
    suelta();
  }
  const para = () => { if (!E.exhibe) return; E.exhibe = false; E.turno++; suelta(); marca(); di('Tienes el control'); };
  const fase = (f) => { if (!b()) entra(E.jefe); if (f < (b()?.fase ?? 1)) entra(E.jefe); game.debugBoss(f); marca(); };

  panel.addEventListener('click', async (e) => {
    const x = e.target.closest('button'); if (!x) return; const d = x.dataset; x.blur();
    if (d.a === 'cerrar') return void panel.classList.toggle('cerrado');
    if (d.a === 'inmortal') { E.inmortal = !E.inmortal; return marca(); }
    if (d.a === 'exhibe') return E.exhibe ? para() : void exhibicion();
    if (d.arma) { E.arma = +d.arma; return equipa(); } if (d.ropa) { E.ropa = +d.ropa; return equipa(); }
    if (E.exhibe) para(); const t = ++E.turno, vivo = () => E.turno === t;
    if (d.maz) { const [z, x, zz] = d.maz.split(':'); suelta(); E.exhibe = false; E.turno++; game.interno.progress.mazmorras = []; game.teleport(z, +x, +zz); di({ cripta_ceniza: 'Rompe los muros agrietados: la llave está al norte', capilla_escarcha: 'Enciende un cristal en cada ala para abrir la reja del sur', claustro_juicio: 'El cristal del pasillo cambia qué barreras están alzadas' }[z], 6); return marca(); }
    if (d.mundo) { await game.estiloMundo(d.mundo); return marca(); }
    if (d.jefe) return entra(+d.jefe); if (d.fase) return fase(+d.fase);
    if (!b()) entra(E.jefe);
    if (d.a === 'rodillas') { if (b().fase > 1) entra(E.jefe); game.debugBoss(1, 'arrodillado'); } else if (d.a === 'derrota') { if (b().fase < 2) fase(2); await w(0.7); game.debugBoss(b().fase, 'muerte'); }
    else if (d.ataque) { const f = b().fase; if (d.ataque === 'furia') { if (E.jefe !== 1) entra(1); fase(3); return void game.debugBoss(3, 'furia'); } if (f === 1 && /giro|salto|nova|verdugo/.test(d.ataque)) fase(2); game.debugBoss(b().fase, d.ataque); }
    else if (d.a === 'arte') { game.cargaAtb(); await toca('KeyL'); } else if (d.combo) { const t2 = E.turno; await acerca(1.4, vivo); if (E.turno === t2) await combo(d.combo, vivo); }
  });
  addEventListener('keydown', (e) => { if (e.isTrusted && /^(Key[WASDJKLF]|Space|Arrow)/.test(e.code)) para(); }, true);

  async function arranca(exh) {
    ini.remove(); [...document.querySelectorAll('button')].filter((x) => x.offsetParent && !panel.contains(x)).find((x) => /nuev|comenz|empez|inici|jugar/i.test(x.innerText))?.click();
    for (let i = 0; i < 60 && game.state.screen !== 'playing'; i++) { await w(0.1); dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter' })); }
    document.body.append(panel, lema); entra(0); setInterval(() => { if (E.inmortal) game.restoreHealth(); marca(); }, 400); if (exh) exhibicion();
  }
  const ini = $(`<div id="pb-ini"><h1>Prueba de batalla</h1><p>Tres custodios que crecen fase a fase, once remates y las tres armas legendarias. Es el combate del juego, abierto desde un archivo.</p><div><button id="pb-exh" disabled>Ver la exhibición</button><button id="pb-jug" disabled>Jugar</button></div><p id="pb-car">Cargando…</p></div>`);
  document.body.append(ini); ini.querySelector('#pb-exh').onclick = () => arranca(true); ini.querySelector('#pb-jug').onclick = () => arranca(false);
  const esp = setInterval(() => { if (!window.game || ![...document.querySelectorAll('button')].some((x) => x.offsetParent && !ini.contains(x) && /nuev|comenz|empez|inici|jugar/i.test(x.innerText))) return; clearInterval(esp); ini.querySelectorAll('button').forEach((x) => (x.disabled = false)); ini.querySelector('#pb-car').textContent = 'En cualquier momento, pulsa una tecla de juego para tomar el control.'; ini.querySelector('#pb-exh').focus(); }, 200);
  window.PRUEBA = { E, arranca, entra, combo, fase, equipa, para };
})();
