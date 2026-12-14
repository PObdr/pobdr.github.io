import { roadFactor } from './daytime.js';

// Silniční provoz se přizpůsobuje hodině: v noci se na přejezdu objeví vozidlo jen občas.
export function calmRoad(game) {
  const spawn = game.spawnVehicles.bind(game);

  game.spawnVehicles = (crossingId) => {
    if (Math.random() < roadFactor(game.now)) {
      spawn(crossingId);
    }
  };
}
