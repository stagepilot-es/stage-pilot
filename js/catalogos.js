// Listas fijas usadas en toda la app
export const TIPOS_DIA = {
  concierto: 'Concierto', festival: 'Festival', viaje: 'Día de viaje', libre: 'Día libre',
  ensayo: 'Ensayo', promo: 'Promo / prensa', otro: 'Otro'
};
// Directorio de la oficina
export const CATEGORIAS_DIR = { sala: 'Salas', festival: 'Festivales', hotel: 'Hoteles', ensayo: 'Locales de ensayo', restaurante: 'Restaurantes', otro: 'Otros' };
export const CAT_DIR_UNO = { sala: 'Sala', festival: 'Festival', hotel: 'Hotel', ensayo: 'Local de ensayo', restaurante: 'Restaurante', otro: 'Otro' };
export const ESTADOS = { provisional: 'Provisional', confirmado: 'Confirmado', cancelado: 'Cancelado' };
export const TIPOS_VIAJE = { furgoneta: 'Furgoneta', coche: 'Coche', avion: 'Avión', tren: 'Tren', bus: 'Autobús', barco: 'Barco', otro: 'Otro' };

// Plantilla de horario típico de concierto
export const PLANTILLA_HORARIO = [
  ['09:00', 'Salida (hotel / local de ensayo)'],
  ['', 'Llegada al recinto'],
  ['', 'Carga / descarga'],
  ['', 'Montaje'],
  ['', 'Prueba de sonido'],
  ['', 'Cena / catering'],
  ['', 'Apertura de puertas'],
  ['', 'Telonero'],
  ['', 'Cambio de escenario'],
  ['', 'SHOW'],
  ['', 'Curfew'],
  ['', 'Desmontaje y carga'],
  ['', 'Salida hacia hotel']
];

// Advance de un bolo: lo que hay que confirmar con la sala / el promotor antes del día
export const ADVANCE_PLANTILLA = [
  'Contrato firmado', 'Rider técnico enviado', 'Input list y plano de escenario enviados', 'Rider de hospitality enviado',
  'Dirección, acceso de carga y parking confirmados', 'Horarios confirmados (carga, prueba, puertas, show, curfew)',
  'Backline y escenario confirmados', 'Catering y dietas confirmados', 'Merchandising: espacio y condiciones',
  'Lista de invitados enviada', 'Contacto de liquidación y forma de pago', 'Hotel reservado', 'Viaje reservado',
  'Hoja de ruta enviada a la banda'
];

// Campos de las listas editables de cada formulario
export const LISTAS = {
  horario: [{ k: 'hora', label: 'Hora', type: 'time', w: 'xs' }, { k: 'actividad', label: 'Actividad', w: 'lg' }],
  viajes: [
    { k: 'tipo', label: 'Tipo', type: 'select', opts: TIPOS_VIAJE, w: 'sm' },
    { k: 'fecha', label: 'Fecha', type: 'date', w: 'sm' },
    { k: 'origen', label: 'Origen', w: 'md' }, { k: 'destino', label: 'Destino', w: 'md' },
    { k: 'salida', label: 'Salida', type: 'time', w: 'xs' }, { k: 'llegada', label: 'Llegada', type: 'time', w: 'xs' },
    { k: 'numero', label: 'Nº vuelo/tren', w: 'sm' }, { k: 'localizador', label: 'Localizador', w: 'sm' },
    { k: 'pasajeros', label: 'Pasajeros', w: 'md' }, { k: 'km', label: 'Km', type: 'number', w: 'xs' },
    { k: 'duracion', label: 'Duración', w: 'sm' }, { k: 'notas', label: 'Notas', w: 'lg' }
  ],
  habitaciones: [{ k: 'tipo', label: 'Habitación (doble, individual…)', w: 'sm' }, { k: 'nombre', label: 'Ocupantes', w: 'lg' }],
  contactos: [
    { k: 'nombre', label: 'Nombre', w: 'md' }, { k: 'funcion', label: 'Función', w: 'sm' },
    { k: 'telefono', label: 'Teléfono', type: 'tel', w: 'sm' }, { k: 'email', label: 'Email', type: 'email', w: 'md' }
  ],
  invitados: [{ k: 'nombre', label: 'Nombre', w: 'lg' }, { k: 'plazas', label: 'Plazas', type: 'number', w: 'xs' }],
  lugares: [
    { k: 'nombre', label: 'Nombre', w: 'md' }, { k: 'categoria', label: 'Categoría', w: 'sm' },
    { k: 'direccion', label: 'Dirección', w: 'md' }, { k: 'url', label: 'Enlace Google Maps', type: 'url', w: 'md' }
  ],
  gastos: [{ k: 'concepto', label: 'Concepto', w: 'lg' }, { k: 'importe', label: 'Importe €', type: 'number', w: 'sm' }],
  miembros: [
    { k: 'nombre', label: 'Nombre', w: 'md' }, { k: 'funcion', label: 'Función / instrumento', w: 'sm' },
    { k: 'telefono', label: 'Teléfono', type: 'tel', w: 'sm' }, { k: 'dieta', label: 'Dieta / alergias', w: 'md' }
  ],
  enlaces: [{ k: 'titulo', label: 'Título (rider, input list…)', w: 'md' }, { k: 'url', label: 'Enlace', type: 'url', w: 'lg' }],
  documentos: [{ k: 'titulo', label: 'Documento (contrato, setlist, plano…)', w: 'md' }, { k: 'url', label: 'Enlace (Drive, Dropbox…)', type: 'url', w: 'lg' }]
};
