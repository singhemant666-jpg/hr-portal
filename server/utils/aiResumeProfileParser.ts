import { extractTextFromBuffer } from './resumeExtractor';
import { buildLearnedPromptBlock, applyLearnedCorrections, selfAuditAndAutoFix } from './aiLearningMemory';
import type { FullResumeDetails } from './resumePdfGenerator';

export interface ParsedResumeProfile {
  name: string;
  email: string;
  phone: string;
  dob: string;
  city: string;
  address: string;
  positionApplied: string;
  department: string;
  qualification: string;
  license: string;
  experienceYears: number | '';
  employer: string;
  skills: string[];
  noticePeriod: string;
  currentSalary: number | '';
  expectedSalary: number | '';
  notes: string;
  fullDetails?: FullResumeDetails;
}

export function inferDepartmentFromRole(role: string): string {
  const r = (role || '').toLowerCase();
  if (r.includes('physio') || r.includes('pilates') || r.includes('wellness') || r.includes('rehab')) {
    return 'Physiotherapy & Rehabilitation';
  }
  if (r.includes('doctor') || r.includes('physician') || r.includes('clinical director') || r.includes('mbbs') || /\bmd\b/.test(r)) {
    return 'Clinical Medicine & Pain Management';
  }
  if (r.includes('front desk') || r.includes('reception') || r.includes('coordinator') || r.includes('patient relations') || r.includes('reservation') || r.includes('guest service') || r.includes('hospitality') || r.includes('customer care') || r.includes('hostess')) {
    return 'Front Desk & Patient Relations';
  }
  if (r.includes('account') || r.includes('finance') || r.includes('billing') || /\bca\b/.test(r) || r.includes('tally')) {
    return 'Finance & Accounts';
  }
  if (r.includes('sales') || r.includes('business dev') || r.includes('marketing') || r.includes('tele caller') || r.includes('telecaller') || r.includes('client servicing')) {
    return 'Sales & Marketing';
  }
  if (r.includes('developer') || r.includes('software') || r.includes('engineer') || /\bit\b/.test(r) || r.includes('.net') || r.includes('full stack') || r.includes('flutter') || r.includes('mern') || r.includes('react') || r.includes('node')) {
    return 'IT & Software';
  }
  return 'Clinic Operations & Administration';
}

function inferRoleFallback(textLower: string): string {
  if (textLower.includes('senior physiotherapist') || textLower.includes('senior physical therapist')) return 'Senior Treating Physiotherapist';
  if (textLower.includes('physiotherap') || textLower.includes('physical therap') || textLower.includes('bpth') || /\bbpt\b/.test(textLower) || /\bmpt\b/.test(textLower) || /\bdpt\b/.test(textLower)) return 'Treating Physiotherapist';
  if (textLower.includes('clinical director') || textLower.includes('medical director')) return 'Clinical Director';
  if (textLower.includes('consulting doctor') || textLower.includes('mbbs') || /\bmd\b/.test(textLower) || textLower.includes('pain physician')) return 'Consulting Doctor';
  if (textLower.includes('full stack') || textLower.includes('mern') || textLower.includes('flutter') || textLower.includes('.net') || textLower.includes('software developer') || textLower.includes('software engineer')) return 'Full Stack Developer';
  if (textLower.includes('front desk') || textLower.includes('receptionist') || textLower.includes('patient coordinator') || textLower.includes('reservation executive') || textLower.includes('customer care') || textLower.includes('hostess') || textLower.includes('guest service')) return 'Front Desk Executive';
  if (textLower.includes('accountant') || textLower.includes('tally') || textLower.includes('gst') || textLower.includes('b.m.s') || textLower.includes('chartered accountant')) return 'Accountant';
  if (textLower.includes('marketing')) return 'Marketing Manager';
  if (textLower.includes('sales') || textLower.includes('business development') || textLower.includes('tele caller') || textLower.includes('telecaller')) return 'Sales Executive';
  if (textLower.includes('floor manager') || textLower.includes('clinic manager') || textLower.includes('operations manager')) return 'Floor Manager';
  if (textLower.includes('pilates')) return 'Pilates Instructor';
  if (textLower.includes('wellness')) return 'Wellness Therapist';
  if (textLower.includes('b.com') || textLower.includes('m.com')) return 'Accountant';
  return 'Treating Physiotherapist';
}

function normalizeNameSpacing(rawName: string): string {
  let trimmed = (rawName || '').trim();
  // Collapse spaced-out OCR headers like "T H E O   B A I L E Y"
  if (/^(?:[A-Za-z]\s+){3,}[A-Za-z]/.test(trimmed)) {
    trimmed = trimmed
      .split(/\s{2,}/)
      .map(word => word.replace(/\s+/g, ''))
      .join(' ')
      .replace(/\b\w+/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  }
  // Convert ALL-CAPS names (e.g. "DR. ARYAN SHETTY (PT)" or "SHASHI KUMARI") to Title Case
  if (trimmed === trimmed.toUpperCase() && /[A-Z]{3,}/.test(trimmed)) {
    trimmed = trimmed.toLowerCase().replace(/\b\w+/g, w => w.charAt(0).toUpperCase() + w.slice(1));
  }
  // Strip trailing degree/credential suffixes in commas or parentheses (e.g. "Dr. Aryan Shetty (PT)", "Dr. Priya Patel, M.P.T.")
  trimmed = trimmed
    .replace(/\s*\((?:PT|BPT|MPT|BPTh|DPT|MBBS|MD|MS|Physio|Physiotherapist)\)\s*$/i, '')
    .replace(/,\s*(?:B\.?P\.?T\.?(?:h)?|M\.?P\.?T\.?|D\.?P\.?T\.?|M\.?B\.?B\.?S\.?|M\.?D\.?|M\.?S\.?|B\.?Com|M\.?Com|B\.?M\.?S\.?|BBA|MBA).*$/i, '')
    .trim();
  return trimmed;
}

function extractBestPhone(rawText: string): string {
  // Prefer explicit Call / Mobile / Phone labels over WhatsApp when dual numbers exist
  const labeled = rawText.match(/(?:call|mobile|mob|phone|tel|contact)\s*[:\-]+\s*(\+?\d[\d\s\-]{8,14}\d)/i);
  if (labeled && labeled[1].replace(/\D/g, '').length >= 10) {
    return labeled[1].trim();
  }
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}/);
  return phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 8 ? phoneMatch[0].trim() : '';
}

