import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { InterviewSession } from '../../src/types';
import { config } from '../config';
import Groq from 'groq-sdk';

const router = express.Router();

// Cache generated questions per (candidateId + role + round) unless force=true
const questionCache = new Map<string, { questions: { question: string; focusArea: string }[]; engine: string }>();

// POST /api/interviews/generate-questions - AI Role-Specific Interview Question Generator
router.post('/generate-questions', authenticate, async (req: AuthRequest, res) => {
  try {
    const {
      candidateId = '',
      role = 'Treating Physiotherapist',
      interviewRound = 'Technical / Clinical',
      experienceYears = 2,
      education = '',
      skills = [],
      jobDescription = '',
      force = false
    } = req.body;

    const cacheKey = `${candidateId}::${role.toLowerCase()}::${interviewRound.toLowerCase()}`;
    if (!force && questionCache.has(cacheKey)) {
      const cached = questionCache.get(cacheKey)!;
      return res.json({ success: true, ...cached, cached: true });
    }

    const prompt = `You are an expert HR & Clinical Interview Panel Lead at My Pain Clinic Global (Bandra West, Mumbai).
Generate 5 high-impact, practical interview questions tailored specifically for this candidate and role.

CANDIDATE & ROLE CONTEXT:
- Target Role: ${role}
- Interview Round: ${interviewRound}
- Candidate Experience: ${experienceYears} year(s)
- Education / Qualification: ${education || 'Not specified'}
- Candidate Skills: ${Array.isArray(skills) && skills.length > 0 ? skills.join(', ') : 'General role skills'}
${jobDescription ? `- Vacancy JD Summary: ${String(jobDescription).slice(0, 600)}` : ''}

INSTRUCTIONS:
- Make every question strictly relevant to "${role}" and the "${interviewRound}" round.
- Do NOT ask physiotherapy/medical questions if the role is non-clinical (e.g., IT Support, Accountant, Front Desk, Sales, Marketing).
- Include scenario-based and verification questions appropriate for ${experienceYears} years of experience.
- Return a valid JSON object strictly matching this schema:
{
  "questions": [
    {
      "question": "Clear, specific interview question?",
      "focusArea": "Short 2-3 word tag (e.g. Technical Depth, Case Scenario, Process & Compliance, Communication)"
    }
  ]
}`;

    const groqKey = process.env.GROQ_API_KEY || (config as any).groq?.apiKey;
    const groqModel = process.env.GROQ_MODEL || (config as any).groq?.model || 'llama-3.3-70b-versatile';
    const geminiKey = process.env.GEMINI_API_KEY || (config as any).gemini?.apiKey;

    if (groqKey && groqKey.trim().length > 10) {
      try {
        const groq = new Groq({ apiKey: groqKey });
        const completion = await groq.chat.completions.create({
          messages: [
            { role: 'system', content: 'You are an expert Interview Panel Lead. Return valid JSON only.' },
            { role: 'user', content: prompt }
          ],
          model: groqModel,
          response_format: { type: 'json_object' },
          temperature: force ? 0.5 : 0.2
        });
        const raw = completion.choices[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
            const result = {
              questions: parsed.questions.slice(0, 5).map((q: any) => ({
                question: String(q.question || ''),
                focusArea: String(q.focusArea || interviewRound)
              })),
              engine: `Groq AI (${groqModel})`
            };
            questionCache.set(cacheKey, result);
            return res.json({ success: true, ...result });
          }
        }
      } catch (err: any) {
        console.warn('[Interview Questions AI] Groq failed, falling back:', err?.message);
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
              generationConfig: { responseMimeType: 'application/json', temperature: force ? 0.5 : 0.2 }
            })
          }
        );
        if (response.ok) {
          const data: any = await response.json();
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
              const result = {
                questions: parsed.questions.slice(0, 5).map((q: any) => ({
                  question: String(q.question || ''),
                  focusArea: String(q.focusArea || interviewRound)
                })),
                engine: 'Google Gemini 1.5 Flash'
              };
              questionCache.set(cacheKey, result);
              return res.json({ success: true, ...result });
            }
          }
        }
      } catch (err: any) {
        console.warn('[Interview Questions AI] Gemini failed, falling back:', err?.message);
      }
    }

    // Fallback role-aware questions
    const fallbackQuestions = [
      {
        question: `Walk us through your core responsibilities and key achievements in your ${experienceYears} year(s) of experience relevant to ${role}.`,
        focusArea: 'Role Experience'
      },
      {
        question: `Describe a challenging situation or urgent escalation you handled in a ${role} capacity and how you resolved it.`,
        focusArea: 'Problem Solving'
      },
      {
        question: `What tools, protocols, or methodologies do you rely on daily to maintain quality and accuracy as a ${role}?`,
        focusArea: 'Technical / Process'
      },
      {
        question: `How do you communicate and coordinate with multidisciplinary teams, patients, or stakeholders during busy clinic hours?`,
        focusArea: 'Communication'
      },
      {
        question: `What motivates you to join My Pain Clinic Global (Bandra), and what do you aim to achieve in your first 90 days?`,
        focusArea: 'Culture Fit'
      }
    ];

    const fallbackResult = { questions: fallbackQuestions, engine: 'MPC Role Question Engine' };
    questionCache.set(cacheKey, fallbackResult);
    return res.json({ success: true, ...fallbackResult });
  } catch (err: any) {
    console.error('[Interview Questions AI] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to generate interview questions' });
  }
});

