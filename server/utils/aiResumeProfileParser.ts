import { extractTextFromBuffer } from './resumeExtractor';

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
}

export function inferDepartmentFromRole(role: string): string {
  const r = (role || '').toLowerCase();
  if (r.includes('physio') || r.includes('pilates') || r.includes('wellness') || r.includes('rehab')) {
    return 'Physiotherapy & Rehabilitation';
  }
  if (r.includes('doctor') || r.includes('physician') || r.includes('clinical director') || r.includes('mbbs') || r.includes('md')) {
    return 'Clinical Medicine & Pain Management';
  }
  if (r.includes('front desk') || r.includes('reception') || r.includes('coordinator') || r.includes('patient relations')) {
    return 'Front Desk & Patient Relations';
  }
  if (r.includes('account') || r.includes('finance') || r.includes('billing') || r.includes('ca ') || r.includes('tally')) {
    return 'Finance & Accounts';
  }
  if (r.includes('sales') || r.includes('business dev') || r.includes('marketing')) {
    return 'Sales & Marketing';
  }
  return 'Clinic Operations & Administration';
}

function inferRoleFallback(textLower: string): string {
  if (textLower.includes('senior physiotherapist') || textLower.includes('senior physical therapist')) return 'Senior Treating Physiotherapist';
  if (textLower.includes('physiotherap') || textLower.includes('physical therap') || textLower.includes('bpt') || textLower.includes('mpt') || textLower.includes('dpt')) return 'Treating Physiotherapist';
  if (textLower.includes('clinical director') || textLower.includes('medical director')) return 'Clinical Director';
  if (textLower.includes('consulting doctor') || textLower.includes('mbbs') || textLower.includes('md ') || textLower.includes('pain physician')) return 'Consulting Doctor';
  if (textLower.includes('accountant') || textLower.includes('tally') || textLower.includes('gst') || textLower.includes('b.com') || textLower.includes('chartered accountant')) return 'Accountant';
  if (textLower.includes('front desk') || textLower.includes('receptionist') || textLower.includes('patient coordinator')) return 'Front Desk Executive';
  if (textLower.includes('marketing')) return 'Marketing Manager';
  if (textLower.includes('sales') || textLower.includes('business development')) return 'Sales Executive';
  if (textLower.includes('floor manager') || textLower.includes('clinic manager') || textLower.includes('operations manager')) return 'Floor Manager';
  if (textLower.includes('pilates')) return 'Pilates Instructor';
  if (textLower.includes('wellness')) return 'Wellness Therapist';
  return 'Treating Physiotherapist';
}

