import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { InterviewSession } from '../../src/types';
import { config } from '../config';
import Groq from 'groq-sdk';

const router = express.Router();

const uploadDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const mediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.webm';
    const safeId = String(req.params.candidateId || 'cand').replace(/[^a-zA-Z0-9-_]/g, '');
    cb(null, `interview-${safeId}-${Date.now()}${ext}`);
  }
});

const mediaUpload = multer({
  storage: mediaStorage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB max for audio/video
});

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

// POST /api/interviews/:candidateId/upload-media - Save recorded audio/video & transcribe with Whisper
router.post('/:candidateId/upload-media', authenticate, mediaUpload.single('media'), async (req: AuthRequest, res) => {
  try {
    const candidateId = req.params.candidateId as string;
    if (!req.file) {
      return res.status(400).json({ error: 'No audio or video recording file provided.' });
    }

    const recordedMediaUrl = `/uploads/${req.file.filename}`;
    let transcriptEn = '';
    let engine = 'Saved Audio/Video';

    const groqKey = process.env.GROQ_API_KEY || (config as any).groq?.apiKey;
    if (groqKey && groqKey.trim().length > 10) {
      try {
        const groq = new Groq({ apiKey: groqKey });
        const transcription = await groq.audio.transcriptions.create({
          file: fs.createReadStream(req.file.path),
          model: 'whisper-large-v3-turbo',
          response_format: 'text'
        });
        const text = typeof transcription === 'string' ? transcription : (transcription as any)?.text || '';
        if (text.trim()) {
          transcriptEn = text.trim();
          engine = 'Groq Whisper (whisper-large-v3-turbo)';
        }
      } catch (whisperErr: any) {
        console.warn('[Interview Media] Whisper transcription failed:', whisperErr?.message);
      }
    }

    if (!transcriptEn) {
      transcriptEn = `[Audio/Video recording saved: ${req.file.originalname}. Whisper transcription unavailable or audio was silent.]`;
    }

    const cand = db.candidates.find(c => c.id === candidateId);
    const existing: InterviewSession = db.interviewSessions[candidateId] || {
      id: `INT-${Date.now()}`,
      candidateId,
      jobId: cand?.jobId || 'MPC-JOB-01',
      interviewerName: req.user?.name || 'Interview Panel',
      interviewerRole: 'Interviewer',
      stage: 'Technical / Clinical',
      scheduledTime: 'Today',
      durationMinutes: 40,
      mode: 'In-person',
      status: 'In Progress',
      mediaType: 'audio-video',
      notes: [],
      scorecard: []
    };

    const updatedSession: InterviewSession = {
      ...existing,
      recordedMediaUrl,
      transcriptEn
    };

    db.setInterviewSession(candidateId, updatedSession);

    db.logAudit({
      userId: req.user?.id || 'USR-CURRENT',
      userName: req.user?.name || 'Interviewer',
      role: req.user?.role || 'interviewer',
      action: 'INTERVIEW_MEDIA_TRANSCRIBED',
      target: `${candidateId} (${cand?.name || 'Candidate'})`,
      details: `Saved recording (${req.file.filename}) and generated transcript via ${engine}.`
    });

    res.json({
      success: true,
      recordedMediaUrl,
      transcriptEn,
      engine
    });
  } catch (err: any) {
    console.error('[Interview Media Upload] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to save & transcribe interview recording' });
  }
});

