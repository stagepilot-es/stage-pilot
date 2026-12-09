// Envío de notificaciones push de Stage Pilot (se ejecuta cada 15 minutos en GitHub Actions, gratis).
// Lee Firestore con una cuenta de servicio (secreto FIREBASE_SERVICE_ACCOUNT del repositorio) y manda los
// avisos con Firebase Cloud Messaging a los dispositivos guardados en avisos_tokens.
//   · cambios        → hojas nuevas o cambiadas desde la última ejecución (a la banda y a la oficina)
//   · recordatorios  → víspera a las 20:00 y mismo día a las 9:00 (hora de Madrid)
//   · preproduccion  → 9:00: tareas sin hacer que vencen hoy o mañana (oficina: responsable y editor)
//   · vehiculos      → 9:00: ITV, seguro y revisión a 30, 7, 1 y 0 días (oficina: responsable y editor)
//   · solicitudes    → solicitudes de oficina nuevas y comentarios/sugerencias (administrador)
import { Firestore, Timestamp } from '@google-cloud/firestore';
import { GoogleAuth } from 'google-auth-library';

const ADMINS = ['stagepilot.produccion@gmail.com'];
const ZONA = 'Europe/Madrid';
const PROYECTO = 'stage-pilot-91387';
const PRUEBA = process.env.AVISOS_PRUEBA === '1'; // solo calcula, no envía