function normalizeNameSpacing(rawName: string): string {
  const trimmed = (rawName || '').trim();
  // Collapse spaced-out OCR headers like "T H E O   B A I L E Y"
  if (/^(?:[A-Za-z]\s+){3,}[A-Za-z]/.test(trimmed)) {
    return trimmed
      .split(/\s{2,}/)
      .map(word => word.replace(/\s+/g, ''))
      .join(' ')
      .replace(/\b\w+/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  }
  return trimmed;
}

/**
 * Trained multi-format AI resume parser supporting:
 * - Clinical (Physiotherapist, Doctor, Director, Wellness, Pilates)
 * - Non-Clinical (Front Desk, Accountant, Sales, Marketing, Floor Manager)
 * - Fresher/Student vs Experienced Chronological CVs
 * - Scanned/OCR noisy text & international/Indian formats
 */
export async function parseResumeWithTrainedAI(
  buffer: Buffer,
  filename: string
): Promise<{
  rawText: string;
  engine: string;
  extracted: ParsedResumeProfile;
}> {
  const doc = await extractTextFromBuffer(buffer, filename);
  const rawText = (doc?.text || '').trim();
  const textLower = rawText.toLowerCase();

  // Deterministic regex baseline
  const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}/);
  const expMatch = rawText.match(/(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s*(?:of)?\s*(?:clinical|work|professional|relevant|post-qualification)?\s*(?:experience)?/i);

  const fallbackRole = inferRoleFallback(textLower);
  const fallbackName = filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();

  let extracted: ParsedResumeProfile = {
    name: '',
    email: emailMatch ? emailMatch[0].trim() : '',
    phone: phoneMatch && phoneMatch[0].replace(/\D/g, '').length >= 8 ? phoneMatch[0].trim() : '',
    dob: '',
    city: '',
    address: '',
    positionApplied: fallbackRole,
    department: inferDepartmentFromRole(fallbackRole),
    qualification: '',
    license: '',
    experienceYears: expMatch ? Number(expMatch[1]) : '',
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
      const systemPrompt = `You are a highly trained HR Resume Extraction AI for My Pain Clinic Global (MPC).
You accurately extract structured candidate profiles from ANY resume format:
1. Clinical resumes (Physiotherapists, Doctors, Pain Specialists, Pilates/Wellness)
2. Non-clinical resumes (Front Desk Executives, Accountants, Sales, Marketing, Operations/Floor Managers)
3. Fresher / Student resumes (with clinical placements/internships) vs Experienced multi-job CVs
4. Noisy OCR / Two-column / Scanned resumes (e.g. spaced-out letters like "T H E O  B A I L E Y" -> "Theo Bailey")

EXTRACTION RULES:
- Extract ONLY facts present in the resume. Never invent emails, phones, or fake employers.
- If a name has spaced-out OCR letters (e.g. "T H E O B A I L E Y"), normalize it to proper title case ("Theo Bailey").
- Calculate "experienceYears" from stated years (e.g. "6+ years" -> 6) OR by summing non-overlapping employment date ranges up to 2026. For freshers/students with only placements/internships, use 0 or 0.5–1 if they also worked part-time.
- Match "positionApplied" to the closest role in our catalog if applicable:
  [Treating Physiotherapist, Senior Treating Physiotherapist, Consulting Doctor, Senior Consulting Doctor, Clinical Director, Floor Manager, Front Desk Executive, Sales Executive, Marketing Manager, Accountant, Wellness Therapist, Pilates Instructor]
  Otherwise use the exact job title from the resume.
- Map "department" to one of:
  [Physiotherapy & Rehabilitation, Clinical Medicine & Pain Management, Front Desk & Patient Relations, Finance & Accounts, Sales & Marketing, Clinic Operations & Administration]
- Convert annual Indian CTC (e.g. "4.8 LPA" or "₹6,00,000 p.a.") to monthly INR integer (40000 or 50000). Leave null if salary is not mentioned.
- Write "notes" as a crisp 2-sentence HR Short Profile Summary highlighting role, experience, credentials/education, and top strengths.

FEW-SHOT EXAMPLES:
Example A (Non-Clinical Accounts Resume):
Input: "ROHIT MEHTA | Mumbai | +91 9820455112 | rohit.mehta@gmail.com | B.Com, M.Com | Senior Accounts Executive at CarePlus Diagnostics (2021 - Present), Junior Accountant at Apex Clinic (2019 - 2021). Skills: Tally Prime, GST Return Filing, TDS, Bank Reconciliation, Payroll. Current CTC: 4.8 LPA. Notice: 30 days."
Output: {"name":"Rohit Mehta","email":"rohit.mehta@gmail.com","phone":"+91 9820455112","dob":"","city":"Mumbai","address":"","positionApplied":"Accountant","department":"Finance & Accounts","qualification":"M.Com, B.Com","license":"","experienceYears":7,"employer":"CarePlus Diagnostics","skills":["Tally Prime","GST Return Filing","TDS","Bank Reconciliation","Payroll"],"noticePeriod":"30 days","currentSalary":40000,"expectedSalary":null,"notes":"Experienced Accountant (M.Com, 7 yrs) with background in healthcare diagnostics and clinic finance. Proficient in Tally Prime, GST/TDS filings, payroll, and bank reconciliation."}

Example B (Scanned Clinical Resume):
Input: "Dr. Rachel Greenwald | rachel.greenwald@example.com | Minneapolis, MN | Physical Therapist | Doctor of Physical Therapy (DPT), OCS | 6+ years outpatient experience | Senior Physical Therapist at Twin Cities Sports & Orthopedic Rehabilitation (2022-Present) | Skills: Manual Therapy, Joint Mobilization, Gait Analysis, WebPT."
Output: {"name":"Dr. Rachel Greenwald","email":"rachel.greenwald@example.com","phone":"","dob":"","city":"Minneapolis","address":"","positionApplied":"Senior Treating Physiotherapist","department":"Physiotherapy & Rehabilitation","qualification":"Doctor of Physical Therapy (DPT)","license":"","experienceYears":6,"employer":"Twin Cities Sports & Orthopedic Rehabilitation","skills":["Manual Therapy","Joint Mobilization","Gait Analysis","WebPT"],"noticePeriod":"","currentSalary":null,"expectedSalary":null,"notes":"Licensed DPT & Orthopedic Clinical Specialist with 6+ years of outpatient sports and orthopedic rehabilitation experience. Skilled in manual therapy, joint mobilization, gait analysis, and WebPT EMR documentation."}`;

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
  "experienceYears": number or null,
  "employer": "",
  "skills": [],
  "noticePeriod": "",
  "currentSalary": number or null,
  "expectedSalary": number or null,
  "notes": "2-sentence HR Short Profile Summary"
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
          const pos = typeof parsed.positionApplied === 'string' && parsed.positionApplied.trim()
            ? parsed.positionApplied.trim()
            : extracted.positionApplied;
          const dept = typeof parsed.department === 'string' && parsed.department.trim()
            ? parsed.department.trim()
            : inferDepartmentFromRole(pos);

          extracted = {
            name: normalizeNameSpacing(typeof parsed.name === 'string' ? parsed.name : extracted.name),
            email: typeof parsed.email === 'string' && parsed.email.trim() ? parsed.email.trim() : extracted.email,
            phone: typeof parsed.phone === 'string' && parsed.phone.trim() ? parsed.phone.trim() : extracted.phone,
            dob: typeof parsed.dob === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dob.trim()) ? parsed.dob.trim() : '',
            city: typeof parsed.city === 'string' ? parsed.city.trim() : '',
            address: typeof parsed.address === 'string' ? parsed.address.trim() : '',
            positionApplied: pos,
            department: dept,
            qualification: typeof parsed.qualification === 'string' ? parsed.qualification.trim() : '',
            license: typeof parsed.license === 'string' ? parsed.license.trim() : '',
            experienceYears: parsed.experienceYears !== null && parsed.experienceYears !== undefined && !isNaN(Number(parsed.experienceYears))
              ? Number(parsed.experienceYears)
              : extracted.experienceYears,
            employer: typeof parsed.employer === 'string' ? parsed.employer.trim() : '',
            skills: Array.isArray(parsed.skills) ? parsed.skills.map((s: any) => String(s).trim()).filter(Boolean) : [],
            noticePeriod: typeof parsed.noticePeriod === 'string' ? parsed.noticePeriod.trim() : '',
            currentSalary: parsed.currentSalary !== null && parsed.currentSalary !== undefined && !isNaN(Number(parsed.currentSalary)) && Number(parsed.currentSalary) > 0
              ? Number(parsed.currentSalary)
              : '',
            expectedSalary: parsed.expectedSalary !== null && parsed.expectedSalary !== undefined && !isNaN(Number(parsed.expectedSalary)) && Number(parsed.expectedSalary) > 0
              ? Number(parsed.expectedSalary)
              : '',
            notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : ''
          };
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
