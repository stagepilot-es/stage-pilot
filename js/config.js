// =====================================================================
//  Stage Pilot — CONFIGURACIÓN
//  1) Pega aquí la configuración web de tu proyecto Firebase
//     (Consola Firebase → Configuración del proyecto → Tus apps → Web).
//  2) Pon tu correo de Google como administrador (en minúsculas).
//     El MISMO correo debe ir también en firestore.rules.
// =====================================================================

export const firebaseConfig = {
  apiKey: "AIzaSyCe7A9di1yU3Pzti7oQAMHsaJ3n_B9QzJc",
  authDomain: "stage-pilot-91387.firebaseapp.com",
  projectId: "stage-pilot-91387",
  storageBucket: "stage-pilot-91387.firebasestorage.app",
  messagingSenderId: "654875368792",
  appId: "1:654875368792:web:9c2eed7023f718d379d92d"
};

// Administradores (control total). Correos en minúsculas.
export const ADMIN_EMAILS = [
  "stagepilot.produccion@gmail.com"
];

// Clave pública de notificaciones push (Firebase → Configuración del proyecto → Cloud Messaging →
// Certificados push web). Es pública: puede ir aquí. Vacía = solo avisos con la app abierta.
export const VAPID_KEY = "BJf9ju06AmUzaa7kjdnXvKuEUpSTOR3oM6PFeooYiRvQ_B2YTkp2ou6HPP3fFsLaqoH49wBfymr4fFZwITb2G0E";

// App Check (reCAPTCHA de Google Cloud): clave PÚBLICA del sitio. Bloquea a programas que intenten usar la base
// de datos sin pasar por la app. Es pública por diseño (va en la web); no hay ningún secreto aquí.
export const APPCHECK_KEY = "6LctXD0uAAAAALGdxHfqHY8duHBjwBgof_xZIH0i";

export const APP_NAME = "Stage Pilot";
export const APP_VERSION = "3.57.0";

// Valores por defecto de la calculadora de viajes
export const DEFAULTS = {
  consumo: 9.5,        // l/100 km (furgoneta media)
  precioLitro: 1.55,   // €/l
  factorVehiculo: '1'  // '1' = coche (como Google Maps), 'v100' / 'v120' = furgoneta a 100 / 120 km/h, '1.25' = remolque, '1.35' = bus
};
