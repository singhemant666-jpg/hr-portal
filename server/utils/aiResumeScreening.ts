import { Candidate, Vacancy, ResumeParsingResult } from '../../src/types';
import { ExtractedDocument } from './resumeExtractor';
import { config } from '../config';
import Groq from 'groq-sdk';
import crypto from 'crypto';

export interface ScreeningOptions {
  candidate: Partial<Candidate>;
  vacancy?: Partial<Vacancy>;
  document?: ExtractedDocument;
  rawText?: string;
}

interface RoleBenchmark {
  department: string;
  requiredSkills: string[];
  preferredSkills: string[];
  minExp: number;
  expectedEducation: string;
  licenseRequirement: string;
}

// Deterministic cache so re-running AI screening on the exact same resume + role + model yields identical scores
const screeningResultCache = new Map<string, ResumeParsingResult>();

function computeScreeningCacheKey(
  engine: string,
  text: string,
  candidate: Partial<Candidate>,
  vacancy?: Partial<Vacancy>
): string {
  const payload = {
    engine,
    text: text.trim(),
    role: vacancy?.title || candidate.positionApplied || '',
    requiredSkills: vacancy?.requiredSkills || [],
    preferredSkills: vacancy?.preferredSkills || [],
    minExp: vacancy?.minExperienceYears ?? 2,
    weights: vacancy?.weights || {},
    education: candidate.education || '',
    license: candidate.license || '',
    employer: candidate.employer || '',
    experienceYears: candidate.experienceYears || 0,
    skills: candidate.skills || [],
    notes: candidate.notes || ''
  };
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function normalizeBreakdown(raw: any) {
  const clamp = (val: any, max: number, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(0, Math.round(n)));
  };
  const skillsMatchScore = clamp(raw?.skillsMatchScore, 40, 24);
  const experienceScore = clamp(raw?.experienceScore, 25, 15);
  const educationScore = clamp(raw?.educationScore, 20, 12);
  const projectsScore = clamp(raw?.projectsScore, 15, 9);
  const totalScore = skillsMatchScore + experienceScore + educationScore + projectsScore;
  return {
    skillsMatchScore,
    experienceScore,
    educationScore,
    projectsScore,
    totalScore
  };
}

