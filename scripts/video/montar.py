# Monta el vídeo: fotogramas de rodar.py (con su hora) + música original de musica.py → web/video/stagepilot-v5.mp4 y poster.jpg
# Uso: SP_VIDEO=/carpeta python3 montar.py
import json, os, subprocess, sys
DIR = os.environ.get('SP_VIDEO', '/tmp/stagepilot-video')
AQUI = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(AQUI, '..', '..', 'web', 'video')
marcas = json.load(open(f'{DIR}/marcas.json'))
fin = marcas[-1] + 0.5
with open(f'{DIR}/lista.txt', 'w') as f:
    for i, t in enumerate(marcas):
        dur = (marcas[i + 1] if i + 1 < len(marcas) else fin) - t
        f.write(f"file 'fotogramas/{i:05d}.jpg'\nduration {max(dur, 0.001):.4f}\n")
    f.write(f"file 'fotogramas/{len(marcas) - 1:05d}.jpg'\n")
subprocess.run([sys.executable, os.path.join(AQUI, 'musica.py'), f'{fin:.2f}', f'{DIR}/musica.wav'], check=True)
salida = os.path.join(WEB, 'stagepilot-v5.mp4')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{DIR}/lista.txt', '-i', f'{DIR}/musica.wav',
                '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-tune', 'stillimage',
                '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', salida], check=True, cwd=DIR)
# Póster: la portada (a los 3 s)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '3', '-i', salida, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '4',
                os.path.join(WEB, 'poster.jpg')], check=True)
print('vídeo', round(fin, 1), 's →', os.path.relpath(salida), round(os.path.getsize(salida) / 1e6, 1), 'MB')
