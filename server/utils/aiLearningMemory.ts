import fs from 'fs';
import path from 'path';

export interface ResumeCorrectionLesson {
  id: string;
  timestamp: string;
  field: string;
  wrongValue: string;
  correctedValue: string;
  contextRole: string;
  contextDepartment: string;
  resumeFileName?: string;
}

export interface AILearningMemory {
  version: number;
  updatedAt: string;
  roleDepartmentRules: Record<string, string>;
  corrections: ResumeCorrectionLesson[];
  generalLessons: string[];
}

const MEMORY_FILE_PATH = path.resolve(process.cwd(), 'server', 'data', 'aiResumeMemory.json');

const DEFAULT_MEMORY: AILearningMemory = {
  version: 1,
  updatedAt: new Date().toISOString(),
  roleDepartmentRules: {
    '.net full stack developer': 'IT & Software',
    'senior full stack developer': 'IT & Software',
    'full stack developer': 'IT & Software',
    'front desk executive': 'Front Desk & Patient Relations',
    'reservation executive': 'Front Desk & Patient Relations',
    'tele caller executive': 'Sales & Marketing',
    'sales executive': 'Sales & Marketing',
    'treating physiotherapist': 'Physiotherapy & Rehabilitation',
    'senior treating physiotherapist': 'Physiotherapy & Rehabilitation',
    'accountant': 'Finance & Accounts'
  },
  corrections: [],
  generalLessons: [
    'Never extract section headings (e.g. "Professional Summary", "Curriculum Vitae", "Resume", "Profile", "Core Skills") as the candidate name.',
    'Always strip trailing degree suffixes like "(PT)", "(BPT)", ", M.P.T." from candidate names.',
    'When dual phone numbers appear (Call vs WhatsApp), always choose the primary Call/Mobile number.',
    'Never count education/college date ranges as work experience; return exact workHistory start/end dates so overlapping roles are merged deterministically.'
  ]
};

