import * as THREE from 'three';

/**
 * Presupuesto global compartido de particulas y efectos de impacto.
 * - Con 1 a 3 enemigos no recorta nada: el juego se ve igual que siempre.
 * - Al subir el numero de enemigos o saturarse la pantalla, cada golpe nuevo
 *   escala suavemente hacia abajo y los lejanos o fuera de camara ceden primero.
 * - Los golpes simultaneos de un mismo ataque en area y las muertes simultaneas
 *   comparten un unico cupo.
 * - Nunca toca avisos de ataque, zonas de peligro, parada ni numeros de dano.
 */

const _frustum = new THREE.Frustum();
const _projMat = new THREE.Matrix4();
const _tmpPt = new THREE.Vector3();

let refCamera: THREE.Camera | null = null;
let refPlayer: THREE.Vector3 | null = null;
let frustumValido = false;

/** Factor de calidad automatica (1.0 normal, baja cuando los FPS caen con muchas particulas) */
let calidadVfx = 1.0;

// Recuentos vivos reportados por cada sistema (cero recorridos extra)
let vivasVfx = 0;
let vivasBlood = 0;
let vivasMagia = 0;
let vivasStatusEnemigos = 0;

// Rigs de estado enemigos emitiendo ahora mismo
const rigsEnemigosActivos = new Set<object>();

// Ventana de impactos simultaneos (golpe en area) y muertes simultaneas
let frameImpactos = 0;
let golpesEnVentana = 0;
let tiempoMuerte = 0;
let muertesEnVentana = 0;

/** Llamar una vez por cuadro desde la simulacion para cachear camara y frustum */
export function actualizaPresupuestoVfx(camera: THREE.Camera | null, playerPos: THREE.Vector3 | null): void {
  refCamera = camera;
  refPlayer = playerPos;
  frustumValido = false;
  if (camera) {
    _projMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projMat);
    frustumValido = true;
  }
  frameImpactos++;
  golpesEnVentana = 0;
}

export function setCalidadVfx(q: number): void {
  calidadVfx = Math.max(0.45, Math.min(1.0, q));
}

export function getCalidadVfx(): number {
  return calidadVfx;
}

export function reportaVivasVfx(vfx: number, blood: number): void {
  vivasVfx = vfx;
  vivasBlood = blood;
}

export function reportaVivasMagia(n: number): void {
  vivasMagia = n;
}

export function reportaVivasStatusDelta(delta: number): void {
  vivasStatusEnemigos = Math.max(0, vivasStatusEnemigos + delta);
}

export function totalVivasVfx(): number {
  return vivasVfx + vivasBlood + vivasMagia + vivasStatusEnemigos;
}

export function registraRigEstadoEnemigo(rig: object, activo: boolean): void {
  if (activo) rigsEnemigosActivos.add(rig);
  else rigsEnemigosActivos.delete(rig);
}

export function cantidadRigsEstadoEnemigos(): number {
  return rigsEnemigosActivos.size;
}

/** Rampa suave de 1.0 (<= inicio) hasta piso (>= tope) */
function rampaSuave(valor: number, inicio: number, tope: number, piso: number): number {
  if (valor <= inicio) return 1.0;
  if (valor >= tope) return piso;
  const t = (valor - inicio) / (tope - inicio);
  return 1.0 - (1.0 - piso) * (t * (2.0 - t));
}

/** Factor suave propio de un sub-sistema (vfx, sangre, magia) */
export function factorSistema(vivas: number, inicio: number, tope: number, piso = 0.08): number {
  return rampaSuave(vivas, inicio, tope, piso);
}