// Credenciales: secreto con la cuenta de servicio, o acceso sin claves (Workload Identity Federation,
// GOOGLE_APPLICATION_CREDENTIALS lo deja preparado google-github-actions/auth)
const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
const opciones = sa.client_email ? { projectId: PROYECTO, credentials: { client_email: sa.client_email, private_key: sa.private_key } } : { projectId: PROYECTO };
if (!sa.client_email && !process.env.GOOGLE_APPLICATION_CREDENTIALS) { console.log('Sin credenciales (ni secreto ni acceso sin claves): no se envía nada.'); process.exit(0); }
const db = new Firestore(opciones);
const auth = new GoogleAuth({ ...opciones, scopes: ['https://www.googleapis.com/auth/firebase.messaging', 'https://www.googleapis.com/auth/cloud-platform'] });
async function enviarFCM(token, data) {
  const at = await auth.getAccessToken();
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${PROYECTO}/messages:send`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { token, data, webpush: { headers: { Urgency: 'high', TTL: '86400' } } } })
  });
  if (r.ok) return 'ok';
  const j = await r.json().catch(() => ({}));
  const codigo = j.error?.details?.find((d) => d.errorCode)?.errorCode || j.error?.status || String(r.status);
  if (['UNREGISTERED', 'INVALID_ARGUMENT', 'NOT_FOUND'].includes(codigo) || r.status === 404) return 'caducado';
  throw new Error(`FCM ${r.status} ${codigo}: ${j.error?.message || ''}`);
}

const partes = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map((p) => [p.type, p.value]));
const ahora = new Date(); const P = partes(ahora);
const hoy = `${P.year}-${P.month}-${P.day}`; const hora = +P.hour % 24, minuto = +P.minute;
const masDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const manana = masDias(hoy, 1);
const fecha = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

// Última ejecución (para no repetir avisos)
const refEstado = db.doc('sistema/avisos');
const estado = (await refEstado.get()).data() || {};
const desde = estado.ultima?.toDate?.() || new Date(Date.now() - 20 * 60 * 1000);
const yaHecho = new Set(estado.hechos || []); // claves de avisos diarios ya enviados hoy
const enVentana = (h) => hora === h && minuto < 30; // las ejecuciones programadas pueden llegar con retraso

// Dispositivos por persona
const tokens = (await db.collection('avisos_tokens').get()).docs.map((d) => ({ id: d.id, ...d.data() }));
const porEmail = new Map();
for (const t of tokens) { if (!porEmail.has(t.email)) porEmail.set(t.email, []); porEmail.get(t.email).push(t); }
console.log(`${tokens.length} dispositivo(s) de ${porEmail.size} persona(s). Hora Madrid ${P.hour}:${P.minute}. Cambios desde ${desde.toISOString()}`);
if (!tokens.length) { await refEstado.set({ ultima: Timestamp.fromDate(ahora), hechos: [...yaHecho].filter((k) => k.startsWith(hoy)) }); process.exit(0); }

const cola = []; // { email, tipo, titulo, cuerpo, url, tag }
const avisar = (emails, tipo, msg) => { for (const e of new Set(emails)) if (porEmail.has(e)) cola.push({ email: e, tipo, ...msg }); };

// Personas de cada banda y oficina (con caché)
const cacheStaff = new Map(), cacheBanda = new Map();
async function staffDe(oid) { if (!cacheStaff.has(oid)) cacheStaff.set(oid, (await db.collection(`oficinas/${oid}/staff`).get()).docs.map((d) => ({ email: d.id, ...d.data() }))); return cacheStaff.get(oid); }
async function bandaDe(oid, gid) { const k = oid + '/' + gid; if (!cacheBanda.has(k)) cacheBanda.set(k, (await db.collection(`oficinas/${oid}/grupos/${gid}/lectores`).get()).docs.map((d) => ({ email: d.id, ...d.data() }))); return cacheBanda.get(k); }
// Solo avisa a quien puede ver ese apartado (mismos permisos que veOfS y verM en firestore.rules)
const veStaff = (s, sec) => s.rol === 'responsable' || (s.permisos || {})[sec + 'Ver'] !== false;
const veMiembro = (m, sec) => { const v = (m.permisos || {})[sec + 'Ver']; return v === undefined ? (!['dni', 'presskit'].includes(sec) || m.rol === 'editor') : v === true; };
// El administrador recibe los avisos de las oficinas de simulación (para probar) y de las que es personal o miembro
const simulaciones = new Set();
const extra = (oid) => (simulaciones.has(oid) ? ADMINS : []);
const gestores = async (oid, sec = 'hojas') => (await staffDe(oid)).filter((s) => ['responsable', 'editor'].includes(s.rol) && veStaff(s, sec)).map((s) => s.email).concat(extra(oid));
const todos = async (oid, gid, sec = 'hojas') => [...(await staffDe(oid)).filter((s) => veStaff(s, sec)).map((s) => s.email), ...(await bandaDe(oid, gid)).filter((m) => veMiembro(m, sec)).map((m) => m.email), ...extra(oid)];
function horaClave(e) {
  const h = (e.horario || []).filter((x) => x.hora);
  const cita = h.find((x) => /citaci|llegada|carga|salida/i.test(x.actividad || '')) || h[0];
  const show = h.find((x) => /show|concierto|actuaci/i.test(x.actividad || ''));
  return [cita && `${cita.actividad} ${cita.hora}`, show && show !== cita && `show ${show.hora}`].filter(Boolean).join(' · ');
}

const diario9 = enVentana(9) && !yaHecho.has(hoy + ':9');
const diario20 = enVentana(20) && !yaHecho.has(hoy + ':20');
const oficinas = (await db.collection('oficinas').get()).docs;
oficinas.forEach((d) => { if (d.data().simulacion) simulaciones.add(d.id); });
for (const of of oficinas) {
  const oid = of.id;
  const grupos = (await db.collection(`oficinas/${oid}/grupos`).get()).docs;
  for (const g of grupos) {
    const gid = g.id, banda = g.data().nombre || '';
    const evs = db.collection(`oficinas/${oid}/grupos/${gid}/eventos`);
    // Cambios
    const cambiados = await evs.where('updatedAt', '>', Timestamp.fromDate(desde)).get();
    for (const d of cambiados.docs) {
      const e = d.data(); if (e.fecha < hoy) continue;
      const nuevo = e.createdAt && Math.abs((e.createdAt.toMillis?.() || 0) - (e.updatedAt.toMillis?.() || 0)) < 5000;
      const dest = (await todos(oid, gid)).filter((x) => x !== e.updatedBy);
      avisar(dest, 'cambios', { titulo: `${nuevo ? 'Hoja nueva' : 'Hoja cambiada'} · ${banda}`, cuerpo: `${e.titulo || 'Evento'} — ${fecha(e.fecha)}${e.ciudad ? ', ' + e.ciudad : ''}. Por ${e.updatedBy || 'la oficina'}.`, url: `#/evento/${d.id}`, tag: 'ev-' + d.id });
    }
    // Recordatorios y preproducción
    if (diario9 || diario20) {
      const dia = diario20 ? manana : hoy;
      const delDia = await evs.where('fecha', '==', dia).get();
      for (const d of delDia.docs) {
        const e = d.data(); if (e.estado === 'cancelado' || e.tipo === 'libre') continue;
        avisar(await todos(oid, gid), 'recordatorios', { titulo: `${diario20 ? 'Mañana' : 'Hoy'}: ${e.titulo || 'evento'}`, cuerpo: [banda, horaClave(e), e.venue?.nombre || e.ciudad].filter(Boolean).join(' · '), url: `#/evento/${d.id}`, tag: 'rec-' + d.id });
      }
    }
    if (diario9) {
      const proximos = await evs.where('fecha', '>=', hoy).where('fecha', '<=', masDias(hoy, 45)).get();
      for (const d of proximos.docs) {
        const e = d.data(); if (!e.avance || e.avance.hechos >= e.avance.total || e.estado === 'cancelado') continue;
        const prod = (await d.ref.collection('privado').doc('produccion').get()).data();
        const items = (prod?.items || []).filter((i) => !i.hecho && i.fecha && i.fecha <= manana);
        if (!items.length) continue;
        const venc = items.filter((i) => i.fecha < hoy).length;
        avisar(await gestores(oid), 'preproduccion', { titulo: `Preproducción · ${e.titulo || banda}`, cuerpo: `${items.length} tarea(s)${venc ? `, ${venc} vencida(s)` : ' para hoy o mañana'}: ${items.slice(0, 3).map((i) => i.texto + (i.responsable ? ` (${i.responsable})` : '')).join(', ')}`, url: `#/evento/${d.id}?tab=pre`, tag: 'pre-' + d.id });
      }
    }
  }
  if (diario9) {
    // Vehículos de la oficina y los de uso exclusivo de cada banda
    const vehs = [...(await db.collection(`oficinas/${oid}/vehiculos`).get()).docs];
    for (const g of (await db.collection(`oficinas/${oid}/grupos`).get()).docs) vehs.push(...(await db.collection(`oficinas/${oid}/grupos/${g.id}/vehiculos`).get()).docs);
    for (const v of vehs) {
      const x = v.data();
      for (const [k, n] of [['itv', 'ITV'], ['seguro', 'Seguro'], ['revision', 'Revisión']]) {
        if (!x[k]) continue;
        const dias = Math.round((new Date(x[k] + 'T12:00:00Z') - new Date(hoy + 'T12:00:00Z')) / 864e5);
        if (![30, 7, 1, 0, -1].includes(dias)) continue;
        avisar(await gestores(oid, 'recursos'), 'vehiculos', { titulo: `${n} · ${x.nombre}`, cuerpo: dias < 0 ? 'Caducó ayer.' : dias === 0 ? 'Caduca hoy.' : `Caduca en ${dias} día(s).`, url: `#/recurso/vehiculos/${v.id}`, tag: `veh-${v.id}-${k}` });
      }
    }
  }
}
// Formularios de promotores contestados desde la última vuelta (solo responsable y editores de esa oficina)
for (const d of (await db.collection('formularios').where('estado', '==', 'respondido').get()).docs) {
  const f = d.data(); const t = f.respondidoAt?.toDate?.(); if (!t || t <= desde || !f.oficinaId) continue;
  avisar(await gestores(f.oficinaId), 'preproduccion', { titulo: 'Un promotor ha contestado', cuerpo: `${f.respuesta?.nombre || 'El promotor'} ha enviado los datos de ${f.evento?.banda || 'una fecha'}${f.evento?.ciudad ? ' en ' + f.evento.ciudad : ''}. Revísalos en Preproducción.`, url: `#/evento/${f.eventoId}?tab=pre`, tag: 'form-' + d.id });
}
// Espacio gratis por encima del 80 % (lo mide la copia semanal): un aviso por medida al administrador
const espacio = (await db.doc('sistema/espacio').get()).data();
let espacioAvisado = estado.espacioAvisado || 0;
if (espacio?.porcentaje >= 80 && espacio.medido?.seconds && espacio.medido.seconds !== espacioAvisado) {
  avisar(ADMINS, 'solicitudes', { titulo: `Espacio al ${Math.round(espacio.porcentaje)} %`, cuerpo: 'La base de datos gratis se está llenando. Mira qué ocupa más en Ajustes → Espacio y borra DNI, PDF o imágenes que ya no hagan falta.', url: '#/ajustes', tag: 'espacio' });
  espacioAvisado = espacio.medido.seconds;
}
// Solicitudes de oficina nuevas
for (const d of (await db.collection('solicitudes').where('estado', '==', 'pendiente').get()).docs) {
  const s = d.data(); const t = s.creadaEn?.toDate?.(); if (!t || t <= desde) continue;
  avisar(ADMINS, 'solicitudes', { titulo: 'Solicitud de oficina', cuerpo: `${s.nombre || s.email} pide crear «${s.oficina}».`, url: '#/oficina', tag: 'sol-' + d.id });
}