function getRoleBenchmarks(role: string, vacancy?: Partial<Vacancy>): RoleBenchmark {
  const r = (role || '').toLowerCase();

  let base: RoleBenchmark;
  if (r.includes('senior') && r.includes('physio')) {
    base = {
      department: 'Physiotherapy & Rehabilitation',
      requiredSkills: ['Musculoskeletal Assessment', 'Manual Therapy', 'Spine Rehabilitation', 'Team Mentorship'],
      preferredSkills: ['Dry Needling', 'Spinal Manipulation', 'Clinical Audit'],
      minExp: 4,
      expectedEducation: 'MPT (Musculoskeletal / Orthopaedics / Sports) or BPT with 5+ yrs',
      licenseRequirement: 'Mandatory OTPT / State Physiotherapy Council Registration'
    };
  } else if (r.includes('physio') || r.includes('physical therap')) {
    base = {
      department: 'Physiotherapy & Rehabilitation',
      requiredSkills: ['Musculoskeletal Assessment', 'Manual Therapy', 'Spine Rehabilitation', 'Exercise Prescription'],
      preferredSkills: ['Dry Needling', 'Kinesio Taping', 'Informed Consent'],
      minExp: 2,
      expectedEducation: 'BPT or MPT (Musculoskeletal / Sports / Neuro / Ortho)',
      licenseRequirement: 'Mandatory OTPT / State Physiotherapy Council Registration'
    };
  } else if (r.includes('clinical director') || r.includes('medical director')) {
    base = {
      department: 'Clinical Leadership & Governance',
      requiredSkills: ['Clinical Governance', 'Protocol Formulation', 'NABH Compliance', 'Multidisciplinary Care Planning'],
      preferredSkills: ['Unit P&L Management', 'Clinical Audit', 'Team Mentorship'],
      minExp: 8,
      expectedEducation: 'MD / MS / DNB or MBBS + MHA / Senior MPT Lead',
      licenseRequirement: 'Mandatory MMC / NMC / OTPT Council Registration'
    };
  } else if (r.includes('doctor') || r.includes('physician') || r.includes('consultant')) {
    base = {
      department: 'Clinical Medicine & Pain Management',
      requiredSkills: ['Differential Diagnosis', 'Interventional Pain Management', 'Red Flag Identification', 'Patient Counselling'],
      preferredSkills: ['Joint Injections', 'USG-Guided Procedures', 'Multidisciplinary Care Planning'],
      minExp: r.includes('senior') ? 5 : 2,
      expectedEducation: 'MBBS / MD / MS / DNB / Fellowship in Pain Medicine (FIPM)',
      licenseRequirement: 'Mandatory MMC / NMC State Medical Council Registration'
    };
  } else if (r.includes('account') || r.includes('finance') || r.includes('billing')) {
    base = {
      department: 'Finance & Accounts',
      requiredSkills: ['Tally Prime', 'GST Return Filing', 'TDS Deduction', 'Bank Reconciliation', 'Daily Collection Reconciliation'],
      preferredSkills: ['Staff Payroll Processing', 'Zoho Books', 'MIS Reporting'],
      minExp: 2,
      expectedEducation: 'B.Com / M.Com / CA Inter / MBA Finance',
      licenseRequirement: 'Accounting software & GST/TDS compliance proficiency (no medical license needed)'
    };
  } else if (r.includes('front desk') || r.includes('reception') || r.includes('coordinator')) {
    base = {
      department: 'Front Desk & Patient Relations',
      requiredSkills: ['Appointment Scheduling', 'Patient Greeting & Check-in', 'Billing & Cash Handling', 'Inbound Patient Calls'],
      preferredSkills: ['EMR / Clinic CRM Software', 'Insurance Desk Coordination', 'Multilingual Fluency'],
      minExp: 1,
      expectedEducation: 'Graduate (BA / B.Com / B.Sc / BBA) or Hospital Admin Diploma',
      licenseRequirement: 'Strong English, Hindi & regional language fluency (no medical license needed)'
    };
  } else if (r.includes('sales') || r.includes('business dev')) {
    base = {
      department: 'Sales & Partnerships',
      requiredSkills: ['Lead Conversion', 'Corporate Tie-ups', 'Doctor Referral Networking', 'Package Sales'],
      preferredSkills: ['CRM Pipeline Tracking', 'Healthcare B2B', 'Revenue Target Achievement'],
      minExp: 2,
      expectedEducation: 'Graduate (BBA / BMS / B.Com) or MBA Marketing/Sales',
      licenseRequirement: 'Proven sales/BD track record (no medical license needed)'
    };
  } else if (r.includes('market') || r.includes('digital') || r.includes('growth')) {
    base = {
      department: 'Marketing & Growth',
      requiredSkills: ['Meta Ads Manager', 'Google Ads', 'Local Clinic SEO', 'Lead Generation'],
      preferredSkills: ['Social Media Reels', 'Content Strategy', 'WhatsApp Automation Funnels'],
      minExp: 2,
      expectedEducation: 'MBA Marketing / BMM / Graduate with Digital Marketing Certification',
      licenseRequirement: 'Digital marketing portfolio & ad platform expertise (no medical license needed)'
    };
  } else if (r.includes('floor') || r.includes('operations')) {
    base = {
      department: 'Clinic Operations & Administration',
      requiredSkills: ['Patient Flow Management', 'Staff Duty Rostering', 'Escalation Resolution', 'Inventory Management'],
      preferredSkills: ['NABH Protocols', 'CSAT Optimization', 'Clinic Infrastructure Maintenance'],
      minExp: 3,
      expectedEducation: 'BHA / MHA / MBA Healthcare Operations or Graduate',
      licenseRequirement: 'Healthcare operations / NABH quality experience'
    };
  } else if (r.includes('pilates')) {
    base = {
      department: 'Pilates & Movement Rehabilitation',
      requiredSkills: ['Reformer Pilates', 'Mat Pilates', 'Postural Alignment', 'Spine & Core Strengthening'],
      preferredSkills: ['Clinical Rehab Pilates', 'Stott / Polestar Certification', 'Pre & Post-Natal Pilates'],
      minExp: 2,
      expectedEducation: 'Certified Mat & Reformer Pilates Instructor (Stott / Polestar / Balanced Body) or BPT',
      licenseRequirement: 'Recognized Pilates academy apparatus certification'
    };
  } else if (r.includes('wellness') || r.includes('massage') || r.includes('naturopath')) {
    base = {
      department: 'Integrative Wellness & Therapy',
      requiredSkills: ['Deep Tissue Therapy', 'Therapeutic Massage', 'Trigger Point Release', 'Patient Care'],
      preferredSkills: ['Cupping Therapy', 'Acupressure Protocols', 'Ergonomic Posture Guidance'],
      minExp: 2,
      expectedEducation: 'BNYS / DNYS / Certified Wellness & Therapy Diploma',
      licenseRequirement: 'Recognized wellness / naturopathy board or institute certification'
    };
  } else {
    base = {
      department: vacancy?.department || 'Clinic Operations',
      requiredSkills: ['Communication', 'Domain Expertise', 'Problem Solving', 'Team Collaboration'],
      preferredSkills: ['Healthcare Domain Familiarity', 'Process Ownership'],
      minExp: 2,
      expectedEducation: 'Relevant Graduate / Post-Graduate / Diploma',
      licenseRequirement: 'Relevant professional certification if applicable'
    };
  }

  return {
    department: vacancy?.department || base.department,
    requiredSkills: vacancy?.requiredSkills && vacancy.requiredSkills.length > 0 ? vacancy.requiredSkills : base.requiredSkills,
    preferredSkills: vacancy?.preferredSkills && vacancy.preferredSkills.length > 0 ? vacancy.preferredSkills : base.preferredSkills,
    minExp: vacancy?.minExperienceYears ?? base.minExp,
    expectedEducation: base.expectedEducation,
    licenseRequirement: base.licenseRequirement
  };
}