/** Factor de prioridad por distancia y visibilidad en camara (0..1) */
function factorPosicion(x?: number, y?: number, z?: number, presion = 0): number {
  if (x === undefined || z === undefined || presion <= 0.02) return 1.0;
  let f = 1.0;
  if (frustumValido && refCamera) {
    _tmpPt.set(x, y ?? 1.0, z);
    if (!_frustum.containsPoint(_tmpPt)) {
      // Fuera de camara cede primero
      f = Math.max(0, 1.0 - presion * 1.35);
    }
  }
  if (refPlayer && f > 0) {
    const d = Math.hypot(x - refPlayer.x, z - refPlayer.z);
    if (d > 6.5) {
      const lejano = rampaSuave(d, 6.5, 16.0, 0.25);
      f *= 1.0 - presion * (1.0 - lejano);
    }
  }
  return Math.max(0, f);
}

/**
 * Factor global suave (0..1) para emitir particulas nuevas.
 * Hasta 420 particulas vivas totales (tipico de 1-3 enemigos) devuelve 1.0.
 */
export function factorGlobalVfx(x?: number, y?: number, z?: number): number {
  const total = totalVivasVfx();
  const base = rampaSuave(total, 420, 820, 0.16);
  const presion = Math.max(0, Math.min(1, (1.0 - base) / 0.84 + (1.0 - calidadVfx)));
  const pos = factorPosicion(x, y, z, presion);
  return Math.max(0, Math.min(1.0, base * calidadVfx * pos));
}

/**
 * Cupo compartido para impactos simultaneos en el mismo cuadro (ej. un golpe en area
 * que alcanza a 12 enemigos a la vez). Los 3 primeros mantienen intensidad completa (1.0).
 */
export function consumeCupoImpacto(x?: number, z?: number): number {
  golpesEnVentana++;
  const n = golpesEnVentana;
  const fLote = n <= 3 ? 1.0 : Math.max(0.16, 1.0 / (1.0 + (n - 3) * 0.55));
  const fGlob = factorGlobalVfx(x, 1.0, z);
  return fLote * fGlob;
}

/**
 * Cupo compartido para muertes simultaneas en ventana de 180 ms.
 * Las 2 primeras mantienen su estallido completo (1.0).
 */
export function consumeCupoMuerte(x?: number, z?: number): number {
  const now = performance.now();
  if (now - tiempoMuerte > 180) {
    tiempoMuerte = now;
    muertesEnVentana = 0;
  }
  muertesEnVentana++;
  const n = muertesEnVentana;
  const fLote = n <= 2 ? 1.0 : Math.max(0.22, 1.0 / (1.0 + (n - 2) * 0.75));
  return fLote * factorGlobalVfx(x, 1.0, z);
}

/**
 * Escala para particulas de estado alterados por enemigo.
 * Con 1 a 3 enemigos afectados devuelve 1.0 (igual que siempre).
 * Con muchos afectados reparte el cupo global dejando siempre particulas visibles.
 */
export function escalaEstadoEnemigo(esJefe = false): number {
  const n = rigsEnemigosActivos.size;
  if (esJefe) return Math.max(0.45, calidadVfx);
  if (n <= 3) return Math.max(0.55, calidadVfx);
  const f = Math.min(1.0, 3.2 / n);
  return Math.max(0.12, f * calidadVfx);
}

/**
 * Redondea la cantidad de particulas aplicando el factor, respetando el minimo
 * cuando la cantidad pedida es positiva y el factor no es cero.
 */
export function escalaCantidad(base: number, factor: number, minimo = 0): number {
  if (base <= 0 || factor <= 0.001) return 0;
  const n = Math.round(base * factor);
  return Math.max(minimo, n);
}

/** Para diagnostico en pruebas */
export function resumenPresupuestoVfx(): {
  vivasVfx: number;
  vivasBlood: number;
  vivasMagia: number;
  vivasStatusEnemigos: number;
  rigsActivos: number;
  calidadVfx: number;
} {
  return {
    vivasVfx,
    vivasBlood,
    vivasMagia,
    vivasStatusEnemigos,
    rigsActivos: rigsEnemigosActivos.size,
    calidadVfx,
  };
}