function extractExperienceFallback(rawText: string): number | '' {
  const yrMatch = rawText.match(/(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*(?:clinical|work|professional|relevant|post-qualification)?\s*(?:experience)?/i);
  if (yrMatch) return Number(yrMatch[1]);
  const moMatch = rawText.match(/(?:period of|experience[:\s\-]+|for\s+)?(\d{1,2})\s*months?\s*(?:of)?\s*(?:work|clinical|internship|relevant)?\s*(?:experience)?/i);
  if (moMatch) {
    const months = Number(moMatch[1]);
    if (months > 0 && months <= 60) {
      return Math.round((months / 12) * 10) / 10;
    }
  }
  return '';
}

function normalizeDob(rawDob: string): string {
  const s = (rawDob || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    return `${year}-${month}-${day}`;
  }
  return '';
}

function normalizeNoticePeriod(rawNotice: string): string {
  const s = (rawNotice || '').trim();
  if (!s) return '';
  if (/immediate/i.test(s)) return 'Immediate';
  const months = s.match(/(\d+)\s*months?/i);
  if (months) return `${Number(months[1]) * 30} days`;
  return s;
}

function getMimeTypeForResume(filename: string): string | null {
  const ext = (filename || '').toLowerCase().split('.').pop() || '';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return null;
}

function buildResumeSystemPrompt(currentMonthYear: string): string {
  return `You are a highly trained HR Resume Extraction AI for My Pain Clinic Global (MPC), Mumbai.
You have been trained on real-world Indian and international resume templates across healthcare, clinical, IT/software, operations, front office, finance, and sales/marketing domains.
Today's date is ${currentMonthYear}.

FORMATS YOU MUST HANDLE ACCURATELY:
1. Indian Clinical / Physiotherapy Resumes:
   - Headers often include degree suffixes like "Dr. Priya Patel, M.P.T." -> extract name as "Dr. Priya Patel" and qualification as "M.P.T.".
   - Look for registrations: IAP / MIAP, OTPT, State Therapy Council, MMC, NMC, BLS/ACLS.
   - Recognize modalities & techniques: Maitland, Mulligan, McKenzie, Cyriax, NDT, Dry Needling, Cupping Therapy, Kinesio Taping, IFT, TENS, US, SWD, ACL/TKA/THA rehab.
   - Freshers with only a 6-month Compulsory Rotating Internship -> experienceYears = 0.5 (or 0 if student still studying).
2. Indian Non-Clinical / Hybrid Resumes:
   - Often list Notice Period, Current CTC, Expected CTC (e.g., "Notice Period: 1 Month" -> "30 days", "Current CTC: ₹3.6 LPA" -> 30000, "Expected CTC: ₹4.8 LPA" -> 40000; if "Negotiable", leave null).
   - Often have a "PERSONAL DETAILS" / "PROFILE" block with "Date of Birth: DD/MM/YYYY" (convert to YYYY-MM-DD) and "Permanent Address".
3. Accurate Work Experience Calculation (CRITICAL):
   - Today's date is ${currentMonthYear}. Treat "Present", "Till Date", "TILL DATE", "Currently working", "Current" as ${currentMonthYear}.
   - Calculate "experienceYears" strictly from PROFESSIONAL EXPERIENCE / WORK HISTORY date ranges (merge overlapping ranges so concurrent jobs or overlapping internships are NOT double-counted; divide total unique months by 12, rounded to 1 decimal) OR from an explicitly stated total work experience in the Summary/Profile.
   - Recognize fractional durations written in months: e.g. "10 months" -> 0.8, "6 months" -> 0.5, "4 months" -> 0.3, "8 months" -> 0.7. Sum multiple short stints. Exclude short non-work classroom trainings if listed separately.
   - NEVER count EDUCATION / COLLEGE / SCHOOL date ranges (e.g. "B.E. 2020 - 2023", "BSc.IT 2023 - 2026", "T.Y.B.Com 2019") as work experience!
   - If a candidate is a fresher with only a 2-month internship, return 0.2. If no work history and no stated experience exist, return 0.
4. Dual Contacts, Degrees & Name Normalization:
   - Strip trailing credentials in commas or parentheses from name (e.g. "Dr. ARYAN SHETTY (PT)" -> "Dr. Aryan Shetty", "Rafat Zehra Naqvi (PT)" -> "Rafat Zehra Naqvi").
   - When dual numbers exist ("Call: 9325603406" and "whatsapp: 8446426733"), always put the primary "Call:" mobile number in "phone".
   - Recognize Indian degrees: BPTh, BPT, MPT, B.E., B.Sc, BSc.IT, B.M.S., B.Com Honors, T.Y.B.Com, M.Com, ECCED, HSC, SSC.
   - Preserve exact emails verbatim and never invent missing emails, phones, or employers.
   - Normalize spaced-out OCR names like "T H E O  B A I L E Y" -> "Theo Bailey".

CATALOG ROLES:
[Treating Physiotherapist, Senior Treating Physiotherapist, Consulting Doctor, Senior Consulting Doctor, Clinical Director, Floor Manager, Front Desk Executive, Sales Executive, Marketing Manager, Accountant, Wellness Therapist, Pilates Instructor, Full Stack Developer]

DEPARTMENTS:
[Physiotherapy & Rehabilitation, Clinical Medicine & Pain Management, Front Desk & Patient Relations, Finance & Accounts, Sales & Marketing, IT & Software, Clinic Operations & Administration]

${buildLearnedPromptBlock()}`;
}

const MONTH_INDEX_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11
};

function parseMonthToken(raw: string, isEnd: boolean): number | null {
  const s = (raw || '').trim().toLowerCase().replace(/(\d+)(st|nd|rd|th)\b/g, '$1').replace(/[,]+/g, ' ').replace(/\s+/g, ' ');
  if (!s) return null;

  const now = new Date();
  const nowMonth = now.getFullYear() * 12 + now.getMonth();
  if (/^(present|current|currently working|till date|to date|now|ongoing)$/.test(s)) {
    return nowMonth;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const month = Number(dmy[2]) - 1;
    const year = Number(dmy[3]);
    if (year >= 1980 && year <= now.getFullYear() + 1 && month >= 0 && month <= 11) {
      return year * 12 + month;
    }
  }

  // MM/YYYY or MM-YYYY
  const my = s.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (my) {
    const month = Number(my[1]) - 1;
    const year = Number(my[2]);
    if (year >= 1980 && year <= now.getFullYear() + 1 && month >= 0 && month <= 11) {
      return year * 12 + month;
    }
  }

  // Month YYYY (e.g. "Aug 2024", "May 2026", "10 Sept 2026")
  const named = s.match(/(?:^|\s)([a-z]{3,9})\s+(\d{4})$/);
  if (named && MONTH_INDEX_MAP[named[1]] !== undefined) {
    const year = Number(named[2]);
    if (year >= 1980 && year <= now.getFullYear() + 1) {
      return year * 12 + MONTH_INDEX_MAP[named[1]];
    }
  }

  // Year only (e.g. "2016")
  const yrOnly = s.match(/^(\d{4})$/);
  if (yrOnly) {
    const year = Number(yrOnly[1]);
    if (year >= 1980 && year <= now.getFullYear() + 1) {
      return year * 12 + (isEnd && year === now.getFullYear() ? now.getMonth() : 0);
    }
  }

  return null;
}