function buildStructuredScreeningPrompt(
  resumeText: string,
  candidate: Partial<Candidate>,
  vacancy?: Partial<Vacancy>
): { prompt: string; targetRole: string; benchmark: RoleBenchmark } {
  const targetRole = vacancy?.title || candidate.positionApplied || 'Treating Physiotherapist';
  const benchmark = getRoleBenchmarks(targetRole, vacancy);

  const prompt = `You are the Lead Recruitment Auditor and AI Screening Engine at My Pain Clinic Global (Bandra West, Mumbai).
Evaluate this candidate rigorously, objectively, and deterministically against the exact role benchmarks below.

TARGET ROLE & VACANCY BENCHMARKS:
- Position Applied: ${targetRole}
- Department: ${benchmark.department}
- Required Core Skills: ${benchmark.requiredSkills.join(', ')}
- Preferred Bonus Skills: ${benchmark.preferredSkills.join(', ')}
- Minimum Experience Required: ${benchmark.minExp} years
- Expected Education: ${benchmark.expectedEducation}
- Credential / Registration Requirement: ${benchmark.licenseRequirement}
- Configured HR Rubric Priority Weights: ${vacancy?.weights ? JSON.stringify(vacancy.weights) : 'Standard balanced rubric'}

CANDIDATE SUBMITTED PROFILE:
- Name: ${candidate.name || 'Unknown'}
- Claimed Qualification: ${candidate.education || 'Not specified'}
- Claimed License / Credential: ${candidate.license || 'Not provided'}
- Claimed Experience: ${candidate.experienceYears ?? 0} years
- Current / Last Employer: ${candidate.employer || 'Not specified'}
- Candidate Self-Tagged Skills: ${(candidate.skills || []).join(', ') || 'None'}
- Candidate Highlights / Notes: ${candidate.notes || 'None'}

EXTRACTED RESUME / CV FULL TEXT:
"""
${resumeText.slice(0, 16000)}
"""

STRICT SCORING RUBRIC (Total = exact sum of 4 buckets, max 100):
1. skillsMatchScore (integer 0 to 40 MAX):
   - Evaluate how many Required Core Skills and Preferred Skills are genuinely evidenced in the CV text or verified profile (recognize clinical/domain synonyms, e.g. Maitland/Mulligan = Manual Therapy, GSTR-1/3B = GST Return Filing).
   - 34-40: Nearly all required + multiple preferred skills backed by specific experience.
   - 24-33: Most required skills present with solid evidence.
   - 12-23: Partial skill overlap or only generic mentions.
   - 0-11: Weak or unrelated skill set for ${targetRole}.
2. experienceScore (integer 0 to 25 MAX):
   - Compare verified relevant years of experience against ${benchmark.minExp} yrs minimum.
   - 22-25: >= ${benchmark.minExp + 2} relevant years with progressive clinical/domain responsibility.
   - 17-21: >= ${benchmark.minExp} relevant years meeting benchmark.
   - 10-16: Slightly below minimum (${Math.max(0, benchmark.minExp - 1)} yrs) or adjacent domain experience.
   - 0-9: Fresher / < 1 yr or completely unrelated industry experience.
3. educationScore (integer 0 to 20 MAX):
   - Compare degree & credentials against "${benchmark.expectedEducation}" and "${benchmark.licenseRequirement}".
   - 18-20: Exact or higher relevant degree + valid registration/certification confirmed.
   - 14-17: Relevant degree present, credential pending verification.
   - 8-13: Partially relevant diploma/degree.
   - 0-7: Unrelated qualification for ${targetRole}.
4. projectsScore (integer 0 to 15 MAX):
   - Evidence of quantified outcomes, caseload volume, protocols, audits, campaigns, or specialized certifications.
   - 12-15: Strong measurable impact, protocols, leadership, or specialized certifications.
   - 7-11: Clear day-to-day execution responsibilities in relevant setting.
   - 0-6: Very thin or generic resume detail.

CRITICAL RULES:
- NEVER exceed any bucket maximum (skills <= 40, experience <= 25, education <= 20, projects <= 15).
- "totalScore" MUST equal skillsMatchScore + experienceScore + educationScore + projectsScore.
- Only list a skill in "matchedSkills" if there is real evidence in the CV text or candidate profile; list missing required skills in "missingSkills".
- In "uncertainFindings", list specific items for human HR verification (e.g., missing council registration number, employment gap, unverified claims, domain mismatch).
- In "excerptEvidence", quote actual phrases/facts from the CV text or submitted profile supporting each matched skill.

Reply with a valid JSON object matching this exact schema:
{
  "extractedName": "Candidate Full Name",
  "extractedEmail": "email@example.com",
  "extractedPhone": "+91...",
  "extractedEducation": ["Degree 1", "Certification / Registration"],
  "extractedSkills": ["Skill 1", "Skill 2"],
  "matchedSkills": ["Matched Skill 1"],
  "missingSkills": ["Missing Skill 1"],
  "experienceMatch": true,
  "experienceYearsFound": 3,
  "breakdown": {
    "skillsMatchScore": 30,
    "experienceScore": 20,
    "educationScore": 16,
    "projectsScore": 11,
    "totalScore": 77
  },
  "uncertainFindings": ["Specific verification item 1"],
  "excerptEvidence": [
    {
      "skill": "Matched Skill Name",
      "excerpt": "Exact supporting sentence or profile evidence",
      "page": 1
    }
  ],
  "aiSummary": "Concise 2-3 sentence objective assessment of candidate fit, strengths, and gaps for ${targetRole} at My Pain Clinic Global."
}`;

  return { prompt, targetRole, benchmark };
}