// POST /api/interviews/:candidateId/extract-answers - Map spoken audio transcript into Q1..Q5 answer boxes
router.post('/:candidateId/extract-answers', authenticate, async (req: AuthRequest, res) => {
  try {
    const candidateId = req.params.candidateId as string;
    const existing = db.interviewSessions[candidateId];
    const {
      transcript = existing?.transcriptEn || '',
      questions = []
    } = req.body;

    if (!transcript || transcript.startsWith('[Audio/Video recording saved') || transcript.startsWith('No interview transcript')) {
      return res.json({ success: true, answers: {}, message: 'No spoken transcript available to map.' });
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'questions array is required' });
    }

    const qList = questions
      .map((q: any, idx: number) => `Question ${idx}: ${typeof q === 'string' ? q : q.question}`)
      .join('\n');

    const prompt = `You are an expert HR Interview Scribe at My Pain Clinic Global.
Read the following speech-to-text interview transcript and extract the candidate's spoken answer for each numbered interview question.

INTERVIEW QUESTIONS:
${qList}

SPEECH-TO-TEXT TRANSCRIPT:
"""
${String(transcript).slice(0, 14000)}
"""

RULES:
- For each question index ("0", "1", "2", ...), summarize clearly and concisely what the candidate answered in the transcript.
- Preserve specific clinical, technical, or operational terms the candidate mentioned.
- If a question was NOT asked or answered in the transcript, set its value to "" (empty string). Do NOT invent answers.
- Return valid JSON strictly matching:
{
  "answers": {
    "0": "Candidate's extracted answer for Question 0...",
    "1": ""
  }
}`;

    const groqKey = process.env.GROQ_API_KEY || (config as any).groq?.apiKey;
    const groqModel = process.env.GROQ_MODEL || (config as any).groq?.model || 'llama-3.3-70b-versatile';
    let mappedAnswers: Record<string, string> = {};

    if (groqKey && groqKey.trim().length > 10) {
      try {
        const groq = new Groq({ apiKey: groqKey });
        const completion = await groq.chat.completions.create({
          messages: [
            { role: 'system', content: 'You are an accurate interview scribe. Return valid JSON only.' },
            { role: 'user', content: prompt }
          ],
          model: groqModel,
          response_format: { type: 'json_object' },
          temperature: 0
        });
        const raw = completion.choices[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.answers && typeof parsed.answers === 'object') {
            mappedAnswers = parsed.answers;
          }
        }
      } catch (err: any) {
        console.warn('[Extract Answers] Groq failed:', err?.message);
      }
    }

    if (Object.keys(mappedAnswers).length === 0) {
      // Fallback: place transcript summary in first question if AI unavailable
      mappedAnswers = { '0': String(transcript).slice(0, 500) };
    }

    if (existing) {
      db.setInterviewSession(candidateId, {
        ...existing,
        answers: { ...(existing.answers || {}), ...mappedAnswers } as any
      });
    }

    res.json({ success: true, answers: mappedAnswers });
  } catch (err: any) {
    console.error('[Extract Answers] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to extract answers from transcript' });
  }
});