function computeExperienceYearsFromHistory(workHistory: any): number | null {
  if (!Array.isArray(workHistory) || workHistory.length === 0) return null;

  const intervals: Array<[number, number]> = [];
  let undatedMonths = 0;

  for (const job of workHistory) {
    if (!job || typeof job !== 'object') continue;
    const startVal = parseMonthToken(String(job.start || ''), false);
    const endVal = parseMonthToken(String(job.end || ''), true);

    if (startVal !== null && endVal !== null && endVal >= startVal) {
      // Single-month/year same-month entry with explicit duration (e.g. "8 months" in 2017)
      if (endVal === startVal) {
        const durText = String(job.durationText || '');
        const mo = durText.match(/(\d+(?:\.\d+)?)\s*months?/i);
        const yr = durText.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i);
        if (mo) intervals.push([startVal, startVal + Number(mo[1])]);
        else if (yr) intervals.push([startVal, startVal + Math.round(Number(yr[1]) * 12)]);
        else intervals.push([startVal, startVal + 1]);
      } else {
        intervals.push([startVal, endVal]);
      }
      continue;
    }

    const durText = String(job.durationText || '');
    const yrMatch = durText.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i);
    const moMatch = durText.match(/(\d+(?:\.\d+)?)\s*months?/i);
    if (yrMatch) undatedMonths += Math.round(Number(yrMatch[1]) * 12);
    else if (moMatch) undatedMonths += Number(moMatch[1]);
    else if (/^\d{4}$/.test(String(job.end || '').trim()) && !job.start) {
      // Single year like "2024" with no start -> assume 12 months
      undatedMonths += 12;
    }
  }

  if (intervals.length === 0 && undatedMonths === 0) return null;

  // Merge overlapping intervals so concurrent roles/internships are never double-counted
  intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of intervals) {
    if (merged.length === 0 || s > merged[merged.length - 1][1]) {
      merged.push([s, e]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    }
  }

  const intervalMonths = merged.reduce((sum, [s, e]) => sum + (e - s), 0);
  const totalMonths = intervalMonths + undatedMonths;
  if (totalMonths <= 0) return null;
  return Math.round((totalMonths / 12) * 10) / 10;
}

function extractRecentCompanies(workHistory: any, fallbackEmployer: string): string {
  const seen = new Set<string>();
  const companies: string[] = [];

  const addCompany = (raw: string) => {
    const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!cleaned || cleaned.length < 2) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    companies.push(cleaned);
  };

  if (Array.isArray(workHistory)) {
    for (const job of workHistory) {
      if (job && typeof job === 'object' && job.company) {
        addCompany(String(job.company));
        if (companies.length >= 3) break;
      }
    }
  }

  if (companies.length < 3 && fallbackEmployer) {
    // Only split on bullet/pipe/semicolon (not comma, because company names often include ", Mumbai" or ", Pune")
    for (const part of String(fallbackEmployer).split(/[;|•]+/)) {
      addCompany(part);
      if (companies.length >= 3) break;
    }
  }

  return companies.slice(0, 3).join(' • ');
}

function mapParsedJsonToProfile(parsed: any, fallback: ParsedResumeProfile): ParsedResumeProfile {
  const pos = typeof parsed.positionApplied === 'string' && parsed.positionApplied.trim()
    ? parsed.positionApplied.trim()
    : fallback.positionApplied;
  const dept = typeof parsed.department === 'string' && parsed.department.trim()
    ? parsed.department.trim()
    : inferDepartmentFromRole(pos);

  const computedExp = computeExperienceYearsFromHistory(parsed.workHistory);
  const llmExp = parsed.experienceYears !== null && parsed.experienceYears !== undefined && !isNaN(Number(parsed.experienceYears))
    ? Number(parsed.experienceYears)
    : fallback.experienceYears;

  const learned = applyLearnedCorrections({
    name: normalizeNameSpacing(typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : fallback.name),
    positionApplied: pos,
    department: dept
  });

  const audit = selfAuditAndAutoFix(
    {
      name: learned.name,
      email: typeof parsed.email === 'string' && parsed.email.trim() ? parsed.email.trim() : fallback.email,
      phone: typeof parsed.phone === 'string' && parsed.phone.trim() ? parsed.phone.trim() : fallback.phone,
      position: learned.positionApplied,
      department: learned.department,
      previousCompany: extractRecentCompanies(parsed.workHistory, typeof parsed.employer === 'string' ? parsed.employer.trim() : ''),
      yearsOfExperience: computedExp !== null ? computedExp : llmExp,
      notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : ''
    },
    inferDepartmentFromRole
  );

  return {
    name: audit.fixed.name,
    email: audit.fixed.email,
    phone: audit.fixed.phone,
    dob: normalizeDob(typeof parsed.dob === 'string' && parsed.dob.trim() ? parsed.dob : fallback.dob),
    city: typeof parsed.city === 'string' ? parsed.city.trim() : '',
    address: typeof parsed.address === 'string' ? parsed.address.trim() : '',
    positionApplied: audit.fixed.position,
    department: audit.fixed.department,
    qualification: typeof parsed.qualification === 'string' ? parsed.qualification.trim() : '',
    license: typeof parsed.license === 'string' ? parsed.license.trim() : '',
    experienceYears: audit.fixed.yearsOfExperience,
    employer: audit.fixed.previousCompany,
    skills: Array.isArray(parsed.skills) ? parsed.skills.map((s: any) => String(s).trim()).filter(Boolean) : [],
    noticePeriod: normalizeNoticePeriod(typeof parsed.noticePeriod === 'string' ? parsed.noticePeriod : ''),
    currentSalary: parsed.currentSalary !== null && parsed.currentSalary !== undefined && !isNaN(Number(parsed.currentSalary)) && Number(parsed.currentSalary) > 0
      ? Number(parsed.currentSalary)
      : '',
    expectedSalary: parsed.expectedSalary !== null && parsed.expectedSalary !== undefined && !isNaN(Number(parsed.expectedSalary)) && Number(parsed.expectedSalary) > 0
      ? Number(parsed.expectedSalary)
      : '',
    notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : '',
    fullDetails: parsed.fullDetails && typeof parsed.fullDetails === 'object' ? parsed.fullDetails : undefined
  };
}

function buildEmptyProfileFallback(filename: string): ParsedResumeProfile {
  return {
    name: filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim(),
    email: '',
    phone: '',
    dob: '',
    city: '',
    address: '',
    positionApplied: 'Treating Physiotherapist',
    department: 'Physiotherapy & Rehabilitation',
    qualification: '',
    license: '',
    experienceYears: '',
    employer: '',
    skills: [],
    noticePeriod: '',
    currentSalary: '',
    expectedSalary: '',
    notes: ''
  };
}