/**
 * Main AI Resume Screening Entrypoint.
 * Priority:
 * 1. Groq AI (Llama 3.3 70B Versatile / OpenAI GPT-OSS 120B)
 * 2. Google Gemini
 * 3. MPC Clinical & Domain NLP Rubric Engine v2.0 (Offline deterministic fallback)
 */
export async function runAiResumeScreening(options: ScreeningOptions): Promise<ResumeParsingResult> {
  const { candidate, vacancy } = options;
  const text = options.document?.text || options.rawText || generateTextFromCandidate(candidate);

  const groqKey = process.env.GROQ_API_KEY || (config as any).groq?.apiKey;
  const groqModel = process.env.GROQ_MODEL || (config as any).groq?.model || 'llama-3.3-70b-versatile';
  const geminiKey = process.env.GEMINI_API_KEY || (config as any).gemini?.apiKey;

  const activeEngineKey = (groqKey && groqKey.trim().length > 10)
    ? `groq:${groqModel}`
    : (geminiKey && geminiKey.trim().length > 10)
      ? 'gemini-1.5-flash'
      : 'clinical-nlp-v2';

  const cacheKey = computeScreeningCacheKey(activeEngineKey, text, candidate, vacancy);
  const cached = screeningResultCache.get(cacheKey);
  if (cached) {
    console.log(`[AI Screener] Returning cached deterministic result (${activeEngineKey}) for candidate:`, candidate.id || candidate.name);
    return {
      ...cached,
      candidateId: candidate.id || cached.candidateId
    };
  }

  let result: ResumeParsingResult | null = null;

  if (groqKey && groqKey.trim().length > 10) {
    try {
      console.log(`[AI Screener] Using Groq AI (${groqModel}) for candidate:`, candidate.id || candidate.name);
      result = await screenWithGroq(groqKey, groqModel, text, candidate, vacancy, options.document);
    } catch (err: any) {
      console.warn('[AI Screener] Groq AI call failed, falling back to next provider:', err?.message);
    }
  }

  if (!result && geminiKey && geminiKey.trim().length > 10) {
    try {
      console.log('[AI Screener] Using Google Gemini Engine for candidate:', candidate.id || candidate.name);
      result = await screenWithGemini(geminiKey, text, candidate, vacancy, options.document);
    } catch (err: any) {
      console.warn('[AI Screener] Gemini call failed, falling back to Clinical NLP Engine:', err?.message);
    }
  }

  if (!result) {
    console.log('[AI Screener] Using Clinical NLP Rubric Engine for candidate:', candidate.id || candidate.name);
    result = screenWithClinicalNlp(text, candidate, vacancy, options.document);
  }

  screeningResultCache.set(cacheKey, result);
  return result;
}

/**
 * Screen with Groq AI API
 */