// Comentarios y sugerencias nuevos (administrador)
for (const d of (await db.collection('sugerencias').where('estado', '==', 'nueva').get()).docs) {
  const s = d.data(); const t = s.creadaEn?.toDate?.(); if (!t || t <= desde) continue;
  const tipo = { sugerencia: 'Sugerencia', fallo: 'Fallo', otra: 'Comentario' }[s.tipo] || 'Comentario';
  avisar(ADMINS, 'solicitudes', { titulo: `${tipo} de ${s.nombre || s.email}`, cuerpo: String(s.texto || '').slice(0, 140), url: '#/sugerencias', tag: 'sug-' + d.id });
}

// Envío (respetando lo que cada dispositivo ha elegido)
let enviados = 0; const malos = new Set();
for (const m of cola) {
  for (const t of porEmail.get(m.email) || []) {
    if (t.prefs && t.prefs[m.tipo] === false) continue;
    if (PRUEBA) { console.log('[prueba]', m.email, t.plataforma, m.titulo, '—', m.cuerpo); continue; }
    try {
      const r = await enviarFCM(t.token, { titulo: m.titulo, cuerpo: m.cuerpo.slice(0, 300), url: m.url, tag: m.tag || '' });
      if (r === 'ok') enviados++; else malos.add(t.id);
    } catch (e) { console.warn('Error enviando', e.message); }
  }
}
for (const id of malos) await db.doc(`avisos_tokens/${id}`).delete().catch(() => {});
const hechos = [...yaHecho].filter((k) => k.startsWith(hoy)); if (diario9) hechos.push(hoy + ':9'); if (diario20) hechos.push(hoy + ':20');
await refEstado.set({ ultima: Timestamp.fromDate(ahora), hechos, ultimoEnvio: enviados, espacioAvisado });
console.log(`${cola.length} aviso(s) en cola, ${enviados} enviado(s), ${malos.size} dispositivo(s) caducado(s) borrados.`);
process.exit(0);
