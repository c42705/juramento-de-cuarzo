// Perfil temporal compartido por las pruebas: lo crea, borra huerfanos al empezar
// y al salir (exit, SIGINT, SIGTERM, excepcion) cierra solo su navegador y borra el perfil.
import fs from 'node:fs';
import path from 'node:path';

const BASE = path.resolve(import.meta.dirname, '../..', '.pruebas');
const perfiles = new Set();
const navegadores = new Set();
let instalado = false, limpiando = false;

const dormir = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch {} };
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

function borrar(dir) {
  for (let i = 0; i < 15; i++) {
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch {}
    if (!fs.existsSync(dir)) return;
    dormir(200);
  }
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
}

export function limpiarHuerfanos(base = BASE) {
  let entradas;
  try { entradas = fs.readdirSync(base, { withFileTypes: true }); } catch { return; }
  for (const e of entradas) {
    if (!e.isDirectory()) continue;
    const m = /^perfil(\d+)$/.exec(e.name);
    if (!m) continue;
    const pid = Number(m[1]);
    if (pid === process.pid || vivo(pid)) continue;
    borrar(path.join(base, e.name));
  }
}

function cerrarNavegadores() {
  for (const p of navegadores) {
    if (!p || p.exitCode !== null || p.signalCode !== null) continue;
    try { p.kill('SIGTERM'); } catch {}
  }
  if (navegadores.size) {
    dormir(150);
    for (const p of navegadores) {
      if (!p || p.exitCode !== null || p.signalCode !== null) continue;
      try { p.kill('SIGKILL'); } catch {}
    }
    dormir(50);
  }
  navegadores.clear();
}

export function limpiarPerfil() {
  if (limpiando) return;
  limpiando = true;
  try {
    cerrarNavegadores();
    for (const dir of [...perfiles]) {
      perfiles.delete(dir);
      borrar(dir);
    }
  } finally { limpiando = false; }
}

function instalar() {
  if (instalado) return;
  instalado = true;
  process.once('exit', () => limpiarPerfil());
  const senal = (codigo) => { limpiarPerfil(); process.exit(codigo); };
  process.once('SIGINT', () => senal(130));
  process.once('SIGTERM', () => senal(143));
  process.once('uncaughtException', (err) => { limpiarPerfil(); console.error(err?.stack || err); process.exit(1); });
  process.once('unhandledRejection', (err) => { limpiarPerfil(); console.error(err?.stack || err); process.exit(1); });
}

export function registrarNavegador(proc) {
  if (proc) navegadores.add(proc);
  return proc;
}

export function crearPerfil(base = BASE, nombre = `perfil${process.pid}`) {
  instalar();
  limpiarHuerfanos();
  const dir = path.join(base, nombre);
  fs.mkdirSync(dir, { recursive: true });
  perfiles.add(dir);
  return dir;
}

limpiarHuerfanos();
