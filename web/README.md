# Web pública de Stage Pilot (stagepilot.es)

Página de presentación, en la misma línea que la app. Se publica en **https://stagepilot.es** desde el
repositorio `stagepilot-web`: su GitHub Action copia esta carpeta y la sube a GitHub Pages.

- La página principal no lleva JavaScript, cookies ni nada externo (CSP `default-src 'self'`).
- Las capturas son de la demo, con datos de ejemplo.
- Para cambiarla: edita aquí, sube a `main` y lanza «Publicar web» en `stagepilot-web` (o espera, se publica sola cada 6 horas).

## Acceso de prueba para invitados (`prueba/`)
Es la demo de la app (datos de ejemplo, sin Firebase): todo lo que hagan se guarda solo en su dispositivo.
Se entra con un enlace personal `https://stagepilot.es/prueba/#i=CÓDIGO`, como editor de oficina, hasta la fecha
de caducidad; después se borra lo guardado y ya no se puede volver a entrar. Se genera con
`scripts/build-prueba.sh FECHA huella1 huella2…` (huella = SHA-256 del código; los códigos no se guardan aquí).

- `invitado/`: modo invitado (lo genera `scripts/build-invitado.sh`; no editar a mano).