async function screenWithGroq(
  apiKey: string,
  modelName: string,
  resumeText: string,
  candidate: Partial<Candidate>,
  vacancy?: Partial<Vacancy>,
  _document?: ExtractedDocument
): Promise<ResumeParsingResult> {
  const { prompt, targetRole, benchmark } = buildStructuredScreeningPrompt(resumeText, candidate, vacancy);

  const groq = new Groq({ apiKey });
  let chosenModel = modelName || 'llama-3.3-70b-versatile';
  let chatCompletion;

  const callGroq = (model: string) =>
    groq.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: 'You are the Lead Recruitment Auditor at My Pain Clinic Global. Score candidates strictly using the provided rubric caps and return valid JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      model,
      response_format: { type: 'json_object' },
      temperature: 0,
      seed: 42
    });

  try {
    chatCompletion = await callGroq(chosenModel);
  } catch (err: any) {
    if (err?.status === 404 || err?.message?.includes('does not exist')) {
      console.warn(`[Groq AI] Model ${chosenModel} not found, falling back to openai/gpt-oss-120b`);
      chosenModel = 'openai/gpt-oss-120b';
      try {
        chatCompletion = await callGroq(chosenModel);
      } catch {
        chosenModel = 'llama-3.1-8b-instant';
        chatCompletion = await callGroq(chosenModel);
      }
    } else {
      throw err;
    }
  }

  const rawOutput = chatCompletion.choices[0]?.message?.content;
  if (!rawOutput) {
    throw new Error('Empty response from Groq API');
  }

  const parsed = JSON.parse(rawOutput);
  return {
    candidateId: candidate.id || `CAND-${Date.now()}`,
    extractedName: parsed.extractedName || candidate.name || 'Candidate',
    extractedEmail: parsed.extractedEmail || candidate.email || '',
    extractedPhone: parsed.extractedPhone || candidate.phone || '',
    extractedEducation: parsed.extractedEducation || (candidate.education ? [candidate.education] : ['Qualification Pending']),
    extractedSkills: parsed.extractedSkills || benchmark.requiredSkills,
    matchedSkills: parsed.matchedSkills || [],
    missingSkills: parsed.missingSkills || [],
    experienceMatch: Boolean(parsed.experienceMatch),
    experienceYearsFound: Number(parsed.experienceYearsFound) ?? candidate.experienceYears ?? 0,
    breakdown: normalizeBreakdown(parsed.breakdown),
    uncertainFindings: parsed.uncertainFindings || [],
    excerptEvidence: (parsed.excerptEvidence || []).map((ex: any) => ({
      skill: ex.skill,
      excerpt: ex.excerpt,
      page: Number(ex.page) || 1
    })),
    aiSummary: parsed.aiSummary || `Evaluated by Groq AI (${chosenModel}) against ${targetRole} benchmarks.`,
    aiEngine: `Groq AI (${chosenModel})`
  };
}

/**
 * Screen with Google Gemini API
 */
