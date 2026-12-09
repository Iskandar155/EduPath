// Presentation only: no inferred eligibility or assumed semester conversion.
import { QUALIFICATION_ROUTES } from '../shared/qualificationRoutes.js';
export const admissionPortals = {
  UiTM: 'https://pengambilan.uitm.edu.my/', UPSI: 'https://kemasukan.upsi.edu.my/',
  UTHM: 'https://study.uthm.edu.my/', UTM: 'https://admission.utm.my/'
};
export function officialRequirementLink(value, provider) {
  const domains = { UiTM: 'uitm.edu.my', UPSI: 'upsi.edu.my', UTHM: 'uthm.edu.my', UTM: 'utm.my', KPM: 'moe.gov.my' };
  try {
    const url = new URL(value), allowed = [domains[provider], ...(provider === 'KPM' ? ['mpm.edu.my'] : [])].filter(Boolean);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      allowed.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain)) ? url.href : undefined;
  } catch { return undefined; }
}
export function durationInYears(course) {
  const value = course?.facts?.duration;
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replace(/(\d+)\s*(?:½|(?:and\s+)?1\/2)/gi, (_, n) => String(Number(n) + 0.5));
  const match = normalized.match(/^(\d+(?:\.\d+)?)(?:\s*(?:[-–]|to)\s*(\d+(?:\.\d+)?))?\s*(?:years?|tahun)(?:\s*(?:\(\d+\s*semesters?\)|\/\s*\d+\s*semesters?))?\s*$/i);
  if (!match || Number(match[1]) <= 0 || (match[2] && Number(match[2]) < Number(match[1]))) return null;
  return match[2] ? `${Number(match[1])}–${Number(match[2])}` : String(Number(match[1]));
}
// Catalogue durations are not always expressed in years. Retain the recorded
// unit instead of turning a valid semester/month duration into "Not available".
export function programmeDuration(course, t = (bm, en) => en) {
  const value=course?.facts?.duration;
  if(typeof value!=='string'||!value.trim())return null;
  const years=durationInYears(course);
  if(years)return `${years} ${t('Tahun',Number(years)===1?'Year':'Years')}`;
  return value.trim();
}
export function programmeRequirements(course) {
  return [...new Set([...QUALIFICATION_ROUTES,...(course?.requirements||[]).map(r=>r.qualificationRoute)])].map(route => ({ route,
    requirements: (course?.requirements || []).filter(r => r.qualificationRoute === route &&
      (r.offeringId == null || r.offeringId === course.id))
  })).filter(group => group.requirements.length);
}
