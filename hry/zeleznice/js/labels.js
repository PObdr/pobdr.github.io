import { rowY, trackStart } from './geometry.js';

// Značka koleje vlevo od jejího začátku.
export function trackLabel(track) {
  const x = trackStart(track.row) - 14;
  const y = rowY(track.row) + 5;

  return '<text x="' + x + '" y="' + y + '" text-anchor="end" fill="#fff" font-size="15">' + track.name + '</text>';
}