async function callOpenRouterVisionParser(
  pages: Array<{ buffer: Buffer; filename: string }>,
  systemPrompt: string,
  userPrompt: string
): Promise<{ engine: string; extracted: ParsedResumeProfile } | null> {
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const openRouterModel = process.env.OPENROUTER_MODEL?.trim() || 'google/gemini-3.7-flash';
  const totalBytes = pages.reduce((sum, p) => sum + p.buffer.length, 0);
  if (!openRouterKey || openRouterKey.length < 10 || totalBytes > 18 * 1024 * 1024) return null;

  const contentParts: any[] = [];
  for (const p of pages) {
    const mimeType = getMimeTypeForResume(p.filename);
    if (!mimeType) return null;
    const base64 = p.buffer.toString('base64');
    if (mimeType === 'application/pdf') {
      contentParts.push({
        type: 'file',
        file: {
          filename: p.filename,
          file_data: `data:application/pdf;base64,${base64}`
        }
      });
    } else {
      contentParts.push({
        type: 'image_url',
        image_url: {
          url: `data:${mimeType};base64,${base64}`
        }
      });
    }
  }
  contentParts.push({ type: 'text', text: userPrompt });

  try {
    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:4000',
        'X-Title': 'MPC Global HR Portal'
      },
      body: JSON.stringify({
        model: openRouterModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: contentParts }
        ],
        temperature: 0.1,
        response_format: { type: 'json_object' }
      })
    });

    if (resp.ok) {
      const data: any = await resp.json();
      const rawContent = data?.choices?.[0]?.message?.content;
      if (rawContent) {
        const cleaned = String(rawContent).replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        const extracted = mapParsedJsonToProfile(parsed, buildEmptyProfileFallback(pages[0].filename));
        return {
          engine: `OpenRouter (${openRouterModel})${pages.length > 1 ? ` · ${pages.length} pages` : ''}`,
          extracted
        };
      }
    } else {
      const errBody = await resp.text().catch(() => '');
      console.warn(`[Trained Resume Parser] OpenRouter HTTP ${resp.status}, falling back:`, errBody.slice(0, 220));
    }
  } catch (err: any) {
    console.warn('[Trained Resume Parser] OpenRouter error, falling back:', err?.message);
  }
  return null;
}

async function applySelfCorrectionPass(
  pages: Array<{ buffer: Buffer; filename: string }>,
  initial: { engine: string; extracted: ParsedResumeProfile },
  systemPrompt: string
): Promise<{ engine: string; extracted: ParsedResumeProfile }> {
  const { criticalIssues } = selfAuditAndAutoFix(
    {
      name: initial.extracted.name,
      email: initial.extracted.email,
      phone: initial.extracted.phone,
      position: initial.extracted.positionApplied,
      department: initial.extracted.department,
      previousCompany: initial.extracted.employer,
      yearsOfExperience: initial.extracted.experienceYears,
      notes: initial.extracted.notes
    },
    inferDepartmentFromRole
  );

  if (criticalIssues.length === 0) return initial;

  const repairPrompt = `SELF-CORRECTION AUDIT: Your first extraction had these potential mistakes:
${criticalIssues.map(c => `- ${c}`).join('\n')}

Re-inspect the resume carefully and fix ONLY those mistakes. Return ONLY valid JSON with:
{
  "name": "actual candidate full name from header (never a section title)",
  "phone": "primary 10-digit mobile number if visible",
  "email": "exact email without spaces",
  "employer": "up to last 3 companies/hospitals worked at",
  "workHistory": [{ "company": "", "start": "", "end": "", "durationText": "" }]
}`;

  const repaired = await callOpenRouterVisionParser(pages, systemPrompt, repairPrompt);
  if (!repaired) return initial;

  const merged: ParsedResumeProfile = {
    ...initial.extracted,
    name: repaired.extracted.name || initial.extracted.name,
    phone: repaired.extracted.phone && repaired.extracted.phone.replace(/\D/g, '').length >= 10
      ? repaired.extracted.phone
      : initial.extracted.phone,
    email: repaired.extracted.email || initial.extracted.email,
    employer: repaired.extracted.employer || initial.extracted.employer
  };

  console.log(`[Self-Train Auto-Fix] Corrected ${criticalIssues.length} issue(s) on ${pages[0]?.filename}`);
  return {
    engine: `${initial.engine} (Self-Corrected)`,
    extracted: merged
  };
}

/**
 * Web-trained multi-format AI resume parser supporting:
 * - OpenRouter Vision (google/gemini-2.5-flash) primary for PDFs & phone photos
 * - Automatic fallback to Gemini Direct -> Tesseract OCR + Groq AI
 * - Indian & International Healthcare/Clinical, IT, Front Desk, Finance, and Sales resumes
 */
export async function parseResumeWithTrainedAI(
  buffer: Buffer,
  filename: string
): Promise<{
  rawText: string;
  engine: string;
  extracted: ParsedResumeProfile;
}> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const mimeType = getMimeTypeForResume(filename);

  const currentMonthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const systemPrompt = buildResumeSystemPrompt(currentMonthYear);
  const userPrompt = `Inspect this resume file (${filename}) carefully and return ONLY valid JSON matching the exact schema:
{
  "name": "",
  "email": "",
  "phone": "",
  "dob": "YYYY-MM-DD or empty string",
  "city": "",
  "address": "",
  "positionApplied": "",
  "department": "",
  "qualification": "",
  "license": "",
  "workHistory": [
    { "company": "company/hospital/clinic name", "start": "exact start date e.g. Aug 2024 or 01/06/2021 or 2016", "end": "exact end date or Present/Till Date", "durationText": "verbatim duration e.g. 10 months" }
  ],
  "experienceYears": number or null,
  "employer": "up to last 3 companies/hospitals worked at (most recent first, comma-separated)",
  "skills": [],
  "noticePeriod": "",
  "currentSalary": number or null,
  "expectedSalary": number or null,
  "notes": "2-sentence HR Short Profile Summary",
  "fullDetails": {
    "objective": "verbatim career objective/summary",
    "personalDetails": { "dob": "", "address": "", "gender": "", "maritalStatus": "" },
    "education": [{ "degree": "", "institution": "", "year": "", "score": "" }],
    "experience": [{ "company": "", "role": "", "start": "", "end": "", "duration": "", "bullets": ["every bullet point"] }],
    "internships": [{ "organization": "", "role": "", "duration": "", "bullets": ["every bullet point"] }],
    "skillsCategories": [{ "category": "category name", "items": ["skill 1", "skill 2"] }],
    "achievements": ["every award/rank"],
    "certifications": ["every certification/workshop"],
    "researchProjects": ["dissertation/research details"],
    "languages": ["English", "Hindi"],
    "handwrittenNotes": ["any handwritten notes written on physical resume margins"]
  }
}`;

  // 1. Try OpenRouter Vision (prepaid, google/gemini-3.7-flash) + autonomous self-correction pass
  const openRouterOut = await callOpenRouterVisionParser([{ buffer, filename }], systemPrompt, userPrompt);
  if (openRouterOut) {
    const finalOut = await applySelfCorrectionPass([{ buffer, filename }], openRouterOut, systemPrompt);
    return {
      rawText: finalOut.extracted.notes || '',
      engine: finalOut.engine,
      extracted: finalOut.extracted
    };
  }

  // 2. Fallback: Gemini Direct multimodal parsing
  if (geminiKey && geminiKey.length > 10 && mimeType && buffer.length <= 18 * 1024 * 1024) {
    try {

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: buffer.toString('base64')
                  }
                },
                { text: userPrompt }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json'
          }
        })
      });

      if (resp.ok) {
        const data: any = await resp.json();
        const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (content) {
          const parsed = JSON.parse(content);
          const fallback: ParsedResumeProfile = {
            name: filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim(),
            email: '',
            phone: '',
            dob: '',
            city: '',
            address: '',
            positionApplied: 'Treating Physiotherapist',
            department: 'Physiotherapy & Rehabilitation',
            qualification: '',
            license: '',
            experienceYears: '',
            employer: '',
            skills: [],
            noticePeriod: '',
            currentSalary: '',
            expectedSalary: '',
            notes: ''
          };
          const extracted = mapParsedJsonToProfile(parsed, fallback);
          return {
            rawText: extracted.notes || '',
            engine: `Gemini Vision (${geminiModel})`,
            extracted
          };
        }
      } else {
        const errBody = await resp.text().catch(() => '');
        console.warn(`[Trained Resume Parser] Gemini returned HTTP ${resp.status}, falling back to Groq/OCR:`, errBody.slice(0, 220));
      }
    } catch (err: any) {
      console.warn('[Trained Resume Parser] Gemini error, falling back to Groq/OCR:', err?.message);
    }
  }

  // 2. Fallback: extract text (PDF / OCR) + Groq AI / regex
  const doc = await extractTextFromBuffer(buffer, filename);
  const rawText = (doc?.text || '').trim();
  return parseResumeTextWithTrainedAI(rawText, filename);
}

