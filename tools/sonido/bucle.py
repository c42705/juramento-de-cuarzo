# Hace que una musica se repita sin corte: funde su final con su principio y el archivo arranca tras el fundido
#   python3 tools/sonido/bucle.py entrada.mp3 salida.mp3 <segundo final> [fundido=1.5] [LUFS a sumar=0]
import subprocess, sys
import numpy as np
ent, sal, fin = sys.argv[1], sys.argv[2], float(sys.argv[3]); d = float(sys.argv[4]) if len(sys.argv) > 4 else 1.5; g = float(sys.argv[5]) if len(sys.argv) > 5 else 0
R = 44100
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', ent, '-f', 'f32le', '-ac', '2', '-ar', str(R), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
n, f = int(d * R), int(fin * R); t = np.linspace(0, np.pi / 2, n)[:, None]
y = x[n:f].copy(); y[-n:] = x[f - n:f] * np.cos(t) + x[:n] * np.sin(t); y *= 10 ** (g / 20)
print('segundos', round(len(y) / R, 2), 'pico', round(float(abs(y).max()), 3), 'salto en la union', round(float(abs(y[-1] - y[0]).max()), 4))
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(R), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', sal], input=np.clip(y, -1, 1).tobytes(), check=True)
