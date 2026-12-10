// Orden de servicio en PDF A4 con el diseño de las proformas de Don Fadrique.
// Al ser un PDF de verdad, sale en A4 en cualquier móvil, tablet u ordenador (no depende del navegador).
'use strict';
const path = require('path');
const PDFDocument = require('./pdf-fuentes');

const NEGRO = '#1a1a1a', GRIS = '#777777', ORO = '#9C7240', LINEA = '#e3ddd2', FONDO = '#F7F4EE', ROJO = '#c0392b';
const SALONES = { bodega: 'Salón Bodega', cristalera: 'La Cristalera', cayetana: 'Salón Cayetana', cupula: 'La Cúpula' };
const EVENTOS = { boda: 'Boda', comunion: 'Comunión', familiar: 'Grupo familiar', turista: 'Grupo turista' };
const mm = v => v * 72 / 25.4;
const fecha = iso => { try { return new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase()); } catch (e) { return iso || ''; } };
const json = (t, d) => { try { const v = JSON.parse(t || ''); return v == null ? d : v; } catch (e) { return d; } };

function ordenPDF(r, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, info: { Title: 'Orden de servicio · ' + (r.nombre || ''), Author: 'Don Fadrique' } });
  const F = path.join(__dirname, 'fonts', 'ttf');
  try { doc.registerFont('L', path.join(F, 'Jost_300Light.ttf')); doc.registerFont('R', path.join(F, 'Jost_400Regular.ttf')); doc.registerFont('M', path.join(F, 'Jost_500Medium.ttf')); }
  catch (e) { doc.registerFont('L', 'Helvetica'); doc.registerFont('R', 'Helvetica'); doc.registerFont('M', 'Helvetica-Bold'); }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="Orden de servicio ' + String(r.nombre || r.id).replace(/[^\wÀ-ÿ .-]/g, '') + '.pdf"');
  doc.pipe(res);
  const W = 595.28, H = 841.89, M = mm(18), AN = W - 2 * M;

  const cabecera = () => {
    let y = mm(16);
    doc.fillColor(NEGRO).font('L').fontSize(18).text('D O N F A D R I Q U E', M, y, { lineBreak: false });
    doc.fillColor(GRIS).font('L').fontSize(7).text('HOTEL · RESTAURANTE · ALBA DE TORMES · SALAMANCA', M, y + mm(8), { lineBreak: false });
    let x = W - M;
    for (const [f, w] of [['tierra.png', 15], ['repsol.jpg', 10], ['michelin.jpg', 10]]) {
      x -= mm(w);
      try { doc.image(path.join(__dirname, 'logos', f), x, y - mm(1), { fit: [mm(w), mm(10)], align: 'center', valign: 'center' }); } catch (e) {}
      x -= mm(3);
    }
    y += mm(13);
    doc.moveTo(M, y).lineTo(W - M, y).strokeColor(ORO).lineWidth(0.8).stroke();
    return y;
  };
  const pie = () => {
    doc.fillColor(GRIS).font('L').fontSize(7.3);
    doc.text('Don Fadrique · Ctra. Salamanca–Alba de Tormes km 17 · 37800 Alba de Tormes (Salamanca)', M, H - mm(15), { width: AN, align: 'center', lineBreak: false });
    doc.text('reservas@donfadrique.com · 923 37 00 76 · WhatsApp 650 488 113 · www.donfadrique.com', M, H - mm(11), { width: AN, align: 'center', lineBreak: false });
  };
  let y = cabecera();
  const nueva = alto => { if (y + alto > H - mm(24)) { doc.addPage({ size: 'A4', margin: 0 }); y = cabecera() + mm(6); } };

  // Título
  y += mm(9);
  const ev = EVENTOS[r.tipo_evento] || r.tipo_evento || '';
  doc.fillColor(ORO).font('R').fontSize(8.5).text('ORDEN DE SERVICIO' + (ev ? ' · ' + ev.toUpperCase() : ''), M, y, { lineBreak: false });
  doc.fillColor(NEGRO).font('L').fontSize(22).text(r.nombre || '', M, y + mm(5), { width: AN - mm(62) });
  const tituloFin = doc.y;
  doc.fillColor(GRIS).font('R').fontSize(9.5);
  [fecha(r.fecha), r.hora ? r.hora + ' h' : '', SALONES[r.salon] || r.salon || ''].filter(Boolean)
    .forEach((t, i) => doc.text(t, W - M - mm(70), y + i * mm(5), { width: mm(70), align: 'right', lineBreak: false }));
  y = Math.max(tituloFin, y + mm(16)) + mm(5);

  // Recuadros: adultos, niños, montaje, salón
  const cajas = [['ADULTOS', String(r.pax || 0), 16], ...(r.ninos > 0 ? [['NIÑOS', String(r.ninos), 16]] : []),
    ['MONTAJE', r.montaje ? r.montaje.charAt(0).toUpperCase() + r.montaje.slice(1) : 'Imperial', 10.5], ['SALÓN', SALONES[r.salon] || r.salon || '—', 10.5]];
  const cajasFila = (lista, alto) => {
    const g = mm(5), w = (AN - g * (lista.length - 1)) / lista.length;
    lista.forEach(([t, v, tam], i) => {
      const x = M + i * (w + g);
      doc.roundedRect(x, y, w, alto, mm(2)).fill(FONDO);
      doc.fillColor(ORO).font('M').fontSize(7.2).text(t, x + mm(4), y + mm(3.5), { width: w - mm(8), lineBreak: false });
      doc.fillColor(NEGRO).font(tam > 12 ? 'L' : 'R').fontSize(tam).text(v, x + mm(4), y + mm(8), { width: w - mm(8), height: alto - mm(9), ellipsis: true });
    });
    y += alto;
  };
  cajasFila(cajas, mm(18));

  // Menú
  const filas = [];
  if (r.coctel) filas.push(['Cóctel', r.coctel_det || 'Sí', true]);
  if (r.copas) filas.push(['Copas de cava', 'Sí', true]);
  if (r.entrantes) {
    const ent = json(r.entrantes, null);
    if (Array.isArray(ent) && ent.some(e => e && e.texto)) {
      const ct = ent.filter(e => e && e.texto);
      ct.forEach((e, i) => filas.push([ct.length === 1 ? 'Entrante' : 'Entrante ' + (i + 1), e.texto + (e.compartir ? '  (para compartir)' : '')]));
    } else filas.push(['Entrantes', Array.isArray(ent) ? ent.map(e => (e && (e.texto || e.nombre)) || e).join(', ') : String(r.entrantes)]);
  }
  if (r.platos_principales) {
    if (r.sorbete) filas.push(['Sorbete', 'Sí']);
    json(r.platos_principales, []).filter(p => p && p.texto).forEach(p => filas.push(['Plato principal', p.texto + (p.cantidad ? '  (' + p.cantidad + ' pax)' : '')]));
  } else {
    if (r.pescado) filas.push(['Pescado', r.pescado]);
    if (r.sorbete) filas.push(['Sorbete', 'Sí']);
    if (r.carne) filas.push(['Carne', r.carne]);
  }
  if (r.postre) filas.push(['Postre', r.postre]);
  if (r.ninos > 0) {
    if (r.menu_ninos_entrante) filas.push(['Niños · entrante', r.menu_ninos_entrante]);
    if (r.menu_ninos_principal) filas.push(['Niños · principal', r.menu_ninos_principal]);
    if (r.menu_ninos_postre) filas.push(['Niños · postre', r.menu_ninos_postre]);
  }
  const seccion = t => { nueva(mm(16)); y += mm(7); doc.fillColor(ORO).font('M').fontSize(7.5).text(t, M, y, { lineBreak: false }); y += mm(5); };
  if (filas.length) {
    seccion('MENÚ');
    filas.forEach(([l, v, oro]) => {
      doc.font('R').fontSize(11);
      const alto = Math.max(mm(8), doc.heightOfString(v, { width: AN - mm(40) }) + mm(4.5));
      nueva(alto);
      doc.fillColor(GRIS).font('L').fontSize(9).text(l, M, y + mm(2.6), { width: mm(38), lineBreak: false });
      doc.fillColor(oro ? ORO : NEGRO).font('R').fontSize(11).text(v, M + mm(40), y + mm(2.2), { width: AN - mm(40) });
      y += alto;
      doc.moveTo(M, y).lineTo(W - M, y).strokeColor(LINEA).lineWidth(0.5).stroke();
    });
  }

  // Bodega
  const vinos = [['VINO BLANCO', r.vino_blanco], ['VINO TINTO', r.vino_tinto], ['CAVA', r.vino_cava], ['OTRO', r.vino_extra]].filter(v => v[1]);
  if (vinos.length) { seccion('BODEGA'); nueva(mm(16)); cajasFila(vinos.map(v => [v[0], v[1], 10.5]), mm(15)); }

  // Alergias
  if (r.alergias) {
    doc.font('R').fontSize(12);
    const alto = doc.heightOfString(r.alergias, { width: AN - mm(10) }) + mm(12);
    nueva(alto + mm(7)); y += mm(7);
    doc.roundedRect(M, y, AN, alto, mm(2)).lineWidth(0.8).strokeColor(ROJO).stroke();
    doc.fillColor(ROJO).font('M').fontSize(7.5).text('ALERGIAS E INTOLERANCIAS', M + mm(5), y + mm(3.5), { lineBreak: false });
    doc.font('R').fontSize(12).text(r.alergias, M + mm(5), y + mm(8), { width: AN - mm(10) });
    y += alto;
  }

  // Observaciones
  if (r.obs) {
    seccion('OBSERVACIONES');
    doc.font('L').fontSize(10);
    nueva(doc.heightOfString(r.obs, { width: AN }) + mm(2));
    doc.fillColor(NEGRO).font('L').fontSize(10).text(r.obs, M, y, { width: AN, lineGap: 2 });
    y = doc.y;
  }

  const n = doc.bufferedPageRange().count;
  for (let i = 0; i < n; i++) { doc.switchToPage(i); pie(); }
  doc.end();
}

function montar(app, db) {
  app.get('/api/reservas/:id/orden-a4.pdf', (req, res) => {
    const r = db.prepare('SELECT * FROM reservas WHERE id = ?').get(req.params.id);
    if (!r) return res.status(404).send('No existe esa reserva');
    try { ordenPDF(r, res); } catch (e) { console.error('orden-a4', e); if (!res.headersSent) res.status(500).send('Error al generar la orden'); }
  });
}
module.exports = { montar, ordenPDF };
