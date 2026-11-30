import { halloween, noel, paques, poissonAvril, premierMai, saintValentin, type CreerScene } from "./scenes1";
import { armistice, election, electionForce, feteMusique, grandeChasse, quatorzeJuillet } from "./scenes2";

export type { Ctx, Scene } from "./scenes1";
export { plafonner } from "./outils";

/** Une atmosphère par thème de fond (mêmes clés que html[data-theme]). */
export const SCENES: Record<string, CreerScene> = {
  noel,
  halloween,
  saint_valentin: saintValentin,
  poisson_avril: poissonAvril,
  paques,
  premier_mai: premierMai,
  fete_musique: feteMusique,
  quatorze_juillet: quatorzeJuillet,
  armistice,
  grande_chasse: grandeChasse,
  election,
  election_force: electionForce,
};
