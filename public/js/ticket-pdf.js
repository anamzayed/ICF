/* =========================================================================
   Makes a ticket as a one-page PDF file, in the browser (nothing is uploaded).
   The ticket is drawn on a canvas, so names in any language work, and that
   picture becomes the PDF page. Needs vendor/qrcode.js and js/ui.js.
   ========================================================================= */
(function () {
  'use strict';
  const ICF = window.ICF;
  const W = 1080;
  const PAD = 72;
  const FONT = 'Saira, "Segoe UI", Roboto, Arial, sans-serif';

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  function wrap(ctx, text, max) {
    const lines = [];
    let line = '';
    String(text || '').split(/\s+/).forEach((word) => {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > max) {
        lines.push(line);
        line = word;
      } else line = next;
    });
    return lines.concat(line || []);
  }

  async function draw(t, link) {
    const { fmt, label } = ICF.ui;
    try {
      await Promise.all(['800 64px Saira', '600 36px Saira', '400 28px Saira'].map((f) => document.fonts.load(f)));
    } catch (e) { /* the fallback font is used */ }
    // A page opened from disk may not read its own images back from a canvas, so it goes without the logo.
    const logo = /^https?:$/.test(location.protocol) ? await loadImage('assets/icffc-logo.png') : null;
    const facts = [
      ['Date', fmt.date(t.eventStartsAt)], ['Time', fmt.time(t.eventStartsAt) || 'To be announced'],
      ['Venue', t.venue || 'To be announced', true],
      ['Ticket', t.tierName + ' \u00d7 ' + t.qty], ['Total', Number(t.total) ? fmt.money(t.total) : 'Free'],
      ['Name', t.name, true]
    ];
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = (weight, size) => { ctx.font = weight + ' ' + size + 'px ' + FONT; };

    // Measure first: long titles, venues and names take more lines
    font(800, 68);
    const title = wrap(ctx, t.eventTitle, W - PAD * 2);
    font(600, 38);
    const half = (W - PAD * 2 - 40) / 2;
    const rows = [];
    for (let i = 0; i < facts.length; i++) {
      const cells = facts[i][2] ? [facts[i]] : [facts[i], facts[++i]];
      const lines = cells.map((c) => wrap(ctx, c[1], c[2] ? W - PAD * 2 : half));
      rows.push({ cells, lines, h: 44 + Math.max(...lines.map((l) => l.length)) * 46 + 26 });
    }
    const top = PAD + 84 + 48 + title.length * 72 + 30 + rows.reduce((s, r) => s + r.h, 0) + 30;
    const QR = 480;
    canvas.width = W;
    canvas.height = top + 56 + QR + 190;

    ctx.fillStyle = '#0b1230';
    ctx.fillRect(0, 0, W, top);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, top, W, canvas.height - top);
    ctx.textBaseline = 'top';

    let x = PAD;
    if (logo) { ctx.drawImage(logo, PAD, PAD + 13, 380, 57); x += 408; }
    ctx.fillStyle = '#c3cce6';
    font(600, 32);
    ctx.fillText('International Combat Federation', x, PAD + 24);
    let y = PAD + 84 + 48;
    ctx.fillStyle = '#ffffff';
    font(800, 68);
    title.forEach((l) => { ctx.fillText(l, PAD, y); y += 72; });
    y += 30;
    rows.forEach((r) => {
      r.cells.forEach((c, i) => {
        const cx = PAD + i * (half + 40);
        ctx.fillStyle = '#94a3c8';
        font(400, 28);
        ctx.fillText(c[0], cx, y);
        ctx.fillStyle = '#ffffff';
        font(600, 38);
        r.lines[i].forEach((l, k) => ctx.fillText(l, cx, y + 40 + k * 46));
      });
      y += r.h;
    });

    // Tear line, QR code and booking code
    ctx.strokeStyle = '#94a3c8';
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 14]);
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(W, top);
    ctx.stroke();
    const qr = window.qrcode(0, 'M');
    qr.addData(link);
    qr.make();
    const n = qr.getModuleCount();
    const cell = Math.floor(QR / n);
    const left = Math.round((W - cell * n) / 2);
    ctx.fillStyle = '#060914';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(left + c * cell, top + 56 + r * cell, cell, cell);
    ctx.textAlign = 'center';
    font(800, 52);
    ctx.fillText(t.id, W / 2, top + 56 + QR + 20);
    ctx.fillStyle = '#3a4466';
    font(600, 30);
    ctx.fillText(label('ticket', t.status) + '. Show this QR code at the entrance.', W / 2, top + 56 + QR + 90);
    return canvas;
  }

  // The smallest valid PDF: one page filled by one JPEG
  function pdfFrom(canvas) {
    const jpg = Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]), (c) => c.charCodeAt(0));
    const pw = 420;
    const ph = Math.round((pw * canvas.height) / canvas.width);
    const enc = new TextEncoder();
    const parts = [];
    const offsets = [];
    let size = 0;
    const add = (d) => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); size += b.length; };
    const obj = (body) => { offsets.push(size); add(offsets.length + ' 0 obj\n' + body); };
    const content = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /I Do Q';
    add('%PDF-1.4\n');
    obj('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    obj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>\nendobj\n');
    obj('<< /Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + canvas.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n');
    add(jpg);
    add('\nendstream\nendobj\n');
    obj('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream\nendobj\n');
    const xref = size;
    add('xref\n0 6\n0000000000 65535 f \n' + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return parts;
  }

  // t: the booking. Gives a File, ready to download or share.
  ICF.ticketPdf = async function (t) {
    const link = new URL('ticket.html?id=' + encodeURIComponent(t.id), location.href).href;
    return new File(pdfFrom(await draw(t, link)), 'ticket-' + t.id + '.pdf', { type: 'application/pdf' });
  };
})();