// POST /api/interviews/:candidateId/evaluate - AI Interview Judge (Evaluates transcript + Q&A + ratings)
router.post('/:candidateId/evaluate', authenticate, async (req: AuthRequest, res) => {
  try {
    const candidateId = req.params.candidateId as string;
    const cand = db.candidates.find(c => c.id === candidateId);
    const existing = db.interviewSessions[candidateId];

    const {
      transcript = existing?.transcriptEn || '',
      answers = existing?.answers || {},
      questions = [],
      ratings = existing?.ratings || {},
      role = cand?.positionApplied || 'Candidate',
      candidateName = cand?.name || 'Candidate',
      strengths = existing?.strengths || '',
      concerns = existing?.concerns || '',
      interviewRound = existing?.stage || 'Technical / Clinical'
    } = req.body;

    // Format Q&A pairs cleanly
    const qaLines = Object.entries(answers || {})
      .filter(([, ans]) => String(ans || '').trim().length > 0)
      .map(([idxStr, ans]) => {
        const idx = Number(idxStr);
        const qText = questions[idx]?.question || `Question ${idx + 1}`;
        return `- ${qText}\n  Candidate Response: ${ans}`;
      })
      .join('\n');

    const hasTranscript = Boolean(transcript && !transcript.startsWith('[Audio/Video recording saved') && !transcript.startsWith('No interview transcript'));
    const hasQa = qaLines.trim().length > 0;

    const prompt = `You are the Lead Interview Judge & Hiring Auditor at My Pain Clinic Global (Bandra West, Mumbai).
Evaluate this candidate's actual interview performance objectively and strictly based ONLY on the evidence below.

CANDIDATE & ROLE:
- Name: ${candidateName}
- Applied Role: ${role}
- Interview Round: ${interviewRound}
- Interviewer Ratings (1-5): ${JSON.stringify(ratings)}
- Interviewer Observed Strengths: ${strengths || 'None noted'}
- Interviewer Concerns / Gaps: ${concerns || 'None noted'}

RECORDED INTERVIEW Q&A RESPONSES:
${hasQa ? qaLines : 'No written Q&A responses recorded.'}

SPEECH-TO-TEXT AUDIO TRANSCRIPT:
${hasTranscript ? String(transcript).slice(0, 12000) : 'No spoken transcript recorded.'}

INSTRUCTIONS:
- Judge the candidate honestly based on the depth, accuracy, and clarity of their answers and transcript.
- If very little evidence or weak answers were provided, give a conservative score and clearly flag what needs verification.
- Return a valid JSON object strictly matching this schema:
{
  "summary": "2-3 sentence objective AI judgment of the candidate's interview performance for ${role}.",
  "strengths": ["Up to 3 specific strengths observed from their answers/transcript"],
  "recommendations": ["Up to 3 actionable hiring / verification recommendations"],
  "verdict": "Strong Hire" | "Recommended" | "Borderline / Needs Review" | "Not Recommended",
  "suggestedScore": 75
}`;

    const groqKey = process.env.GROQ_API_KEY || (config as any).groq?.apiKey;
    const groqModel = process.env.GROQ_MODEL || (config as any).groq?.model || 'llama-3.3-70b-versatile';
    const geminiKey = process.env.GEMINI_API_KEY || (config as any).gemini?.apiKey;

    let aiSummaryObj: any = null;

    if (groqKey && groqKey.trim().length > 10) {
      try {
        const groq = new Groq({ apiKey: groqKey });
        const completion = await groq.chat.completions.create({
          messages: [
            { role: 'system', content: 'You are an objective Interview Judge. Return valid JSON only.' },
            { role: 'user', content: prompt }
          ],
          model: groqModel,
          response_format: { type: 'json_object' },
          temperature: 0.1
        });
        const raw = completion.choices[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw);
          aiSummaryObj = {
            summary: parsed.summary || 'AI evaluation completed.',
            strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
            recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 4) : [],
            verdict: parsed.verdict || 'Borderline / Needs Review',
            suggestedScore: Math.min(100, Math.max(0, Math.round(Number(parsed.suggestedScore) || 0))),
            engine: `Groq AI (${groqModel})`
          };
        }
      } catch (err: any) {
        console.warn('[Interview Judge AI] Groq failed, falling back:', err?.message);
      }
    }

    if (!aiSummaryObj && geminiKey && geminiKey.trim().length > 10) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
            })
          }
        );
        if (response.ok) {
          const data: any = await response.json();
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw);
            aiSummaryObj = {
              summary: parsed.summary || 'AI evaluation completed.',
              strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
              recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 4) : [],
              verdict: parsed.verdict || 'Borderline / Needs Review',
              suggestedScore: Math.min(100, Math.max(0, Math.round(Number(parsed.suggestedScore) || 0))),
              engine: 'Google Gemini 1.5 Flash'
            };
          }
        }
      } catch (err: any) {
        console.warn('[Interview Judge AI] Gemini failed, falling back:', err?.message);
      }
    }

    if (!aiSummaryObj) {
      const ratingVals = Object.values(ratings || {}).map(Number).filter(n => n > 0);
      const avgPct = ratingVals.length > 0 ? Math.round((ratingVals.reduce((a, b) => a + b, 0) / (ratingVals.length * 5)) * 100) : 50;
      aiSummaryObj = {
        summary: `${candidateName} completed the ${interviewRound} interview for ${role} with an average panel rating of ${avgPct}%. ${hasQa || hasTranscript ? 'Responses were recorded for review.' : 'No spoken transcript or Q&A notes were captured.'}`,
        strengths: strengths ? [strengths] : ['Panel assessment recorded'],
        recommendations: concerns ? [concerns, 'Review interview scorecard before final offer'] : ['Proceed based on panel recommendation'],
        verdict: avgPct >= 80 ? 'Strong Hire' : avgPct >= 65 ? 'Recommended' : 'Borderline / Needs Review',
        suggestedScore: avgPct,
        engine: 'MPC Interview Rubric Engine'
      };
    }

    if (existing) {
      db.setInterviewSession(candidateId, {
        ...existing,
        aiSummary: aiSummaryObj
      });
    }

    res.json({ success: true, aiSummary: aiSummaryObj });
  } catch (err: any) {
    console.error('[Interview Judge AI] Error:', err);
    res.status(500).json({ error: err?.message || 'Failed to evaluate interview with AI' });
  }
});

router.put('/:candidateId', authenticate, (req: AuthRequest, res) => {
  const candidateId = req.params.candidateId as string;
  const assessmentData = req.body;
  const calculatedScore = Number.isFinite(Number(assessmentData.calculatedScore))
    ? Number(assessmentData.calculatedScore)
    : 0;
  const nextStatus = assessmentData.nextStatus || 'Salary Negotiation';

  // 1. Update candidate score & status
  const cand = db.candidates.find(c => c.id === candidateId);
  if (cand) {
    const resumeScore = cand.resumeScore || 0;
    const overall = Math.round((0.30 * resumeScore + 0.70 * calculatedScore) * 100) / 100;
    db.updateCandidate(candidateId, {
      interviewScore: calculatedScore,
      overallScore: overall,
      status: nextStatus as any
    });
  }

  // 2. Upsert interview session (preserving recorded media, transcript & AI summary if already saved)
  const existing: InterviewSession = db.interviewSessions[candidateId] || {
    id: `INT-${Date.now()}`,
    candidateId,
    jobId: cand?.jobId || 'MPC-JOB-01',
    interviewerName: assessmentData.interviewerName || 'Interview Panel',
    interviewerRole: 'Interviewer',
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
    recordedMediaUrl: assessmentData.recordedMediaUrl || existing.recordedMediaUrl,
    transcriptEn: assessmentData.transcriptEn || existing.transcriptEn,
    aiSummary: assessmentData.aiSummary || existing.aiSummary,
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
