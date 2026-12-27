// JSON comodo de leer: lo que cabe en una linea va en una linea.
export function escribe(v, ancho = 150, s = '') {
  const plano = JSON.stringify(v), uno = plano === undefined ? 'null' : typeof v === 'object' && v ? (Array.isArray(v) ? '[' + v.map((x) => escribe(x, 1e9)).join(', ') + ']' : '{ ' + Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => JSON.stringify(k) + ': ' + escribe(x, 1e9)).join(', ') + ' }') : plano;
  if (typeof v !== 'object' || !v || s.length + uno.length <= ancho) return uno.replace(/^\{ {2}\}$/, '{}');
  const t = s + '  ', H = Array.isArray(v) ? v.map((x) => t + escribe(x, ancho, t)) : Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => t + JSON.stringify(k) + ': ' + escribe(x, ancho, t));
  return (Array.isArray(v) ? '[' : '{') + '\n' + H.join(',\n') + '\n' + s + (Array.isArray(v) ? ']' : '}');
}