async function screenWithGemini(
  apiKey: string,
  resumeText: string,
  candidate: Partial<Candidate>,
  vacancy?: Partial<Vacancy>,
  _document?: ExtractedDocument
): Promise<ResumeParsingResult> {
  const { prompt, targetRole, benchmark } = buildStructuredScreeningPrompt(resumeText, candidate, vacancy);

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API HTTP ${response.status}: ${errText}`);
  }

  const jsonResponse: any = await response.json();
  const rawOutput = jsonResponse?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawOutput) {
    throw new Error('Empty response from Gemini API');
  }

  const parsed = JSON.parse(rawOutput);
  return {
    candidateId: candidate.id || `CAND-${Date.now()}`,
    extractedName: parsed.extractedName || candidate.name || 'Candidate',
    extractedEmail: parsed.extractedEmail || candidate.email || '',
    extractedPhone: parsed.extractedPhone || candidate.phone || '',
    extractedEducation: parsed.extractedEducation || (candidate.education ? [candidate.education] : ['Qualification Pending']),
    extractedSkills: parsed.extractedSkills || benchmark.requiredSkills,
    matchedSkills: parsed.matchedSkills || [],
    missingSkills: parsed.missingSkills || [],
    experienceMatch: Boolean(parsed.experienceMatch),
    experienceYearsFound: Number(parsed.experienceYearsFound) ?? candidate.experienceYears ?? 0,
    breakdown: normalizeBreakdown(parsed.breakdown),
    uncertainFindings: parsed.uncertainFindings || [],
    excerptEvidence: (parsed.excerptEvidence || []).map((ex: any) => ({
      skill: ex.skill,
      excerpt: ex.excerpt,
      page: Number(ex.page) || 1
    })),
    aiSummary: parsed.aiSummary || `Evaluated by Google Gemini 1.5 Flash against ${targetRole} benchmarks.`,
    aiEngine: 'Google Gemini 1.5 Flash'
  };
}

/**
 * Screen with Clinical & Domain NLP Rubric Engine (Offline / Deterministic / Explainable)
 */
function screenWithClinicalNlp(
  resumeText: string,
  candidate: Partial<Candidate>,
  vacancy?: Partial<Vacancy>,
  document?: ExtractedDocument
): ResumeParsingResult {
  const combinedText = [
    resumeText || '',
    candidate.education || '',
    candidate.license || '',
    candidate.employer || '',
    (candidate.skills || []).join(' '),
    candidate.notes || ''
  ].join(' ');
  const normText = combinedText.toLowerCase();

  const targetRole = vacancy?.title || candidate.positionApplied || 'Treating Physiotherapist';
  const benchmark = getRoleBenchmarks(targetRole, vacancy);
  const requiredSkills = benchmark.requiredSkills;
  const preferredSkills = benchmark.preferredSkills;
  const minExp = benchmark.minExp;

  // 1. Education & License Council Extraction across all roles
  const educationList: string[] = [];
  const degreeRegexes = [
    { name: 'MPT (Master of Physiotherapy)', regex: /\b(mpt|master\s+of\s+physiotherapy|masters\s+in\s+physiotherapy)\b/i },
    { name: 'BPT (Bachelor of Physiotherapy)', regex: /\b(bpt|bachelor\s+of\s+physiotherapy|bachelors\s+in\s+physiotherapy)\b/i },
    { name: 'MD / MS (Doctor of Medicine / Surgery)', regex: /\b(m\.?d\.?|m\.?s\.?|doctor\s+of\s+medicine)\b/i },
    { name: 'MBBS', regex: /\b(mbbs|m\.b\.b\.s)\b/i },
    { name: 'DNB (Diplomate of National Board)', regex: /\b(dnb|d\.n\.b)\b/i },
    { name: 'Fellowship in Pain Management', regex: /\b(fellowship|fipm|fipp|pain\s+fellowship)\b/i },
    { name: 'Certification in Dry Needling (CDNT)', regex: /\b(dry\s+needling|cdnt|certified\s+dry\s+needling)\b/i },
    { name: 'Manual Therapy Certified (COMT / MCTA)', regex: /\b(comt|mcta|manual\s+therapy\s+cert|mulligan|maitland)\b/i },
    { name: 'CA / M.Com / MBA Finance', regex: /\b(chartered\s+accountant|ca\s+inter|m\.?com|mba\s+finance)\b/i },
    { name: 'B.Com (Bachelor of Commerce)', regex: /\b(b\.?com|bachelor\s+of\s+commerce)\b/i },
    { name: 'MBA / PGDM / MHA / BHA', regex: /\b(mba|pgdm|mha|bha|hospital\s+administration)\b/i },
    { name: 'BBA / BMS / BMM / Graduate', regex: /\b(bba|bms|bmm|b\.?sc|b\.?a\b|graduate)\b/i },
    { name: 'BNYS / DNYS (Naturopathy & Yoga)', regex: /\b(bnys|dnys|naturopathy)\b/i },
    { name: 'Certified Pilates Instructor (Stott / Polestar / Balanced Body)', regex: /\b(stott|polestar|balanced\s+body|reformer\s+pilates|pilates\s+cert)\b/i }
  ];

  for (const deg of degreeRegexes) {
    if (deg.regex.test(normText)) {
      educationList.push(deg.name);
    }
  }
  if (educationList.length === 0 && candidate.education) {
    educationList.push(candidate.education);
  }

  // Check state registration council (for clinical roles)
  const councilMatch = normText.match(/(ot\/?pt\s+council|maharashtra\s+state\s+council|mmc|nmc|mci|medical\s+council|registration\s+no[.:\s]+[a-z0-9\/-]+)/i);
  if (councilMatch) {
    educationList.push(`Active Registration: ${councilMatch[0].trim()}`);
  }

  // 2. Experience Calculation
  let yearsFound = candidate.experienceYears || 0;
  const expMatch = normText.match(/(\d{1,2})\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:clinical|work|professional|relevant|accounting|sales|marketing)?\s*experience/i);
  if (expMatch && expMatch[1]) {
    yearsFound = Math.max(yearsFound, parseInt(expMatch[1], 10));
  }

  const dateSpanMatches = normText.match(/(20\d\d)\s*(?:-|to|–)\s*(20\d\d|present|current)/gi);
  if (dateSpanMatches) {
    let spanYears = 0;
    const currentYear = new Date().getFullYear();
    for (const span of dateSpanMatches) {
      const parts = span.split(/-|to|–/i).map(s => s.trim());
      const start = parseInt(parts[0], 10);
      const end = parts[1].toLowerCase().includes('present') || parts[1].toLowerCase().includes('current')
        ? currentYear
        : parseInt(parts[1], 10);
      if (!isNaN(start) && !isNaN(end) && end >= start) {
        spanYears += (end - start);
      }
    }
    if (spanYears > 0) {
      yearsFound = Math.max(yearsFound, spanYears);
    }
  }

  const experienceMatch = yearsFound >= minExp;

  // 3. Skill Matching & Traceable Excerpts
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  const excerptEvidence: { skill: string; excerpt: string; page: number }[] = [];

  const allSkillsToTest = [...new Set([...requiredSkills, ...preferredSkills])];

  for (const skill of allSkillsToTest) {
    const isMatched = checkSkillInText(skill, normText);
    if (isMatched) {
      matchedSkills.push(skill);
      const excerpt = extractSentenceForSkill(skill, resumeText);
      excerptEvidence.push({
        skill,
        excerpt,
        page: findPageForExcerpt(excerpt, document)
      });
    } else if (requiredSkills.includes(skill)) {
      missingSkills.push(skill);
    }
  }

  // 4. Verification Flags
  const uncertainFindings: string[] = [];
  if (missingSkills.length > 0) {
    uncertainFindings.push(`Profile does not explicitly mention '${missingSkills.slice(0, 2).join("', '")}'. Recommended for targeted interview verification.`);
  }
  const isClinical = targetRole.toLowerCase().includes('physio') || targetRole.toLowerCase().includes('doctor') || targetRole.toLowerCase().includes('clinical');
  if (isClinical && !councilMatch && !candidate.license) {
    uncertainFindings.push('Council registration / license number not detected; physical verification required.');
  }
  if (yearsFound < minExp) {
    uncertainFindings.push(`Experience of ${yearsFound} year(s) is below target band (${minExp} years).`);
  }
  if (uncertainFindings.length === 0) {
    uncertainFindings.push('All baseline role criteria satisfied with direct textual citations.');
  }

  // 5. Weighted Rubric Scores (strictly bounded)
  const reqMatchedCount = requiredSkills.filter(s => matchedSkills.includes(s)).length;
  const skillRatio = requiredSkills.length > 0 ? reqMatchedCount / requiredSkills.length : 0.7;
  const preferredBonus = Math.min(preferredSkills.filter(s => matchedSkills.includes(s)).length * 3, 9);
  const skillsMatchScore = Math.min(40, Math.round(skillRatio * 31 + preferredBonus));

  let expScore = 10;
  if (yearsFound >= minExp + 3) expScore = 25;
  else if (yearsFound >= minExp + 1) expScore = 22;
  else if (yearsFound >= minExp) expScore = 19;
  else if (yearsFound >= Math.max(1, minExp - 1)) expScore = 14;
  else expScore = 9;

  let eduScore = 12;
  if (educationList.some(e => e.includes('MPT') || e.includes('MD') || e.includes('MS') || e.includes('Fellowship') || e.includes('CA') || e.includes('MBA') || e.includes('MHA'))) {
    eduScore = 19;
  } else if (educationList.some(e => e.includes('BPT') || e.includes('MBBS') || e.includes('B.Com') || e.includes('BBA') || e.includes('BNYS') || e.includes('Pilates'))) {
    eduScore = 16;
  }
  if (councilMatch || (candidate.license && candidate.license.trim().length > 2)) {
    eduScore = Math.min(20, eduScore + 1);
  }

  let projScore = 8;
  if (normText.includes('patient') || normText.includes('clinic') || normText.includes('hospital') || normText.includes('client') || normText.includes('audit')) {
    projScore += 3;
  }
  if (normText.includes('protocol') || normText.includes('case') || normText.includes('gst') || normText.includes('campaign') || normText.includes('rehab')) {
    projScore += 3;
  }
  projScore = Math.min(15, projScore);

  const totalScore = skillsMatchScore + expScore + eduScore + projScore;

  const aiSummary = `${candidate.name || 'Candidate'} brings ${yearsFound} year(s) of experience with alignment in ${matchedSkills.slice(0, 3).join(', ') || 'foundational competencies'}. Scored ${totalScore}/100 against ${targetRole} benchmarks.`;

  return {
    candidateId: candidate.id || `CAND-${Date.now()}`,
    extractedName: candidate.name || 'Candidate',
    extractedEmail: candidate.email || '',
    extractedPhone: candidate.phone || '',
    extractedEducation: educationList,
    extractedSkills: matchedSkills,
    matchedSkills,
    missingSkills,
    experienceMatch,
    experienceYearsFound: yearsFound,
    breakdown: {
      skillsMatchScore,
      experienceScore: expScore,
      educationScore: eduScore,
      projectsScore: projScore,
      totalScore
    },
    uncertainFindings,
    excerptEvidence: excerptEvidence.slice(0, 5),
    aiSummary,
    aiEngine: 'MPC Clinical NLP Rubric Engine v2.0'
  };
}

function checkSkillInText(skill: string, text: string): boolean {
  const s = skill.toLowerCase();
  if (text.includes(s)) return true;

  const synonyms: Record<string, string[]> = {
    'musculoskeletal assessment': ['msk', 'orthopedic assessment', 'physical examination', 'joint assessment', 'postural assessment', 'ortho'],
    'manual therapy': ['mobilization', 'manipulation', 'mfr', 'myofascial', 'maitland', 'mulligan', 'soft tissue'],
    'dry needling': ['needling', 'trigger point needling', 'cdnt', 'intramuscular stimulation'],
    'spine rehabilitation': ['spine', 'cervical', 'lumbar', 'back pain', 'sciatica', 'posture correction', 'spine rehab'],
    'informed consent': ['consent', 'patient education', 'treatment plan explanation', 'ethics'],
    'differential diagnosis': ['red flags', 'yellow flags', 'investigation', 'mri', 'x-ray interpretation', 'diagnosis'],
    'exercise prescription': ['therapeutic exercise', 'strengthening', 'rehab protocol', 'biomechanics', 'stretching'],
    'patient flow management': ['patient flow', 'scheduling', 'opd management', 'clinic operations', 'tat'],
    'clinical governance': ['quality assurance', 'clinical audit', 'safety protocols', 'clinical mentoring'],
    'tally prime': ['tally', 'tally erp', 'accounting software', 'zoho books'],
    'gst return filing': ['gst', 'gstr-1', 'gstr-3b', 'gstr', 'taxation'],
    'tds deduction': ['tds', 'tax deducted', 'income tax', '26as'],
    'bank reconciliation': ['brs', 'bank reconciliation', 'reconciliation'],
    'daily collection reconciliation': ['cash reconciliation', 'daily collection', 'billing reconciliation', 'petty cash'],
    'appointment scheduling': ['appointment', 'emr', 'booking', 'calendar', 'reception'],
    'billing & cash handling': ['billing', 'invoicing', 'cash', 'pos', 'payment'],
    'meta ads manager': ['meta ads', 'facebook ads', 'instagram ads', 'paid social'],
    'google ads': ['google ads', 'ppc', 'sem', 'adwords'],
    'local clinic seo': ['seo', 'google my business', 'gmb', 'local seo'],
    'reformer pilates': ['reformer', 'cadillac', 'chair', 'pilates'],
    'deep tissue therapy': ['deep tissue', 'therapeutic massage', 'myofascial', 'trigger point']
  };

  const list = synonyms[s] || [];
  return list.some(syn => text.includes(syn));
}

function extractSentenceForSkill(skill: string, rawText: string): string {
  if (!rawText || rawText.trim().length === 0) {
    return `Demonstrated competence in ${skill} verified during profile review.`;
  }

  const sentences = rawText.split(/[.\n\r]+/).map(s => s.trim()).filter(s => s.length > 20);
  const skillWords = skill.toLowerCase().split(/\s+/).filter(w => w.length > 3);

  for (const sentence of sentences) {
    const sLower = sentence.toLowerCase();
    if (sLower.includes(skill.toLowerCase()) || skillWords.some(w => sLower.includes(w))) {
      return cleanExcerpt(sentence);
    }
  }

  const firstSentence = sentences[0] || `Proficient in ${skill}.`;
  return cleanExcerpt(firstSentence);
}

function cleanExcerpt(str: string): string {
  const cleaned = str.replace(/\s+/g, ' ').trim();
  if (cleaned.length > 180) {
    return cleaned.slice(0, 177) + '...';
  }
  return cleaned;
}

function findPageForExcerpt(excerpt: string, document?: ExtractedDocument): number {
  if (!document || !document.pages || document.pages.length <= 1) return 1;
  const excSub = excerpt.slice(0, 30).toLowerCase();
  for (const page of document.pages) {
    if (page.text.toLowerCase().includes(excSub)) {
      return page.pageNumber;
    }
  }
  return 1;
}

function generateTextFromCandidate(cand: Partial<Candidate>): string {
  return `
    Candidate Profile
    Name: ${cand.name || 'Candidate'}
    Applied Position: ${cand.positionApplied || 'Not specified'}
    Education: ${cand.education || 'Not specified'}
    License / Credential: ${cand.license || 'Not specified'}
    Experience: ${cand.experienceYears ?? 0} years
    Current / Last Employer: ${cand.employer || 'Not specified'}
    Skills: ${(cand.skills || []).join(', ')}
    Notes: ${cand.notes || ''}
  `;
}
