// Escribe contenido/VOCABULARIO.md: todo lo que se puede nombrar en una historia. Se rehace solo con npm run contenido.
const RUMBO = (x, z) => (Math.hypot(x, z) < 5 ? 'centro' : [z < -5 ? 'norte' : z > 5 ? 'sur' : '', x < -5 ? 'oeste' : x > 5 ? 'este' : ''].filter(Boolean).join(' ') || 'centro');
export function vocabulario(m, mundo, T, estorbos, hay) {
  const f = (k, v) => `- \`${k}\` ${v}`, L = [];
  L.push('# Vocabulario', '', 'Lista generada por `npm run contenido`. No se edita. Usa los nombres exactamente como aparecen aqui.', '');
  L.push('## Condiciones', '', 'Con `no ` delante se niegan. Con ` o ` en medio basta una. En una lista tienen que cumplirse todas.', '', ...Object.values(m.CONDICIONES).map((c) => f(c.ejemplo, c.ayuda)), '');
  L.push('## Efectos', '', ...Object.values(m.EFECTOS).map((c) => f(c.ejemplo, c.ayuda)), '');
  L.push('## Marcas del propio juego', '', m.MARCAS_DE_LA_CASA.map((x) => `\`${x}\``).join(', '), '', '## Jefes para `vencido`', '', m.VENCIBLES.map((x) => `\`${x}\``).join(', '), '');
  L.push('## Voces (`quien`)', '', ...Object.entries(T.voces).map(([k, v]) => f(k, v.nombre + (v.retrato ? '' : ' (sin retrato)'))), '', 'Gestos: solemne, serio, cauteloso, inquieto, severo, reverente.', '');
  L.push('## Imagenes de personaje', '', ...[...new Set(Object.values(T.personajes).map((p) => p.imagen).filter(Boolean))].map((x) => `- \`${x}\``), '');
  L.push('## Objetos', '', ...Object.values(m.ITEMS).map((i) => f(i.id, `${i.name} (${{ consumable: 'consumible', material: 'material', key: 'clave' }[i.category]}, ${i.price ?? 0} monedas)`)), '');
  L.push('## Armas y equipo', '', ...[...Object.values(m.WEAPONS), ...Object.values(m.EQUIPMENT)].map((i) => f(i.id, i.name)), '');
  L.push('## Rivales que se pueden colocar', '', ...Object.values(m.ENEMY_ARCHETYPES).filter((e) => !e.isBoss && !/_(blanca|brasas|pendulo)$/.test(e.kind)).map((e) => f(e.kind, `${e.name} (vive en ${Object.keys(hay).filter((z) => hay[z][e.kind]).join(', ') || 'ninguna zona'})`)), '');
  L.push('## Misiones que ya existen', '', ...Object.entries(T.misiones).map(([k, x]) => f(k, `${x.titulo} (${x.tipo})`)), '');
  L.push('## Zonas', '', 'x crece hacia el este y z hacia el sur. Para poner a alguien, copia uno de los sitios libres.', '');
  for (const z in m.ZONAS_DATOS) {
    const M = mundo[z], aqui = Object.entries(T.personajes).filter(([, p]) => p.zona === z), E = [...estorbos(z), ...aqui.map(([k, p]) => [k, p.x, p.z, 3.2])], sitios = [];
    const cand = M.libres.filter(([x, y]) => E.every(([, a, b, r]) => Math.hypot(a - x, b - y) >= r + 0.6) && Math.hypot(x - M.entra[0], y - M.entra[1]) >= 2.5).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    for (const c of cand) if (sitios.length < 8 && sitios.every((s) => Math.hypot(s[0] - c[0], s[1] - c[1]) >= 6)) sitios.push(c);
    const cerca = ([x, y]) => { const n = [...M.puertas.map((p) => ['salida a ' + p[0], p[1], p[2]]), ...aqui.map(([k, p]) => [k, p.x, p.z])].sort((a, b) => Math.hypot(a[1] - x, a[2] - y) - Math.hypot(b[1] - x, b[2] - y))[0]; return n && Math.hypot(n[1] - x, n[2] - y) < 8 ? ', cerca de ' + n[0] : ''; };
    L.push(`### \`${z}\` ${m.ZONAS_DATOS[z].nombre}`, '', `- Rivales: ${Object.keys(hay[z]).map((k) => `\`${k}\` ${m.ENEMY_ARCHETYPES[k]?.name}`).join(', ') || 'ninguno'}`, `- Salidas: ${M.puertas.map((p) => `\`${p[0]}\``).join(', ')}`);
    if (aqui.length) L.push(`- Personajes y letreros: ${aqui.map(([k]) => `\`${k}\``).join(', ')}`);
    L.push(`- Sitios libres: ${sitios.map((s) => `x ${s[0]}, z ${s[1]} (${RUMBO(...s)}${cerca(s)})`).join('; ')}`, '');
  }
  return L.join('\n');
}
