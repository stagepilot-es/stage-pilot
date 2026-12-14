// Listas fijas usadas en toda la app
export const TIPOS_DIA = {
  concierto: 'Concierto', festival: 'Festival', viaje: 'Día de viaje', libre: 'Día libre',
  ensayo: 'Ensayo', promo: 'Promo / prensa', otro: 'Otro'
};
// Directorio de la oficina
export const CATEGORIAS_DIR = { sala: 'Salas', festival: 'Festivales', hotel: 'Hoteles', ensayo: 'Locales de ensayo', restaurante: 'Restaurantes', otro: 'Otros' };
export const CAT_DIR_UNO = { sala: 'Sala', festival: 'Festival', hotel: 'Hotel', ensayo: 'Local de ensayo', restaurante: 'Restaurante', otro: 'Otro' };
export const ESTADOS = { provisional: 'Provisional', confirmado: 'Confirmado', cancelado: 'Cancelado' };
export const TIPOS_RECINTO = { '': '—', sala: 'Sala (cerrado)', teatro: 'Teatro / auditorio', aire: 'Aire libre', festival: 'Festival', carpa: 'Carpa', pabellon: 'Pabellón', otro: 'Otro' };
export const ACCESO_ESCENARIO = { '': '—', calle: 'A pie de calle', rampa: 'Rampa', escalones: 'Escalones', montacargas: 'Montacargas', otro: 'Otro' };
export const PAGO_HOTEL = { '': '—', hotel: 'A pagar en el hotel', pagado: 'Pagado', oficina: 'Factura a la oficina', promotor: 'Lo paga el promotor' };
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
  horario: [{ k: 'hora', label: 'Hora', type: 'time', w: 'xs' }, { k: 'actividad', label: 'Actividad', w: 'lg' }, { k: 'fin', label: 'Fin', type: 'time', w: 'xs' }],
  // Cartel: varias bandas en la misma fecha (headliner, teloneros…), con sus horarios y quién lleva cada mesa
  cartel: [
    { k: 'banda', label: 'Banda', w: 'md' },
    { k: 'citacion', label: 'Citación', type: 'time', w: 'xs' }, { k: 'prueba', label: 'Prueba', type: 'time', w: 'xs' }, { k: 'finPrueba', label: 'Fin prueba', type: 'time', w: 'xs' },
    { k: 'show', label: 'Concierto', type: 'time', w: 'xs' }, { k: 'finShow', label: 'Fin', type: 'time', w: 'xs' },
    { k: 'paTec', label: 'P.A. técnico', type: 'select', opts: { '': '—', banda: 'Banda', local: 'Local' }, w: 'xs' },
    { k: 'paMesa', label: 'P.A. mesa', type: 'select', opts: { '': '—', banda: 'Banda', local: 'Local' }, w: 'xs' },
    { k: 'monTec', label: 'Monitores técnico', type: 'select', opts: { '': '—', banda: 'Banda', local: 'Local' }, w: 'xs' },
    { k: 'monMesa', label: 'Monitores mesa', type: 'select', opts: { '': '—', banda: 'Banda', local: 'Local' }, w: 'xs' },
    { k: 'lucTec', label: 'Luces técnico', type: 'select', opts: { '': '—', banda: 'Banda', local: 'Local' }, w: 'xs' },
    { k: 'lucMesa', label: 'Luces mesa', type: 'select', opts: { '': '—', banda: 'Banda', local: 'Local' }, w: 'xs' },
    { k: 'backline', label: 'Backline', w: 'md' }, { k: 'tarimas', label: 'Tarimas', w: 'sm' }
  ],
  viajes: [
    { k: 'tipo', label: 'Tipo', type: 'select', opts: TIPOS_VIAJE, w: 'sm' },
    { k: 'fecha', label: 'Fecha', type: 'date', w: 'sm' },
    { k: 'origen', label: 'Origen', w: 'md', lugar: 'lugar' }, { k: 'destino', label: 'Destino', w: 'md', lugar: 'lugar' },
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
  invitados: [{ k: 'nombre', label: 'Nombre', w: 'lg' }, { k: 'plazas', label: 'Plazas', type: 'number', w: 'xs' },
    { k: 'pase', label: 'Pase', type: 'select', opts: { '': '—', invitacion: 'Invitación', acreditacion: 'Acreditación', backstage: 'Backstage / AAA', prensa: 'Prensa', foto: 'Foto', guest: 'Guest +1' }, w: 'sm' },
    { k: 'pide', label: 'Lo pide', w: 'sm' }],
  lugares: [
    { k: 'nombre', label: 'Nombre', w: 'md' }, { k: 'categoria', label: 'Categoría', w: 'sm' },
    { k: 'direccion', label: 'Dirección', w: 'md', lugar: 'direccion' }, { k: 'url', label: 'Enlace Google Maps', type: 'url', w: 'md' }
  ],
  gastos: [{ k: 'concepto', label: 'Concepto', w: 'lg' }, { k: 'importe', label: 'Importe €', type: 'number', w: 'sm' }],
  miembros: [
    { k: 'id', type: 'hidden' },
    { k: 'nombre', label: 'Nombre', w: 'md' }, { k: 'funcion', label: 'Función / instrumento', w: 'sm' },
    { k: 'telefono', label: 'Teléfono', type: 'tel', w: 'sm' }, { k: 'dieta', label: 'Dieta / alergias', w: 'md' },
    { k: 'email', label: 'Email', type: 'email', w: 'md' }, { k: 'emergencia', label: 'Contacto de emergencia (nombre y teléfono)', w: 'md' }
  ],
  party: [
    { k: 'nombre', label: 'Nombre', w: 'md' }, { k: 'funcion', label: 'Función', w: 'sm' },
    { k: 'telefono', label: 'Teléfono', type: 'tel', w: 'sm' }, { k: 'email', label: 'Email', type: 'email', w: 'md' }, { k: 'dieta', label: 'Dieta / alergias', w: 'md' }
  ],
  rooming: [
    { k: 'tipo', label: 'Habitación', type: 'select', opts: { '': '—', individual: 'Individual', doble: 'Doble (cama grande)', twin: 'Twin (dos camas)', triple: 'Triple', otra: 'Otra' }, w: 'sm' },
    { k: 'ocupantes', label: 'Ocupantes', w: 'lg' }, { k: 'notas', label: 'Notas (planta baja, cuna, alergias…)', w: 'md' }
  ],
  variantesMerch: [{ k: 'talla', label: 'Talla / variante', w: 'sm' }, { k: 'stock', label: 'Stock', type: 'number', w: 'xs' }],
  enlaces: [{ k: 'titulo', label: 'Título (rider, input list…)', w: 'md' }, { k: 'url', label: 'Enlace', type: 'url', w: 'lg' }],
  documentos: [{ k: 'titulo', label: 'Documento (contrato, setlist, plano…)', w: 'md' }, { k: 'url', label: 'Enlace (Drive, Dropbox…)', type: 'url', w: 'lg' }],
  // Técnica del recinto: casillas con el nombre que se quiera (v3.52)
  tecnicaExtra: [{ k: 'nombre', label: 'Nombre (monitores, backline, escenario…)', w: 'md' }, { k: 'valor', label: 'Dato', w: 'lg' }]
};

// Quién vende el merchandising en la fecha
export const VENDE_MERCH = { '': '—', banda: 'La banda', sala: 'La sala / promotor', otro: 'Otra persona' };
export const PASES = { invitacion: 'Invitación', acreditacion: 'Acreditación', backstage: 'Backstage / AAA', prensa: 'Prensa', foto: 'Foto', guest: 'Guest +1' };
export const TIPOS_HAB = { individual: 'Individual', doble: 'Doble', twin: 'Twin', triple: 'Triple', otra: 'Habitación' };
// Merchandising de la banda
export const CAT_MERCH = { camiseta: 'Camisetas', sudadera: 'Sudaderas', vinilo: 'Vinilos', cd: 'CD', gorra: 'Gorras', bolsa: 'Bolsas', parche: 'Parches y pegatinas', poster: 'Pósters', otro: 'Otros' };
export const TALLAS_CAMISETA = ['S', 'M', 'L', 'XL', 'XXL'];
