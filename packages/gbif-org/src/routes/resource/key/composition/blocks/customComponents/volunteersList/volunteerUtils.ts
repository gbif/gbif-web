export type Badge = { title?: string | null; year?: number | null };

/**
 * Years of the badges that count for a list: the badge title must match the configured badge type
 * (case insensitive) and the year must be within the last `maxAgeYears` completed years, not counting
 * the current year (3 in 2027 gives 2024, 2025 and 2026). Newest year first, without duplicates.
 * Without `maxAgeYears` every year counts.
 */
// How many years of badges a list shows unless the block sets badgeMaxAgeYears (the issue asks for the last 3).
export const DEFAULT_BADGE_YEARS = 3;

export function getBadgeYears({
  badges,
  badgeType,
  maxAgeYears,
  currentYear = new Date().getFullYear(),
}: {
  badges?: (Badge | null)[] | null;
  badgeType?: string | null;
  maxAgeYears?: number | null;
  currentYear?: number;
}): number[] {
  const type = badgeType?.trim().toLowerCase();
  if (!type) return [];
  const years = (badges ?? [])
    .filter((b): b is Badge => !!b && typeof b.year === 'number')
    .filter((b) => b.title?.trim().toLowerCase() === type)
    .map((b) => b.year as number)
    .filter(
      (year) => maxAgeYears == null || (year >= currentYear - maxAgeYears && year < currentYear)
    );
  return [...new Set(years)].sort((a, b) => b - a);
}

// Contentful settings are free-form JSON, so numbers and booleans may arrive as strings.
export function parsePositiveInt(value: unknown): number | undefined {
  const n = typeof value === 'string' ? parseInt(value, 10) : value;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : undefined;
}

export function parseBoolean(value: unknown): boolean {
  return value === true || (typeof value === 'string' && value.trim().toLowerCase() === 'true');
}

// Same rule as the API: no end date, or an end date of today or later, means the term is active.
export function isActiveTerm(
  term?: { end?: string | null } | null,
  now: Date = new Date()
): boolean {
  const end = term?.end;
  if (!end) return true;
  return String(end).slice(0, 10) >= now.toISOString().slice(0, 10);
}

export const LEGACY_VOLUNTEER_ROLES: Record<string, string | undefined> = {
  translatorsList: 'TRANSLATOR',
  ambassadorsList: 'AMBASSADOR',
  mentorsList: 'MENTOR',
};

// Block settings win over the legacy default role, but an empty or null role in the settings does not.
export function resolveVolunteerSettings<T extends Record<string, unknown>>(
  componentType: string,
  settings?: T | null
): Omit<T, 'role'> & { role?: string } {
  const role = typeof settings?.role === 'string' ? settings.role.trim() : '';
  return { ...settings, role: role || LEGACY_VOLUNTEER_ROLES[componentType] } as Omit<T, 'role'> & {
    role?: string;
  };
}

// Badge titles are role codes (TRANSLATOR, MENTOR, ...), so unless the block says otherwise
// the badges that count are the ones of the listed role.
export function getEffectiveBadgeType(settings?: { role?: unknown; badgeType?: unknown } | null) {
  const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
  return text(settings?.badgeType) || text(settings?.role) || undefined;
}

// The roles the API lists as volunteers (the DirectoryVolunteerRoleType enum). Anything else is rejected by the API.
export const VOLUNTEER_ROLES = [
  'AMBASSADOR',
  'MENTOR',
  'TRAINER',
  'TRANSLATOR',
  'REVIEWER',
  'GRSCICOLL_EDITOR',
];

export function isVolunteerRole(role?: string | null): role is string {
  return !!role && VOLUNTEER_ROLES.includes(role);
}
