export const MAX_AUTOCOMPLETE_CHOICES = 25;

/**
 * Fuseaux horaires courants affichés en priorité quand la saisie est vide ou à
 * pertinence égale. Certains alias comme `UTC` ou `America/Montreal` ne sont
 * pas toujours renvoyés par `Intl.supportedValuesOf("timeZone")`, d'où leur
 * inclusion explicite après vérification par `Intl.DateTimeFormat`.
 */
export const COMMON_TIMEZONES: readonly string[] = [
  "Europe/Paris",
  "Europe/London",
  "Europe/Brussels",
  "Europe/Zurich",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Rome",
  "America/Montreal",
  "America/Toronto",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Africa/Casablanca",
  "Asia/Dubai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

const COMMON_SET = new Set<string>(COMMON_TIMEZONES);

let cachedTimezones: readonly string[] | null = null;

function isSupportedTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Renvoie la liste complète et mise en cache des fuseaux IANA supportés, en
 * fusionnant les fuseaux courants (y compris `UTC` / `America/Montreal`) et
 * `Intl.supportedValuesOf("timeZone")` sans doublons.
 */
export function getAllTimezones(): readonly string[] {
  if (cachedTimezones) {
    return cachedTimezones;
  }

  const seen = new Set<string>();
  const result: string[] = [];

  for (const tz of COMMON_TIMEZONES) {
    if (!seen.has(tz) && isSupportedTimezone(tz)) {
      seen.add(tz);
      result.push(tz);
    }
  }

  for (const tz of Intl.supportedValuesOf("timeZone")) {
    if (!seen.has(tz)) {
      seen.add(tz);
      result.push(tz);
    }
  }

  cachedTimezones = result;
  return cachedTimezones;
}

/**
 * Filtre et classe les fuseaux IANA pour l'autocomplétion Discord (max 25).
 * Priorise les fuseaux courants quand la saisie est vide, puis les
 * correspondances exactes, par préfixe complet, par préfixe de ville/segment
 * et enfin par sous-chaîne.
 */
export function filterTimezones(rawQuery: string, limit: number = MAX_AUTOCOMPLETE_CHOICES): string[] {
  const max = Math.max(0, Math.min(limit, MAX_AUTOCOMPLETE_CHOICES));
  if (max === 0) {
    return [];
  }

  const all = getAllTimezones();
  const query = rawQuery.trim().toLowerCase();

  if (query === "") {
    return all.slice(0, max);
  }

  const normalized = query.replace(/\s+/g, "_");

  const exact: string[] = [];
  const prefix: string[] = [];
  const cityPrefix: string[] = [];
  const substring: string[] = [];

  for (const tz of all) {
    const lower = tz.toLowerCase();

    if (lower === normalized) {
      exact.push(tz);
      continue;
    }

    if (lower.startsWith(normalized)) {
      prefix.push(tz);
      continue;
    }

    const segments = lower.split("/");
    const matchesCityPrefix = segments.slice(1).some(
      (segment) => segment.startsWith(normalized) || segment.split("_").some((part) => part.startsWith(normalized))
    );

    if (matchesCityPrefix) {
      cityPrefix.push(tz);
      continue;
    }

    if (lower.includes(normalized)) {
      substring.push(tz);
    }
  }

  const byCommonFirst = (a: string, b: string): number => {
    const aCommon = COMMON_SET.has(a) ? 0 : 1;
    const bCommon = COMMON_SET.has(b) ? 0 : 1;
    return aCommon - bCommon;
  };

  exact.sort(byCommonFirst);
  prefix.sort(byCommonFirst);
  cityPrefix.sort(byCommonFirst);
  substring.sort(byCommonFirst);

  return [...exact, ...prefix, ...cityPrefix, ...substring].slice(0, max);
}
