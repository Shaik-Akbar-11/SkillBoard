export const REQUEST_AREAS = [
  { value: 'INFRASTRUCTURE', label: 'Infrastructure', short: 'Infrastructure', tone: 'infra' },
  { value: 'SUBJECT', label: 'Subject / Academics', short: 'Subject', tone: 'subject' },
  { value: 'PLACEMENTS', label: 'Placements', short: 'Placements', tone: 'placements' },
  { value: 'PROFILE', label: 'Profile / Data', short: 'Profile', tone: 'profile' },
  { value: 'TECHNICAL', label: 'Technical / SkillKrama', short: 'Technical', tone: 'technical' },
  { value: 'GENERAL', label: 'General', short: 'General', tone: 'general' },
];

const AREA_MAP = Object.fromEntries(REQUEST_AREAS.map(a => [a.value, a]));

export function getRequestArea(value) {
  const key = String(value || 'GENERAL').trim().toUpperCase();
  return AREA_MAP[key] || AREA_MAP.GENERAL;
}
