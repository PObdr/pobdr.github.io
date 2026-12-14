import { roadFactor, darkness } from './daytime.js';

// Silniční provoz se přizpůsobuje hodině: v noci se na přejezdu objeví vozidlo jen občas
// a motorky se ve tmě nevyskytují vůbec.
export function calmRoad(game) {
  const spawn = game.spawnVehicles.bind(game);

  game.spawnVehicles = (crossingId) => {
    if (Math.random() >= roadFactor(game.now)) {
      return;
    }

    const before = new Set(game.vehicles);

    spawn(crossingId);

    const dropChance = Math.min(1, darkness(game.now) * 1.25);
    const drop = game.vehicles.filter((v) => {
      return !before.has(v) && v.type === 'motorcycle' && Math.random() < dropChance;
    });

    if (drop.length) {
      game.vehicles = game.vehicles.filter((v) => !drop.includes(v));
    }
  };
}