export async function parseMultipleResumePagesWithTrainedAI(
  pages: Array<{ buffer: Buffer; filename: string }>
): Promise<{
  rawText: string;
  engine: string;
  extracted: ParsedResumeProfile;
}> {
  if (pages.length === 1) {
    return parseResumeWithTrainedAI(pages[0].buffer, pages[0].filename);
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const totalBytes = pages.reduce((sum, p) => sum + p.buffer.length, 0);
  const validParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];

  for (const p of pages) {
    const mimeType = getMimeTypeForResume(p.filename);
    if (mimeType) {
      validParts.push({
        inlineData: {
          mimeType,
          data: p.buffer.toString('base64')
        }
      });
    }
  }

  // 1. Try OpenRouter Vision on all pages combined
  const currentMonthYearMulti = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const systemPromptMulti = buildResumeSystemPrompt(currentMonthYearMulti);
  const userPromptMulti = `These ${pages.length} images/files are ALL pages of ONE single candidate's resume (in order). Combine the information across ALL pages into one complete profile and return ONLY valid JSON matching the exact schema:
{
  "name": "",
  "email": "",
  "phone": "",
  "dob": "YYYY-MM-DD or empty string",
  "city": "",
  "address": "",
  "positionApplied": "",
  "department": "",
  "qualification": "",
  "license": "",
  "workHistory": [
    { "company": "company/hospital/clinic name", "start": "exact start date e.g. Aug 2024 or 01/06/2021 or 2016", "end": "exact end date or Present/Till Date", "durationText": "verbatim duration e.g. 10 months" }
  ],
  "experienceYears": number or null,
  "employer": "up to last 3 companies/hospitals worked at (most recent first, comma-separated)",
  "skills": [],
  "noticePeriod": "",
  "currentSalary": number or null,
  "expectedSalary": number or null,
  "notes": "2-sentence HR Short Profile Summary",
  "fullDetails": {
    "objective": "verbatim career objective/summary",
    "personalDetails": { "dob": "", "address": "", "gender": "", "maritalStatus": "" },
    "education": [{ "degree": "", "institution": "", "year": "", "score": "" }],
    "experience": [{ "company": "", "role": "", "start": "", "end": "", "duration": "", "bullets": ["every bullet point"] }],
    "internships": [{ "organization": "", "role": "", "duration": "", "bullets": ["every bullet point"] }],
    "skillsCategories": [{ "category": "category name", "items": ["skill 1", "skill 2"] }],
    "achievements": ["every award/rank"],
    "certifications": ["every certification/workshop"],
    "researchProjects": ["dissertation/research details"],
    "languages": ["English", "Hindi"],
    "handwrittenNotes": ["any handwritten notes written on physical resume margins"]
  }
}`;

  const openRouterMultiOut = await callOpenRouterVisionParser(pages, systemPromptMulti, userPromptMulti);
  if (openRouterMultiOut) {
    const finalMultiOut = await applySelfCorrectionPass(pages, openRouterMultiOut, systemPromptMulti);
    return {
      rawText: finalMultiOut.extracted.notes || '',
      engine: finalMultiOut.engine,
      extracted: finalMultiOut.extracted
    };
  }

  // 2. Fallback: Send all pages together in one single Gemini Direct Vision request
  if (geminiKey && geminiKey.length > 10 && validParts.length === pages.length && totalBytes <= 18 * 1024 * 1024) {
    try {
      const currentMonthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const systemPrompt = buildResumeSystemPrompt(currentMonthYear);
      const userPrompt = `These ${pages.length} images/files are ALL pages of ONE single candidate's resume (in order). Combine the information across ALL pages into one complete profile and return ONLY valid JSON matching the exact schema:
{
  "name": "",
  "email": "",
  "phone": "",
  "dob": "YYYY-MM-DD or empty string",
  "city": "",
  "address": "",
  "positionApplied": "",
  "department": "",
  "qualification": "",
  "license": "",
  "workHistory": [
    { "company": "company/hospital/clinic name", "start": "exact start date e.g. Aug 2024 or 01/06/2021 or 2016", "end": "exact end date or Present/Till Date", "durationText": "verbatim duration e.g. 10 months" }
  ],
  "experienceYears": number or null,
  "employer": "up to last 3 companies/hospitals worked at (most recent first, comma-separated)",
  "skills": [],
  "noticePeriod": "",
  "currentSalary": number or null,
  "expectedSalary": number or null,
  "notes": "2-sentence HR Short Profile Summary",
  "fullDetails": {
    "objective": "verbatim career objective/summary",
    "personalDetails": { "dob": "", "address": "", "gender": "", "maritalStatus": "" },
    "education": [{ "degree": "", "institution": "", "year": "", "score": "" }],
    "experience": [{ "company": "", "role": "", "start": "", "end": "", "duration": "", "bullets": ["every bullet point"] }],
    "internships": [{ "organization": "", "role": "", "duration": "", "bullets": ["every bullet point"] }],
    "skillsCategories": [{ "category": "category name", "items": ["skill 1", "skill 2"] }],
    "achievements": ["every award/rank"],
    "certifications": ["every certification/workshop"],
    "researchProjects": ["dissertation/research details"],
    "languages": ["English", "Hindi"],
    "handwrittenNotes": ["any handwritten notes written on physical resume margins"]
  }
}`;

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [
            {
              role: 'user',
              parts: [...validParts, { text: userPrompt }]
            }
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json'
          }
        })
      });

      if (resp.ok) {
        const data: any = await resp.json();
        const content = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (content) {
          const parsed = JSON.parse(content);
          const fallback: ParsedResumeProfile = {
            name: pages[0].filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim(),
            email: '',
            phone: '',
            dob: '',
            city: '',
            address: '',
            positionApplied: 'Treating Physiotherapist',
            department: 'Physiotherapy & Rehabilitation',
            qualification: '',
            license: '',
            experienceYears: '',
            employer: '',
            skills: [],
            noticePeriod: '',
            currentSalary: '',
            expectedSalary: '',
            notes: ''
          };
          const extracted = mapParsedJsonToProfile(parsed, fallback);
          return {
            rawText: extracted.notes || '',
            engine: `Gemini Vision (${geminiModel}) · ${pages.length} pages`,
            extracted
          };
        }
      } else {
        const errBody = await resp.text().catch(() => '');
        console.warn(`[Trained Multi-Page Parser] Gemini returned HTTP ${resp.status}, falling back to OCR/Groq:`, errBody.slice(0, 220));
      }
    } catch (err: any) {
      console.warn('[Trained Multi-Page Parser] Gemini error, falling back to OCR/Groq:', err?.message);
    }
  }

  // Fallback: OCR each page + Groq
  const pageTexts: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const doc = await extractTextFromBuffer(pages[i].buffer, pages[i].filename);
    if (doc?.text?.trim()) {
      pageTexts.push(`--- Page ${i + 1} ---\n${doc.text.trim()}`);
    }
  }
  return parseResumeTextWithTrainedAI(pageTexts.join('\n\n'), pages[0].filename);
}

