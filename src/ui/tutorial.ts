import { inputProfile } from '../systems/inputProfile';
import { psGlyph } from './glyphs';

/** Ventana del tutorial de armas: video en bucle arriba y los tres pasos abajo, que se iluminan a la vez que ocurren en el video. */
const VIDEO = 'assets/video/tutorial_armas.mp4';
/** Segundos del video en que empieza cada paso: [inicio, paso] */
const GUION: Array<[number, number]> = [[0, 1], [3.0, 0], [3.9, 1], [6.0, 2]];
/** Los botones que se venian pulsando en la pelea no cierran la ventana */
const GRACIA_MS = 900;

let abierto = false;
export const tutorialAbierto = (): boolean => abierto;

type Aparato = 'mando' | 'teclado';
let aparato: Aparato | null = null;
const mandos = (): Gamepad[] => [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => Boolean(p?.connected));
/** Lo ultimo que se ha tocado; si no se sabe, el mando si hay uno enchufado */
export const aparatoActual = (): Aparato => aparato ?? (mandos().length ? 'mando' : 'teclado');
export function anotaAparato(a: Aparato): void { aparato = a; }

export function botonesArma(): string {
  return aparatoActual() === 'mando' ? psGlyph('dpad') : '<kbd>Q</kbd>';
}
export function botonesHabilidad(solo = false): string {
  if (aparatoActual() === 'teclado') return solo ? '<kbd>1</kbd>' : '<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd>';
  const mod = inputProfile.get_glyph_for_action('skills_modifier');
  return solo ? `${mod}${psGlyph('circle')}` : `${mod}<span class="mas">+</span>${psGlyph('circle')}${psGlyph('triangle')}${psGlyph('square')}${psGlyph('cross')}`;
}

/** Se resuelve cuando el jugador pulsa «Practicar» */
export function abreTutorial(): Promise<void> {
  if (abierto) return Promise.resolve();
  abierto = true;
  return new Promise((listo) => {
    const capa = document.createElement('div'), nacio = performance.now();
    capa.id = 'tutorial';
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-label', 'Tutorial de armas');
    let visto: Aparato | null = null, on = -1, cuadro = 0, antes = true, fin = false;
    const video = document.createElement('video');
    video.src = VIDEO; video.muted = video.loop = video.playsInline = true;
    const pinta = (): void => {
      visto = aparatoActual(); on = -1;
      const pad = visto === 'mando';
      const pasos = [
        [botonesArma(), 'Cambia de arma', 'Cada arma trae sus propias habilidades.'],
        [botonesHabilidad(), 'Lanza una habilidad', `${pad ? 'Mantén el gatillo y pulsa un botón.' : 'Un número por habilidad.'} Gasta la carga del aro.`],
        [`${botonesArma()}<span class="mas">→</span>${botonesHabilidad(true)}`, 'Encadena las dos', 'El arma guardada se recarga más deprisa.'],
      ];
      capa.innerHTML = `<div class="marco"><h2>Dos armas, dos juegos de habilidades</h2><div class="hueco"></div><div class="pasos">${pasos.map((p) => `<div class="paso"><div class="bot">${p[0]}</div><b>${p[1]}</b><small>${p[2]}</small></div>`).join('')}</div><div class="pie"><span>Podrás volver a verlo en Sistema</span><button type="button">${pad ? inputProfile.get_glyph_for_action('menu_confirm') : '<kbd>Intro</kbd>'} Practicar</button></div></div>`;
      capa.querySelector('.hueco')!.replaceWith(video);
      capa.querySelector('button')!.addEventListener('click', acaba);
      void video.play().catch(() => undefined);
    };
    const acaba = (): void => {
      if (fin || performance.now() - nacio < GRACIA_MS) return;
      fin = true;
      cancelAnimationFrame(cuadro);
      window.removeEventListener('keydown', tecla, true);
      video.pause(); video.removeAttribute('src'); video.load(); capa.remove();
      setTimeout(() => { abierto = false; listo(); }, 120); // que el boton de aceptar no de ademas un espadazo
    };
    const tecla = (e: KeyboardEvent): void => {
      e.preventDefault(); e.stopImmediatePropagation(); anotaAparato('teclado');
      if (!e.repeat && /^(Enter|NumpadEnter|Space|KeyE|Escape)$/.test(e.code)) acaba();
    };
    const vuelta = (): void => {
      if (fin) return;
      const ps = mandos();
      if (ps.some((p) => p.buttons.some((b) => b.pressed))) anotaAparato('mando');
      const ahora = ps.some((p) => p.buttons[0]?.pressed);
      if (ahora && !antes) acaba();
      antes = ahora;
      if (fin) return;
      if (aparatoActual() !== visto) pinta();
      const paso = [...GUION].reverse().find(([t]) => video.currentTime >= t)?.[1] ?? 0;
      if (paso !== on) { on = paso; capa.querySelectorAll('.paso').forEach((p, i) => p.classList.toggle('on', i === paso)); }
      cuadro = requestAnimationFrame(vuelta);
    };
    pinta();
    (document.querySelector('#ui-root') ?? document.body).append(capa);
    window.addEventListener('keydown', tecla, true);
    cuadro = requestAnimationFrame(vuelta);
  });
}
