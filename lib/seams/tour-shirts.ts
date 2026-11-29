const garment = /\b(?:t[- ]?shirts?|tees?)\b/i;
const event = /\b(?:tour|concert|festival|lollapalooza|woodstock|monsters of rock|lilith fair)\b/i;
const period = /\b(?:19[89]\d|(?:19)?[89]0[’']?s)\b/i;
const reproduction = /\b(?:reprints?|repro(?:s|ductions?)?|reissued?|replicas?|bootlegs?|remakes?|newly printed|vintage[- ]style|inspired by|tour[- ]inspired|tribute shirt|print on demand)\b/i;
const modernProduction = /\bmodern[-\s‐‑–]+made\b/i;
const deniedReproduction = /\b(?:not\s+(?:an?\s+)?|no\s+|never\s+an?\s+)(?:reprints?|repro(?:ductions?)?|reissues?|replicas?|bootlegs?|remakes?)\b/gi;

export function hasModernTourProductionClaim(description: string) {
  return modernProduction.test(description);
}

export function isPeriodTourShirt(title: string, description = "") {
  if (!garment.test(title) || !event.test(title) || !period.test(title)) return false;
  const claims = `${title} ${description}`.replace(deniedReproduction, "");
  if (reproduction.test(claims) || hasModernTourProductionClaim(claims) || /\b20(?:0\d|1\d|2\d)\b/.test(title)) return false;
  if (/\bretro\b/i.test(title) && !/\b(?:original|single[- ]stitch|vintage)\b/i.test(title)) return false;
  // The Rising tour began in 2002, despite occasional 1990s seller descriptions.
  return !(/\bspringsteen\b/i.test(title) && /\bthe rising\b/i.test(title));
}