export async function parseResumeTextWithTrainedAI(
  rawTextInput: string,
  filename: string
): Promise<{
  rawText: string;
  engine: string;
  extracted: ParsedResumeProfile;
}> {
  const rawText = (rawTextInput || '').trim();
  const textLower = rawText.toLowerCase();

  // Deterministic regex baseline
  const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const dobMatch = rawText.match(/(?:date of birth|dob)\s*[:\-]+\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2})/i);

  const fallbackRole = inferRoleFallback(textLower);
  const fallbackName = filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();

  let extracted: ParsedResumeProfile = {
    name: '',
    email: emailMatch ? emailMatch[0].trim() : '',
    phone: extractBestPhone(rawText),
    dob: dobMatch ? normalizeDob(dobMatch[1]) : '',
    city: '',
    address: '',
    positionApplied: fallbackRole,
    department: inferDepartmentFromRole(fallbackRole),
    qualification: '',
    license: '',
    experienceYears: extractExperienceFallback(rawText),
    employer: '',
    skills: [],
    noticePeriod: '',
    currentSalary: '',
    expectedSalary: '',
    notes: ''
  };

  let engineUsed = 'MPC Multi-Format Resume Parser';
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

  if (groqKey && groqKey.length > 10 && rawText.length > 25) {
    try {
      const currentMonthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const systemPrompt = `You are a highly trained HR Resume Extraction AI for My Pain Clinic Global (MPC), Mumbai.
You have been trained on real-world Indian and international resume templates across healthcare, clinical, IT/software, operations, front office, finance, and sales/marketing domains.
Today's date is ${currentMonthYear}.

FORMATS YOU MUST HANDLE ACCURATELY:
1. Indian Clinical / Physiotherapy Resumes:
   - Headers often include degree suffixes like "Dr. Priya Patel, M.P.T." -> extract name as "Dr. Priya Patel" and qualification as "M.P.T.".
   - Look for registrations: IAP / MIAP (e.g. "IAP Registration No: L-44210"), OTPT, State Therapy Council, MMC, NMC, BLS/ACLS.
   - Recognize modalities & techniques: Maitland, Mulligan, McKenzie, Cyriax, NDT, Dry Needling, Cupping Therapy, Kinesio Taping, IFT, TENS, US, SWD, VAS/NPRS outcomes, ACL/TKA/THA rehab.
   - Freshers with only a 6-month Compulsory Rotating Internship (Ortho, ICU, Neuro, Cardio) -> experienceYears = 0.5 (or 0 if student still studying).
2. Indian Non-Clinical / Hybrid Resumes:
   - Hybrid titles like "Front Desk Executive cum Accounts & Admin Assistant" -> match closest primary role or keep exact title.
   - Often list Notice Period, Current CTC, Expected CTC right under Summary (e.g., "Notice Period: 1 Month" -> "30 days", "Current CTC: ₹3.6 LPA" -> 30000, "Expected CTC: ₹4.8 LPA" -> 40000; if "Negotiable", leave null).
   - Often have a "PERSONAL DETAILS" block at the bottom with "Date of Birth: DD/MM/YYYY" (convert to YYYY-MM-DD) and "Permanent Address".
3. Accurate Work Experience Calculation (CRITICAL):
   - Today's date is ${currentMonthYear}. Treat "Present", "Till Date", "TILL DATE", "Currently working", "Current" as ${currentMonthYear}.
   - Calculate "experienceYears" strictly from PROFESSIONAL EXPERIENCE / WORK HISTORY date ranges (merge overlapping ranges so concurrent jobs or overlapping internships are NOT double-counted; divide total unique months by 12, rounded to 1 decimal) OR from an explicitly stated total work experience in the Summary/Profile.
   - Recognize fractional durations written in months: e.g. "10 months" -> 0.8, "6 months" -> 0.5, "4 months" -> 0.3, "8 months" -> 0.7. Sum multiple short stints (e.g. three 6-month roles -> 1.5 years). Exclude short non-work classroom trainings if listed separately.
   - NEVER count EDUCATION / COLLEGE / SCHOOL date ranges (e.g. "B.E. 2020 - 2023", "BSc.IT 2023 - 2026", "T.Y.B.Com 2019") as work experience!
   - If a candidate is a fresher with only a 2-month internship, return 0.2. If no work history and no stated experience exist, return 0.
4. Dual Contacts, Degrees & Name Normalization:
   - Strip trailing credentials in commas or parentheses from name (e.g. "Dr. ARYAN SHETTY (PT)" -> "Dr. Aryan Shetty", "Rafat Zehra Naqvi (PT)" -> "Rafat Zehra Naqvi").
   - When dual numbers exist ("Call: 9325603406" and "whatsapp: 8446426733"), always put the primary "Call:" mobile number in "phone".
   - Recognize Indian degrees: BPTh, BPT, MPT, B.E., B.Sc, BSc.IT, B.M.S., B.Com Honors, T.Y.B.Com, M.Com, ECCED, HSC, SSC.
   - Normalize "Personal Details" / "Profile" DOB tables with DD/MM/YYYY or DD-MM-YYYY ("DOB:- 20/11/1993" -> "1993-11-20").
   - Preserve exact emails verbatim (even uncommon spellings) and never invent missing emails, phones, or employers.
5. Noisy / Scanned / Two-Column Canva PDFs:
   - Normalize spaced-out OCR names like "T H E O  B A I L E Y" -> "Theo Bailey".
   - Extract ONLY facts present in the resume.

CATALOG ROLES:
[Treating Physiotherapist, Senior Treating Physiotherapist, Consulting Doctor, Senior Consulting Doctor, Clinical Director, Floor Manager, Front Desk Executive, Sales Executive, Marketing Manager, Accountant, Wellness Therapist, Pilates Instructor, Full Stack Developer]

DEPARTMENTS:
[Physiotherapy & Rehabilitation, Clinical Medicine & Pain Management, Front Desk & Patient Relations, Finance & Accounts, Sales & Marketing, IT & Software, Clinic Operations & Administration]

FEW-SHOT TRAINING EXAMPLES:
Example 1 (Indian Experienced MPT Physiotherapist):
Input: "Dr. Rohan Sharma, BPT, MPT (Orthopaedics)\nMumbai | +91 98201 55443 | rohan.sharma@physio.in | IAP Reg No: L-31892\nSUMMARY: 5+ years managing 18 daily OPD orthopedic & post-ACL patients.\nEXPERIENCE: Senior Physiotherapist, Qi Spine Clinic (2022 - Present); Physiotherapist, Nanavati Hospital (2020 - 2022)\nCERTIFICATIONS: Maitland Mobilization, Dry Needling, Kinesiotaping, BLS"
Output: {"name":"Dr. Rohan Sharma","email":"rohan.sharma@physio.in","phone":"+91 98201 55443","dob":"","city":"Mumbai","address":"","positionApplied":"Senior Treating Physiotherapist","department":"Physiotherapy & Rehabilitation","qualification":"MPT (Orthopaedics), BPT","license":"IAP Reg No: L-31892","experienceYears":6,"employer":"Qi Spine Clinic","skills":["Maitland Mobilization","Dry Needling","Kinesiotaping","Post-ACL Rehabilitation","BLS"],"noticePeriod":"","currentSalary":null,"expectedSalary":null,"notes":"Senior Physiotherapist (MPT Orthopaedics, IAP registered) with 6 years of clinical experience at Qi Spine Clinic and Nanavati Hospital managing high-volume OPD caseloads. Certified in Maitland mobilization, dry needling, kinesiotaping, and BLS."}

Example 2 (Indian BPT Fresher with Rotating Internship):
Input: "Aarti Nair | Pune | 9765432109 | aarti.nair@gmail.com\nEDUCATION: Bachelor of Physiotherapy (BPT), MUHS Nashik (2025)\nCLINICAL INTERNSHIP: 6 Months Compulsory Rotating Internship at Sassoon General Hospital (Ortho, Neuro, ICU, Cardio)\nSKILLS: Electrotherapy (IFT, TENS, US), Gait Training, Patient Assessment"
Output: {"name":"Aarti Nair","email":"aarti.nair@gmail.com","phone":"9765432109","dob":"","city":"Pune","address":"","positionApplied":"Treating Physiotherapist","department":"Physiotherapy & Rehabilitation","qualification":"BPT (MUHS Nashik)","license":"","experienceYears":0.5,"employer":"Sassoon General Hospital (Internship)","skills":["Electrotherapy (IFT, TENS, US)","Gait Training","Patient Assessment","Orthopedic & Neuro Rehab"],"noticePeriod":"","currentSalary":null,"expectedSalary":null,"notes":"BPT graduate (MUHS Nashik) with 6 months of compulsory rotating clinical internship across Orthopedics, Neurology, ICU, and Cardiopulmonary departments at Sassoon General Hospital. Skilled in electrotherapy modalities, gait training, and patient assessment."}

Example 3 (Indian Hybrid Front Desk + Accounts + Admin with CTC & Personal Details):
Input: "POOJA KULKARNI | Thane, Maharashtra | +91 9819223344 | pooja.k@mail.com\nNotice Period: 1 Month | Current CTC: ₹3.6 LPA | Expected CTC: ₹4.8 LPA\nEXPERIENCE: Front Desk Executive cum Accounts Assistant, Wellness Diagnostics (2022 - Present)\nSKILLS: Visitor Management, Tally Prime, GST Invoicing, Appointment Scheduling, Zoho CRM\nEDUCATION: B.Com, Mumbai University\nPERSONAL DETAILS: Date of Birth: 14/08/1998 | Permanent Address: Flat 302, Vasant Vihar, Thane West"
Output: {"name":"Pooja Kulkarni","email":"pooja.k@mail.com","phone":"+91 9819223344","dob":"1998-08-14","city":"Thane","address":"Flat 302, Vasant Vihar, Thane West","positionApplied":"Front Desk Executive","department":"Front Desk & Patient Relations","qualification":"B.Com","license":"","experienceYears":4,"employer":"Wellness Diagnostics","skills":["Visitor Management","Tally Prime","GST Invoicing","Appointment Scheduling","Zoho CRM"],"noticePeriod":"30 days","currentSalary":30000,"expectedSalary":40000,"notes":"Front Desk Executive & Accounts Assistant (B.Com) with 4 years of clinic operations experience at Wellness Diagnostics. Proficient in patient scheduling, visitor management, Tally Prime, GST invoicing, and Zoho CRM."}

Example 4 (Scanned International Clinical Resume):
Input: "Dr. Rachel Greenwald | rachel.greenwald@example.com | Minneapolis, MN | Physical Therapist | DPT, OCS | 6+ years outpatient experience | Senior Physical Therapist at Twin Cities Sports & Orthopedic Rehabilitation (2022-Present)"
Output: {"name":"Dr. Rachel Greenwald","email":"rachel.greenwald@example.com","phone":"","dob":"","city":"Minneapolis","address":"","positionApplied":"Senior Treating Physiotherapist","department":"Physiotherapy & Rehabilitation","qualification":"Doctor of Physical Therapy (DPT)","license":"","experienceYears":6,"employer":"Twin Cities Sports & Orthopedic Rehabilitation","skills":["Orthopedic Rehabilitation","Manual Therapy","Sports Injury Rehab"],"noticePeriod":"","currentSalary":null,"expectedSalary":null,"notes":"Licensed DPT & Orthopedic Clinical Specialist with 6+ years of outpatient sports and orthopedic rehabilitation experience. Skilled in manual therapy, post-operative protocols, and evidence-based care."}

Example 5 (Multi-Job Indian Front Desk / Diagnostic Resume with Overlapping Role):
Input: "KARINA BAROT | Nalasopara West 401203 | 7385680598 | barotakarina@gmail.com | DOB: 28-05-1998\nEXPERIENCE: Aura Jewels Pvt Ltd (Jan 2026 - Present); VCare Imaging & Diagnostic Centre (Apr 2022 - Nov 2025); Dange Diagnostic Center (2016 - 2021); Siddhi Imaging Center (8 months, 2017)\nEDUCATION: B.Com, Viva College (2020-2021)"
Output: {"name":"Karina Barot","email":"barotakarina@gmail.com","phone":"7385680598","dob":"1998-05-28","city":"Nalasopara West","address":"Nalasopara West 401203","positionApplied":"Front Desk Executive","department":"Front Desk & Patient Relations","qualification":"B.Com","license":"","experienceYears":9.5,"employer":"Aura Jewels Pvt Ltd","skills":["Front Desk Operations","Appointment Scheduling","Patient Records Management","Billing Inquiries"],"noticePeriod":"","currentSalary":null,"expectedSalary":null,"notes":"Front Desk Executive & Diagnostic Centre coordinator (B.Com) with ~9.5 years of non-overlapping experience across diagnostic centers and Aura Jewels. Skilled in patient flow, scheduling, medical records, and billing inquiries."}

Example 6 (Indian Full Stack Developer with Non-Overlapping Gap & Overlapping Internship):
Input: "Sohan Khedekar | Mumbai | +91 7045878466 | khedekarsohan10@gmail.com\nPROFILE: Full Stack Developer with 2+ years experience.\nEXPERIENCE: Being Sevak Pvt. Ltd. (May 2026 - Present); Maventra Pvt. Ltd. (Dec 2024 - July 2025); Vervali Systems (Dec 2023 - Dec 2024; Intern Oct 2023 - Dec 2024)\nEDUCATION: B.E. IT (2020-2023)\nSKILLS: Flutter, MERN Stack, React.js, Next.js, Node.js, AWS (EC2, S3), SQL"
Output: {"name":"Sohan Khedekar","email":"khedekarsohan10@gmail.com","phone":"+91 7045878466","dob":"","city":"Mumbai","address":"","positionApplied":"Senior Full Stack Developer","department":"IT & Software","qualification":"B.E. in Information Technology","license":"","experienceYears":2.5,"employer":"Being Sevak Pvt. Ltd.","skills":["Flutter","MERN Stack","React.js","Next.js","Node.js","AWS (EC2, S3)","SQL"],"noticePeriod":"","currentSalary":null,"expectedSalary":null,"notes":"Full Stack Developer (B.E. IT) with 2.5 years of experience building web apps, REST APIs, and Flutter mobile apps at Being Sevak, Maventra, and Vervali Systems. Skilled in MERN/Next.js, AWS, and SQL."}

Example 7 (Short Image Resume with Dual Call/WhatsApp & Month Duration):
Input: "SHASHI KUMARI\nEXPERIENCE: Tele Caller Executive in Call to Connect company for 10 months at Virar.\nEDUCATION: Bachelor of Science (2018-2022)\nPROFILE: DOB:- 20/11/1993 | Language speak:- Hindi\nCONTACT: Call:- 9325603406 | whatsapp:- 8446426733 | Mail:- rajputsrajsi@gamil.com | Address:- Mira road East, Maharashtra-401107"
Output: {"name":"Shashi Kumari","email":"rajputsrajsi@gamil.com","phone":"9325603406","dob":"1993-11-20","city":"Mira Road East","address":"Mira road East, Maharashtra-401107","positionApplied":"Sales Executive","department":"Sales & Marketing","qualification":"B.Sc","license":"","experienceYears":0.8,"employer":"Call to Connect","skills":["Telecalling","Customer Handling","Basics in Computer","Hindi Communication"],"noticePeriod":"","currentSalary":null,"expectedSalary":null,"notes":"Tele Caller Executive (B.Sc) with 10 months of experience at Call to Connect (Virar). Familiar with basic computer operations and fluent in Hindi for client calling."}`;

      const userPrompt = `Extract the structured profile from this resume (${filename}) and return ONLY valid JSON matching the exact schema:
{
  "name": "",
  "email": "",
  "phone": "",
  "dob": "YYYY-MM-DD or empty string",
  "city": "",
  "address": "",
  "positionApplied": "",
  "department": "",
  "qualification": "",
  "license": "",
  "workHistory": [
    { "company": "company/hospital/clinic name", "start": "exact start date e.g. Aug 2024 or 01/06/2021 or 2016", "end": "exact end date or Present/Till Date", "durationText": "verbatim duration e.g. 10 months" }
  ],
  "experienceYears": number or null,
  "employer": "up to last 3 companies/hospitals worked at (most recent first, comma-separated)",
  "skills": [],
  "noticePeriod": "",
  "currentSalary": number or null,
  "expectedSalary": number or null,
  "notes": "2-sentence HR Short Profile Summary",
  "fullDetails": {
    "objective": "verbatim career objective/summary",
    "personalDetails": { "dob": "", "address": "", "gender": "", "maritalStatus": "" },
    "education": [{ "degree": "", "institution": "", "year": "", "score": "" }],
    "experience": [{ "company": "", "role": "", "start": "", "end": "", "duration": "", "bullets": ["every bullet point"] }],
    "internships": [{ "organization": "", "role": "", "duration": "", "bullets": ["every bullet point"] }],
    "skillsCategories": [{ "category": "category name", "items": ["skill 1", "skill 2"] }],
    "achievements": ["every award/rank"],
    "certifications": ["every certification/workshop"],
    "researchProjects": ["dissertation/research details"],
    "languages": ["English", "Hindi"],
    "handwrittenNotes": ["any handwritten notes written on physical resume margins"]
  }
}

RESUME TEXT:
"""
${rawText.slice(0, 12000)}
"""`;

      const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${groqKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: groqModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.1,
          response_format: { type: 'json_object' }
        })
      });

      if (resp.ok) {
        const data: any = await resp.json();
        const content = data?.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          extracted = mapParsedJsonToProfile(parsed, extracted);
          engineUsed = `Groq AI (${groqModel})`;
        }
      }
    } catch (err: any) {
      console.warn('[Trained Resume Parser] Groq error, using fallback:', err?.message);
    }
  }

  if (!extracted.name && rawText) {
    const firstLine = rawText
      .split('\n')
      .map(l => l.trim())
      .find(l => l.length >= 3 && l.length <= 55 && !/@|\d{5}|resume|curriculum|page\s+\d/i.test(l));
    extracted.name = firstLine ? normalizeNameSpacing(firstLine) : fallbackName;
  }

  if (!extracted.notes && rawText) {
    extracted.notes = rawText.replace(/\s+/g, ' ').slice(0, 220);
  }

  return { rawText, engine: engineUsed, extracted };
}
