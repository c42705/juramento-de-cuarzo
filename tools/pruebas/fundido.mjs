// Ayudante común para esperar en tiempo real el fundido de cambio de zona (#fundido-zona)
// sin quitar ni apagar el fundido del juego.

/** Snippet inyectable en la página: expone window.__esperaFundido(zonaEsperada?, maxMs?). */
export const ESPERA_FUNDIDO_SRC = `(() => {
  if (window.__esperaFundido) return true;
  window.__esperaFundido = async (zonaEsperada = null, maxMs = 2500) => {
    const g = window.game?.interno;
    const t0 = performance.now();
    // Si la zona aún no cambió o hay un fundido en curso, esperar reloj real.
    while (performance.now() - t0 < maxMs) {
      const fase = document.getElementById('fundido-zona')?.dataset?.fase ?? 'reposo';
      const zona = g?.currentZone?.id;
      const listaZona = !zonaEsperada || zona === zonaEsperada;
      if (listaZona && fase !== 'salir' && fase !== 'carga') break;
      await new Promise((r) => setTimeout(r, 20));
    }
    // Si quedó en 'entrar', esperar a que termine el fundido de entrada (o breve margen).
    while (performance.now() - t0 < maxMs) {
      const fase = document.getElementById('fundido-zona')?.dataset?.fase ?? 'reposo';
      if (fase === 'reposo') break;
      await new Promise((r) => setTimeout(r, 20));
    }
    return {
      zona: g?.currentZone?.id ?? null,
      fase: document.getElementById('fundido-zona')?.dataset?.fase ?? 'reposo',
      ms: Math.round(performance.now() - t0),
    };
  };
  return true;
})()`;

/** Espera desde Node (vía ev de CDP) a que termine el fundido y, opcionalmente, a que currentZone.id === zona. */
export async function esperaFundido(ev, zona = null, maxMs = 2500) {
  await ev(ESPERA_FUNDIDO_SRC);
  return ev(`window.__esperaFundido(${JSON.stringify(zona)}, ${maxMs})`);
}

/**
 * Espera un cambio de zona provocado por una acción asíncrona de fundido:
 * primero deja al menos una breve ventana para que empiece 'salir' si no ha empezado,
 * y luego espera a que termine el fundido (y opcionalmente a llegar a `zona`).
 */
export async function esperaCambioZona(ev, zona, maxMs = 2500) {
  await ev(ESPERA_FUNDIDO_SRC);
  return ev(`(async () => {
    const t0 = performance.now();
    const g = window.game?.interno;
    while (performance.now() - t0 < 80) {
      const fase = document.getElementById('fundido-zona')?.dataset?.fase ?? 'reposo';
      if (fase !== 'reposo' || g?.currentZone?.id === ${JSON.stringify(zona)}) break;
      await new Promise((r) => setTimeout(r, 15));
    }
    return window.__esperaFundido(${JSON.stringify(zona)}, ${maxMs});
  })()`);
}
