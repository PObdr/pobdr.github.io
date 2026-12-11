export function parseTime(str) {
  const parts = str.split(':');

  return (parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10)) * 60;
}

export function fmtTime(gs, withSeconds) {
  const pad = (n) => String(n).padStart(2, '0');
  const h = Math.floor(gs / 3600) % 24;
  const m = Math.floor((gs % 3600) / 60);
  const s = Math.floor(gs % 60);

  return pad(h) + ':' + pad(m) + (withSeconds ? ':' + pad(s) : '');
}
