import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { Vacancy } from '../../src/types';
import { config } from '../config';
import Groq from 'groq-sdk';

const router = express.Router();

router.get('/', authenticate, (_req, res) => {
  res.json(db.vacancies);
});

router.get('/:id', authenticate, (req, res) => {
  const id = req.params.id as string;
  const vacancy = db.vacancies.find(v => v.id === id);
  if (!vacancy) return res.status(404).json({ error: 'Vacancy not found' });
  res.json(vacancy);
});

// POST /api/vacancies/generate-jd - AI Job Description & Skills Generator
router.post('/generate-jd', authenticate, async (req: AuthRequest, res) => {
  try {
    const {
      title,
      department = 'Physiotherapy & Rehabilitation',
      location = 'MPC Bandra Clinic, Mumbai',
      type = 'Full-time',
      minExperienceYears = 2,
      salaryRange = ''
    } = req.body;

    if (!title || typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Job Title is required to generate a Job Description.' });
    }

    const prompt = `You are an expert Healthcare HR Director at My Pain Clinic Global (Bandra West, Mumbai).
Write a clear, professional, well-structured Job Description (JD) and extract tailored skills for this vacancy:

- Job Title: ${title.trim()}
- Department: ${department}
- Location: ${location}
- Employment Type: ${type}
- Minimum Experience Required: ${minExperienceYears} years
- Compensation Range: ${salaryRange || 'Competitive / As per industry standards'}

Return a valid JSON object strictly matching this schema:
{
  "jobDescription": "Well-formatted multi-section JD using plain headings (Role Overview, Key Responsibilities, Required Qualifications & Credentials, What We Offer at My Pain Clinic Global) and clean bullet points (- ). Keep it crisp, practical, and ready to publish.",
  "requiredSkills": ["4 to 6 essential core skills for this exact role"],
  "preferredSkills": ["2 to 3 bonus skills"]
}`;

    const groqKey = process.env.GROQ_API_KEY || (config as any).groq?.apiKey;
    const groqModel = process.env.GROQ_MODEL || (config as any).groq?.model || 'llama-3.3-70b-versatile';
    const geminiKey = process.env.GEMINI_API_KEY || (config as any).gemini?.apiKey;

    if (groqKey && groqKey.trim().length > 10) {
      try {
        const groq = new Groq({ apiKey: groqKey });
        const completion = await groq.chat.completions.create({
          messages: [
            {
              role: 'system',
              content: 'You are an expert Healthcare HR Director. Return valid JSON only.'
            },
            { role: 'user', content: prompt }
          ],
          model: groqModel,
          response_format: { type: 'json_object' },
          temperature: 0.3
        });
        const content = completion.choices[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          return res.json({
            success: true,
            jobDescription: parsed.jobDescription || '',
            requiredSkills: Array.isArray(parsed.requiredSkills) ? parsed.requiredSkills : [],
            preferredSkills: Array.isArray(parsed.preferredSkills) ? parsed.preferredSkills : [],
            engine: `Groq AI (${groqModel})`
          });
        }
      } catch (err: any) {
        console.warn('[JD Generator] Groq failed, falling back:', err?.message);
      }
    }

    if (geminiKey && geminiKey.trim().length > 10) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.3 }
            })
          }
        );
        if (response.ok) {
          const data: any = await response.json();
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw);
            return res.json({
              success: true,
              jobDescription: parsed.jobDescription || '',
              requiredSkills: Array.isArray(parsed.requiredSkills) ? parsed.requiredSkills : [],
              preferredSkills: Array.isArray(parsed.preferredSkills) ? parsed.preferredSkills : [],
              engine: 'Google Gemini 1.5 Flash'
            });
          }
        }
      } catch (err: any) {
        console.warn('[JD Generator] Gemini failed, falling back to template:', err?.message);
      }
    }

    // Structured fallback template
    const fallbackJd = `Role Overview
My Pain Clinic Global (${location}) is seeking a dedicated ${title.trim()} (${type}) to join our ${department} team.

Key Responsibilities
- Deliver high-standard patient care and operational excellence aligned with My Pain Clinic Global protocols.
- Collaborate with multidisciplinary clinical specialists, physiotherapists, and clinic operations staff.
- Maintain accurate documentation, compliance, and timely reporting for all assigned cases.

Required Qualifications & Experience
- Minimum ${minExperienceYears} year(s) of relevant experience in ${department}.
- Relevant degree, diploma, or council registration as applicable to ${title.trim()}.
- Strong communication, patient empathy, and problem-solving skills.

Compensation & Benefits
- ${salaryRange || 'Competitive monthly compensation based on experience & clinical expertise'}.
- Opportunity to work at Bandra West's premier multidisciplinary pain & spine rehabilitation center.`;

    return res.json({
      success: true,
      jobDescription: fallbackJd,
      requiredSkills: ['Domain Expertise', 'Patient & Team Communication', 'Protocol Compliance', 'Documentation'],
      preferredSkills: ['Healthcare Clinic Experience', 'Multilingual Fluency'],
      engine: 'MPC HR Template Engine'
    });
  } catch (err: any) {
    console.error('[JD Generator] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to generate Job Description' });
  }
});

router.post('/', authenticate, (req: AuthRequest, res) => {
  const body = req.body;
  const newVacancy: Vacancy = {
    id: body.id || `MPC-JOB-${String(db.vacancies.length + 1).padStart(2, '0')}`,
    title: body.title || 'Treating Physiotherapist',
    titleHi: body.titleHi || body.title || 'फिजियोथेरेपिस्ट',
    department: body.department || 'Physiotherapy & Rehabilitation',
    departmentHi: body.departmentHi || 'फिजियोथेरेपी',
    location: body.location || 'MPC Bandra Clinic, Mumbai',
    type: body.type || 'Full-time',
    minExperienceYears: Number(body.minExperienceYears) || 2,
    salaryRange: body.salaryRange || '₹35,000 - ₹55,000 / month',
    requiredSkills: body.requiredSkills || ['Clinical Assessment', 'Patient Care'],
    preferredSkills: body.preferredSkills || ['Manual Therapy'],
    openPositions: Number(body.openPositions) || 1,
    status: body.status || 'Active',
    jobDescription: body.jobDescription || undefined,
    createdDate: new Date().toISOString().split('T')[0],
    closingDate: body.closingDate || '2026-12-31',
    weights: body.weights || {
      resumeMatch: 30,
      technicalKnowledge: 30,
      problemSolving: 20,
      communication: 10,
      culturalFit: 10
    }
  };

  db.addVacancy(newVacancy);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'VACANCY_CREATED',
    target: `${newVacancy.id} (${newVacancy.title})`,
    details: `Created vacancy with ${newVacancy.openPositions} open position(s) at ${newVacancy.location}.`
  });

  res.status(201).json(newVacancy);
});

router.put('/:id', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const updated = db.updateVacancy(id, req.body);
  if (!updated) return res.status(404).json({ error: 'Vacancy not found' });

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'VACANCY_UPDATED',
    target: `${updated.id} (${updated.title})`,
    details: `Updated criteria and rubric weights.`
  });

  res.json(updated);
});

export default router;
