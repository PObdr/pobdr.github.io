import { rowY, trackStart } from './geometry.js';

// Značka koleje vlevo od jejího začátku, mimo kolej: u hlavní koleje a kolejí nad ní nad kótou koleje,
// u kolejí pod hlavní pod ní. Tím se značka nemůže stýkat s kolejí ani s odbočkou k této koleji.
const LABEL_ABOVE = -9;
const LABEL_BELOW = 17;

export function trackLabel(track) {
  const x = trackStart(track.row) - 14;
  const y = rowY(track.row) + (track.row > 0 ? LABEL_BELOW : LABEL_ABOVE);

  return '<text x="' + x + '" y="' + y + '" text-anchor="end" fill="#fff" font-size="15">' + track.name + '</text>';
}
