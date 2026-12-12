import type { EmployeeBankRecord } from '../../src/types';

export interface DuplicateMatch {
  existing: EmployeeBankRecord;
  reason: string;
}

export function normalizePhoneKey(phone?: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  // Compare last 10 digits so "+91 70458-78466", "917045878466", and "7045878466" all match
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function normalizeEmailKey(email?: string): string {
  const e = String(email || '').trim().toLowerCase();
  if (!e || !e.includes('@')) return '';
  return e;
}

export function normalizeNameKey(name?: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(?:dr|mr|mrs|ms|miss|prof)\b\.?\s*/gi, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findDuplicateEmployeeBankRecord(
  candidate: Partial<EmployeeBankRecord>,
  existingRecords: EmployeeBankRecord[]
): DuplicateMatch | null {
  const cPhone = normalizePhoneKey(candidate.phone);
  const cEmail = normalizeEmailKey(candidate.email);
  const cName = normalizeNameKey(candidate.name);
  const cCompany = String(candidate.previousCompany || '').trim().toLowerCase();
  const cPos = String(candidate.position || '').trim().toLowerCase();
  const cWords = cName ? cName.split(' ').filter(Boolean) : [];

  for (const existing of existingRecords) {
    const ePhone = normalizePhoneKey(existing.phone);
    const eEmail = normalizeEmailKey(existing.email);
    const eName = normalizeNameKey(existing.name);
    const eCompany = String(existing.previousCompany || '').trim().toLowerCase();
    const ePos = String(existing.position || '').trim().toLowerCase();

    const matchedBy: string[] = [];

    if (cPhone && ePhone && cPhone === ePhone) {
      matchedBy.push(`phone (${existing.phone})`);
    }
    if (cEmail && eEmail && cEmail === eEmail) {
      matchedBy.push(`email (${existing.email})`);
    }
    if (cName && eName && cName === eName) {
      // Exact full name (2+ words) OR same 1-word name with matching company/position
      if (cWords.length >= 2 || (cCompany && eCompany && cCompany === eCompany) || (cPos && ePos && cPos === ePos)) {
        matchedBy.push(`name (${existing.name})`);
      }
    }

    if (matchedBy.length > 0) {
      return {
        existing,
        reason: matchedBy.join(' & ')
      };
    }
  }

  return null;
}