router.get('/', authenticate, (_req, res) => {
  res.json(db.interviewSessions);
});

router.get('/:candidateId', authenticate, (req, res) => {
  const candidateId = req.params.candidateId as string;
  const session = db.interviewSessions[candidateId];
  if (!session) {
    return res.status(404).json({ error: 'Interview session not found for this candidate' });
  }
  res.json(session);
});

router.put('/:candidateId', authenticate, (req: AuthRequest, res) => {
  const candidateId = req.params.candidateId as string;
  const assessmentData = req.body;
  const calculatedScore = Number(assessmentData.calculatedScore) || 85;
  const nextStatus = assessmentData.nextStatus || 'Salary Negotiation';

  // 1. Update candidate score & status
  const cand = db.candidates.find(c => c.id === candidateId);
  if (cand) {
    const resumeScore = cand.resumeScore || 80;
    const overall = Math.round((0.30 * resumeScore + 0.70 * calculatedScore) * 100) / 100;
    db.updateCandidate(candidateId, {
      interviewScore: calculatedScore,
      overallScore: overall,
      status: nextStatus as any
    });
  }

  // 2. Upsert interview session
  const existing = db.interviewSessions[candidateId] || {
    id: `INT-${Date.now()}`,
    candidateId,
    jobId: cand?.jobId || 'MPC-JOB-01',
    interviewerName: assessmentData.interviewerName || 'Dr. Sameer Patel',
    interviewerRole: 'Clinical Director',
    stage: assessmentData.stage || 'Technical / Clinical',
    scheduledTime: 'Today',
    durationMinutes: 40,
    mode: assessmentData.mode || 'In-person',
    status: 'Completed',
    mediaType: assessmentData.mediaType || 'audio-video',
    notes: [],
    scorecard: assessmentData.scorecard || []
  };

  const updatedSession: InterviewSession = {
    ...existing,
    ...assessmentData,
    status: 'Completed',
    candidateId
  };

  db.setInterviewSession(candidateId, updatedSession);

  // 3. Log audit event
  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || assessmentData.interviewerName || 'Interviewer',
    role: req.user?.role || 'interviewer',
    action: 'INTERVIEW_ASSESSED',
    target: `${candidateId} (${cand?.name || 'Candidate'})`,
    details: `Stage 2 interview assessed. Score: ${calculatedScore}%. Recommendation: ${assessmentData.recommendation || 'Recommend'}. Status: ${nextStatus}.`
  });

  res.json(updatedSession);
});

export default router;