function ensureDir() {
  const dir = path.dirname(MEMORY_FILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadAILearningMemory(): AILearningMemory {
  try {
    if (!fs.existsSync(MEMORY_FILE_PATH)) {
      ensureDir();
      fs.writeFileSync(MEMORY_FILE_PATH, JSON.stringify(DEFAULT_MEMORY, null, 2), 'utf8');
      return { ...DEFAULT_MEMORY, roleDepartmentRules: { ...DEFAULT_MEMORY.roleDepartmentRules }, corrections: [], generalLessons: [...DEFAULT_MEMORY.generalLessons] };
    }
    const raw = fs.readFileSync(MEMORY_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      version: parsed.version || 1,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      roleDepartmentRules: { ...DEFAULT_MEMORY.roleDepartmentRules, ...(parsed.roleDepartmentRules || {}) },
      corrections: Array.isArray(parsed.corrections) ? parsed.corrections : [],
      generalLessons: Array.isArray(parsed.generalLessons) && parsed.generalLessons.length > 0
        ? parsed.generalLessons
        : [...DEFAULT_MEMORY.generalLessons]
    };
  } catch (err: any) {
    console.warn('[AI Learning Memory] Read error, using defaults:', err?.message);
    return { ...DEFAULT_MEMORY, roleDepartmentRules: { ...DEFAULT_MEMORY.roleDepartmentRules }, corrections: [], generalLessons: [...DEFAULT_MEMORY.generalLessons] };
  }
}

function saveAILearningMemory(mem: AILearningMemory): void {
  try {
    ensureDir();
    mem.updatedAt = new Date().toISOString();
    fs.writeFileSync(MEMORY_FILE_PATH, JSON.stringify(mem, null, 2), 'utf8');
  } catch (err: any) {
    console.warn('[AI Learning Memory] Save error:', err?.message);
  }
}

/**
 * Automatically records corrections whenever HR edits an employee record,
 * teaching the AI parser what went wrong and what the correct output should be.
 */
export function recordResumeCorrections(
  before: Record<string, any>,
  after: Record<string, any>
): number {
  const mem = loadAILearningMemory();
  const now = new Date().toISOString();
  const trackedFields: Array<{ key: string; label: string }> = [
    { key: 'name', label: 'name' },
    { key: 'position', label: 'position' },
    { key: 'department', label: 'department' },
    { key: 'yearsOfExperience', label: 'yearsOfExperience' },
    { key: 'previousCompany', label: 'previousCompany' },
    { key: 'clinicBranch', label: 'city/branch' }
  ];

  let added = 0;
  for (const { key, label } of trackedFields) {
    const oldVal = before[key] !== undefined && before[key] !== null ? String(before[key]).trim() : '';
    const newVal = after[key] !== undefined && after[key] !== null ? String(after[key]).trim() : '';
    if (!newVal || oldVal === newVal) continue;

    // Ignore trivial casing-only changes on non-name fields
    if (key !== 'name' && oldVal.toLowerCase() === newVal.toLowerCase()) continue;

    mem.corrections.unshift({
      id: `LRN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: now,
      field: label,
      wrongValue: oldVal || '(empty)',
      correctedValue: newVal,
      contextRole: String(after.position || before.position || ''),
      contextDepartment: String(after.department || before.department || ''),
      resumeFileName: after.resumeFileName || before.resumeFileName
    });
    added++;
  }

  // Learn exact role -> department mapping whenever department or position is confirmed/corrected
  const posKey = String(after.position || '').trim().toLowerCase();
  const deptVal = String(after.department || '').trim();
  if (posKey && deptVal && (before.department !== after.department || before.position !== after.position)) {
    mem.roleDepartmentRules[posKey] = deptVal;
  }

  // Keep memory lean: latest 60 correction lessons
  if (mem.corrections.length > 60) {
    mem.corrections = mem.corrections.slice(0, 60);
  }

  if (added > 0 || (posKey && deptVal)) {
    saveAILearningMemory(mem);
  }

  return added;
}

/**
 * Generates a compact, high-signal prompt section containing real mistakes
 * corrected by HR so Gemini Vision and Groq avoid repeating them.
 */
export function buildLearnedPromptBlock(): string {
  const mem = loadAILearningMemory();
  const lines: string[] = [];

  lines.push('SELF-LEARNED RULES & PAST HR CORRECTIONS (DO NOT REPEAT THESE MISTAKES):');
  for (const lesson of mem.generalLessons.slice(0, 8)) {
    lines.push(`- ${lesson}`);
  }

  const ruleEntries = Object.entries(mem.roleDepartmentRules).slice(0, 20);
  if (ruleEntries.length > 0) {
    lines.push('LEARNED ROLE -> DEPARTMENT MAPPINGS:');
    for (const [role, dept] of ruleEntries) {
      lines.push(`- "${role}" => "${dept}"`);
    }
  }

  const recentCorrections = mem.corrections.slice(0, 12);
  if (recentCorrections.length > 0) {
    lines.push('RECENT HR FIXES (LEARN FROM THESE):');
    for (const c of recentCorrections) {
      lines.push(`- Field "${c.field}" (role: ${c.contextRole || 'unknown'}): avoid "${c.wrongValue}", prefer "${c.correctedValue}".`);
    }
  }

  return lines.join('\n');
}

/**
 * Applies learned deterministic role -> department mappings and cleans suspect names
 * immediately after the LLM returns JSON.
 */
export function applyLearnedCorrections(profile: {
  name: string;
  positionApplied: string;
  department: string;
}): { name: string; positionApplied: string; department: string } {
  const mem = loadAILearningMemory();

  // Block known bad section-header names
  let cleanName = (profile.name || '').trim();
  if (/^(?:professional\s+summary|career\s+objective|curriculum\s+vitae|resume|core\s+skills|work\s+experience|personal\s+details)\b/i.test(cleanName)) {
    cleanName = '';
  }

  // Apply learned role -> department rule if exact match exists
  const posKey = (profile.positionApplied || '').trim().toLowerCase();
  const learnedDept = mem.roleDepartmentRules[posKey];
  const department = learnedDept || profile.department;

  return {
    name: cleanName,
    positionApplied: profile.positionApplied,
    department
  };
}

export function getAILearningStats() {
  const mem = loadAILearningMemory();
  return {
    version: mem.version,
    updatedAt: mem.updatedAt,
    totalCorrections: mem.corrections.length,
    totalRoleDepartmentRules: Object.keys(mem.roleDepartmentRules).length,
    roleDepartmentRules: mem.roleDepartmentRules,
    generalLessons: mem.generalLessons,
    recentCorrections: mem.corrections.slice(0, 15)
  };
}
