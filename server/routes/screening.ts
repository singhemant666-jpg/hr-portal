import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { extractTextFromBuffer, extractTextFromFile } from '../utils/resumeExtractor';
import { runAiResumeScreening } from '../utils/aiResumeScreening';
import { parseResumeWithTrainedAI } from '../utils/aiResumeProfileParser';

const router = express.Router();

const uploadDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const unique = `resume-${Date.now()}-${Math.floor(Math.random() * 1000)}${ext}`;
    cb(null, unique);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 } // 15MB
});

// GET screening status / configuration
router.get('/config', authenticate, (_req, res) => {
  const groqKey = process.env.GROQ_API_KEY;
  const isGroq = Boolean(groqKey && groqKey.trim().length > 10);
  const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

  const geminiKey = process.env.GEMINI_API_KEY;
  const isGemini = Boolean(geminiKey && geminiKey.trim().length > 10);

  let activeEngine = 'MPC Clinical NLP Rubric Engine v2.0';
  let activeModel = 'clinical-rubric-hybrid-v2';

  if (isGroq) {
    activeEngine = `Groq AI (${groqModel})`;
    activeModel = groqModel;
  } else if (isGemini) {
    activeEngine = 'Google Gemini 1.5 Flash';
    activeModel = 'gemini-1.5-flash';
  }

  res.json({
    groqActive: isGroq,
    groqModel,
    geminiActive: isGemini,
    engine: activeEngine,
    model: activeModel,
    timestamp: new Date().toISOString()
  });
});

// POST configure Groq API Key
router.post('/set-groq-key', authenticate, (req: AuthRequest, res) => {
  const { apiKey, model } = req.body;
  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 8) {
    return res.status(400).json({ error: 'Valid Groq API key is required (e.g. gsk_...)' });
  }

  const cleanKey = apiKey.trim();
  const cleanModel = model && typeof model === 'string' ? model.trim() : (process.env.GROQ_MODEL || 'llama-3.3-70b-versatile');

  process.env.GROQ_API_KEY = cleanKey;
  process.env.GROQ_MODEL = cleanModel;

  // Persist into .env file
  try {
    const envPath = path.resolve(__dirname, '../../.env');
    if (fs.existsSync(envPath)) {
      let envContent = fs.readFileSync(envPath, 'utf8');
      if (envContent.includes('GROQ_API_KEY=')) {
        envContent = envContent.replace(/GROQ_API_KEY=.*/, `GROQ_API_KEY=${cleanKey}`);
      } else {
        envContent += `\nGROQ_API_KEY=${cleanKey}`;
      }
      if (envContent.includes('GROQ_MODEL=')) {
        envContent = envContent.replace(/GROQ_MODEL=.*/, `GROQ_MODEL=${cleanModel}`);
      } else {
        envContent += `\nGROQ_MODEL=${cleanModel}`;
      }
      fs.writeFileSync(envPath, envContent, 'utf8');
    }
  } catch (err: any) {
    console.warn('[Screening] Could not write Groq key to .env file:', err?.message);
  }

  res.json({
    success: true,
    message: 'Groq AI activated successfully.',
    engine: `Groq AI (${cleanModel})`,
    model: cleanModel
  });
});

// POST screen existing candidate
router.post('/screen/:candidateId', authenticate, async (req: AuthRequest, res) => {
  try {
    const candidateId = req.params.candidateId as string;
    const candidate = db.candidates.find(c => c.id === candidateId);
    if (!candidate) {
      return res.status(404).json({ error: `Candidate ${candidateId} not found` });
    }

    const vacancyId = req.body.vacancyId || candidate.jobId;
    const vacancy = db.vacancies.find(v => v.id === vacancyId) || db.vacancies[0];

    // Check if candidate has an actual file in uploads/ (prefer resumeUrl, fallback to resumeFileName)
    let extractedDoc = undefined;
    const fileCandidates = [
      candidate.resumeUrl ? path.basename(candidate.resumeUrl) : '',
      candidate.resumeFileName ? path.basename(candidate.resumeFileName) : ''
    ].filter(Boolean);
    for (const fname of fileCandidates) {
      const possiblePath = path.join(uploadDir, fname);
      if (fs.existsSync(possiblePath)) {
        try {
          extractedDoc = await extractTextFromFile(possiblePath);
          break;
        } catch (e: any) {
          console.warn('[Screening Route] Could not extract from file, using profile data:', e?.message);
        }
      }
    }

    const screeningResult = await runAiResumeScreening({
      candidate,
      vacancy,
      document: extractedDoc
    });

    // Save parsing result to DB (MySQL + memory)
    db.setParsingResult(candidateId, screeningResult);

    // Update candidate resume score and recalculate overall score
    const newResumeScore = screeningResult.breakdown.totalScore;
    const interviewScore = candidate.interviewScore;
    const overallScore = interviewScore !== undefined
      ? Math.round((0.30 * newResumeScore + 0.70 * interviewScore) * 100) / 100
      : newResumeScore;

    const updatedCandidate = db.updateCandidate(candidateId, {
      resumeScore: newResumeScore,
      overallScore
    });

    // Audit log
    db.logAudit({
      userId: req.user?.id || 'USR-CURRENT',
      userName: req.user?.name || 'HR Screener',
      role: req.user?.role || 'hr_manager',
      action: 'AI_RESUME_SCREENED',
      target: `${candidate.id} (${candidate.name})`,
      details: `AI Resume Screening completed. Engine: ${screeningResult.aiEngine || 'Clinical NLP'}. Score: ${newResumeScore}/100.`
    });

    res.json({
      success: true,
      result: screeningResult,
      candidate: updatedCandidate
    });
  } catch (err: any) {
    console.error('[Screening Route] Screening error:', err);
    res.status(500).json({ error: err?.message || 'Failed to complete AI resume screening' });
  }
});

// POST upload resume and run immediate AI screening
router.post('/upload-and-screen', authenticate, upload.single('resume'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No resume file provided' });
    }

    const candidateId = req.body.candidateId;
    const vacancyId = req.body.vacancyId;

    let candidate = candidateId ? db.candidates.find(c => c.id === candidateId) : null;
    const vacancy = vacancyId 
      ? db.vacancies.find(v => v.id === vacancyId) 
      : (candidate?.jobId ? db.vacancies.find(v => v.id === candidate.jobId) : db.vacancies[0]);

    // Extract text from the uploaded file
    const doc = await extractTextFromBuffer(req.file.buffer || fs.readFileSync(req.file.path), req.file.originalname);

    const screeningResult = await runAiResumeScreening({
      candidate: candidate || {
        name: req.body.name || req.file.originalname.replace(/\.[^/.]+$/, ''),
        positionApplied: vacancy?.title || 'Treating Physiotherapist',
        experienceYears: Number(req.body.experienceYears) || 2
      },
      vacancy,
      document: doc
    });

    const fileUrl = `/uploads/${req.file.filename}`;

    if (candidate) {
      db.setParsingResult(candidate.id, screeningResult);
      const newResumeScore = screeningResult.breakdown.totalScore;
      const interviewScore = candidate.interviewScore;
      const overallScore = interviewScore !== undefined
        ? Math.round((0.30 * newResumeScore + 0.70 * interviewScore) * 100) / 100
        : newResumeScore;

      candidate = db.updateCandidate(candidate.id, {
        resumeFileName: req.file.originalname,
        resumeUrl: fileUrl,
        resumeFileSize: `${(req.file.size / (1024 * 1024)).toFixed(2)} MB`,
        resumeScore: newResumeScore,
        overallScore
      });

      db.logAudit({
        userId: req.user?.id || 'USR-CURRENT',
        userName: req.user?.name || 'HR Screener',
        role: req.user?.role || 'hr_manager',
        action: 'AI_RESUME_UPLOADED_SCREENED',
        target: `${candidate?.id} (${candidate?.name})`,
        details: `Uploaded new CV (${req.file.originalname}). AI Score: ${newResumeScore}/100.`
      });
    }

      res.json({
      success: true,
      filename: req.file.originalname,
      fileUrl,
      size: req.file.size,
      result: screeningResult,
      candidate
    });
  } catch (err: any) {
    console.error('[Screening Route] Upload and screen error:', err);
    res.status(500).json({ error: err?.message || 'Failed to upload and screen resume' });
  }
});

// POST upload resume and extract structured candidate details for form auto-fill
router.post('/parse-resume-autofill', authenticate, upload.single('resume'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No resume file provided' });
    }

    const fileUrl = `/uploads/${req.file.filename}`;
    const buffer = req.file.buffer || fs.readFileSync(req.file.path);
    const { engine, extracted } = await parseResumeWithTrainedAI(buffer, req.file.originalname);

    res.json({
      success: true,
      filename: req.file.originalname,
      fileUrl,
      size: req.file.size,
      engine,
      extracted
    });
  } catch (err: any) {
    console.error('[Screening Route] Parse resume autofill error:', err);
    res.status(500).json({ error: err?.message || 'Failed to parse resume for auto-fill' });
  }
});

// POST AI Smart Filter & Rank Candidates for HR
router.post('/ai-filter', authenticate, async (req: AuthRequest, res) => {
  try {
    const {
      vacancyId = 'ALL',
      query = '',
      minExperience,
      maxSalary,
      maxNoticeDays,
      includeRejected = false
    } = req.body || {};

    let pool = [...db.candidates];
    if (!includeRejected) {
      pool = pool.filter(c => c.status !== 'Rejected');
    }
    if (vacancyId && vacancyId !== 'ALL') {
      pool = pool.filter(c => c.jobId === vacancyId);
    }
    if (minExperience !== undefined && minExperience !== '' && !isNaN(Number(minExperience))) {
      pool = pool.filter(c => (c.experienceYears || 0) >= Number(minExperience));
    }
    if (maxSalary !== undefined && maxSalary !== '' && !isNaN(Number(maxSalary))) {
      pool = pool.filter(c => {
        const numericSalary = Number(String(c.expectedSalary || '').replace(/[^0-9.]/g, ''));
        return isNaN(numericSalary) || numericSalary === 0 || numericSalary <= Number(maxSalary);
      });
    }
    if (maxNoticeDays !== undefined && maxNoticeDays !== '' && !isNaN(Number(maxNoticeDays))) {
      pool = pool.filter(c => {
        const numericNotice = Number(String(c.noticePeriodDays ?? '').replace(/[^0-9.]/g, ''));
        return isNaN(numericNotice) || numericNotice <= Number(maxNoticeDays);
      });
    }

    if (pool.length === 0) {
      return res.json({
        success: true,
        engine: 'MPC Filter Engine',
        summary: 'No candidates matched the selected role or numeric filters.',
        rankings: []
      });
    }

    const selectedVacancy = vacancyId && vacancyId !== 'ALL'
      ? db.vacancies.find(v => v.id === vacancyId)
      : null;

    const candidateProfiles = pool.map(c => {
      const parsing = db.parsingResults[c.id];
      const interview = db.interviewSessions[c.id];
      const v = db.vacancies.find(vac => vac.id === c.jobId);
      return {
        id: c.id,
        name: c.name,
        positionApplied: c.positionApplied,
        targetVacancy: v ? `${v.title} (Required: ${(v.requiredSkills || []).join(', ')})` : c.positionApplied,
        education: c.education,
        experienceYears: c.experienceYears,
        expectedSalary: c.expectedSalary,
        noticePeriodDays: c.noticePeriodDays,
        skills: parsing?.extractedSkills || c.skills || [],
        matchedSkills: parsing?.matchedSkills || [],
        missingSkills: parsing?.missingSkills || [],
        resumeScore: c.resumeScore ?? parsing?.breakdown?.totalScore ?? null,
        interviewScore: c.interviewScore ?? null,
        overallScore: c.overallScore ?? null,
        status: c.status,
        aiSummary: parsing?.aiSummary || interview?.aiSummary?.overviewEn || ''
      };
    });

    const groqKey = process.env.GROQ_API_KEY?.trim();
    const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
    let aiRankings: Array<{
      candidateId: string;
      aiFitScore: number;
      matchTier: 'Top Pick' | 'Strong Fit' | 'Moderate Fit' | 'Low Fit';
      matchedHighlights: string[];
      concerns: string[];
      aiVerdict: string;
    }> = [];
    let executiveSummary = '';
    let engineUsed = 'MPC Clinical Rubric Ranker';

    if (groqKey && groqKey.length > 10) {
      try {
        const prompt = `You are a senior HR & Clinical Recruitment AI for My Pain Clinic Global (MPC).
Your task is to filter and rank the candidate pool below to help HR immediately identify the best candidate(s).

${selectedVacancy ? `Target Vacancy: ${selectedVacancy.title} (${selectedVacancy.department})
Required Skills: ${(selectedVacancy.requiredSkills || []).join(', ')}
Salary Band: ${selectedVacancy.salaryRange || 'Market standard'}` : 'Evaluating across each candidate\'s applied vacancy.'}

HR Filter Criteria / Instructions: ${query ? `"${query}"` : 'Find the strongest overall candidates based on skills, experience, resume score, interview score, and notice period.'}

Candidate Pool (${candidateProfiles.length} applicants):
${JSON.stringify(candidateProfiles, null, 2)}

Return ONLY valid JSON with this exact schema (no markdown fences):
{
  "summary": "1-2 sentence executive summary for HR naming the top recommended candidate(s) and why",
  "rankings": [
    {
      "candidateId": "exact candidate id",
      "aiFitScore": 0-100 integer,
      "matchTier": "Top Pick" | "Strong Fit" | "Moderate Fit" | "Low Fit",
      "matchedHighlights": ["2-3 short specific strengths"],
      "concerns": ["0-2 short gaps or risks if any"],
      "aiVerdict": "1 concise sentence recommendation for HR"
    }
  ]
}
Sort rankings by aiFitScore descending and include EVERY candidate from the pool.`;

        const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: groqModel,
            messages: [
              { role: 'system', content: 'You are an expert HR candidate ranking assistant. Always return strictly valid JSON.' },
              { role: 'user', content: prompt }
            ],
            temperature: 0.15,
            response_format: { type: 'json_object' }
          })
        });

        if (resp.ok) {
          const data: any = await resp.json();
          const content = data?.choices?.[0]?.message?.content;
          if (content) {
            const parsed = JSON.parse(content);
            if (Array.isArray(parsed.rankings)) {
              aiRankings = parsed.rankings;
              executiveSummary = parsed.summary || '';
              engineUsed = `Groq AI (${groqModel})`;
            }
          }
        }
      } catch (groqErr: any) {
        console.warn('[AI Filter] Groq failed, falling back to rubric ranker:', groqErr?.message);
      }
    }

    // Deterministic fallback / backfill for any missing candidates
    const rankedIds = new Set(aiRankings.map(r => r.candidateId));
    const queryLower = String(query || '').toLowerCase().trim();
    const queryTerms = queryLower.split(/[\s,]+/).filter(t => t.length > 2);

    for (const c of candidateProfiles) {
      if (rankedIds.has(c.id)) continue;
      const baseScore = c.overallScore ?? c.resumeScore ?? 60;
      const expBonus = Math.min((c.experienceYears || 0) * 2, 12);
      const haystack = `${c.name} ${c.positionApplied} ${c.education} ${c.skills.join(' ')} ${c.aiSummary}`.toLowerCase();
      const termHits = queryTerms.filter(t => haystack.includes(t)).length;
      const queryBonus = queryTerms.length > 0 ? Math.round((termHits / queryTerms.length) * 15) : 0;
      const computed = Math.max(25, Math.min(99, Math.round(baseScore * 0.78 + expBonus + queryBonus)));

      const tier: 'Top Pick' | 'Strong Fit' | 'Moderate Fit' | 'Low Fit' =
        computed >= 82 ? 'Top Pick' : computed >= 68 ? 'Strong Fit' : computed >= 50 ? 'Moderate Fit' : 'Low Fit';

      const highlights: string[] = [];
      if (c.experienceYears > 0) highlights.push(`${c.experienceYears} yrs experience`);
      if (c.matchedSkills.length > 0) highlights.push(`Matched: ${c.matchedSkills.slice(0, 3).join(', ')}`);
      else if (c.skills.length > 0) highlights.push(`Skills: ${c.skills.slice(0, 3).join(', ')}`);
      if (c.resumeScore) highlights.push(`Resume score: ${c.resumeScore.toFixed(1)}/100`);

      const concerns: string[] = [];
      if (c.missingSkills.length > 0) concerns.push(`Missing: ${c.missingSkills.slice(0, 2).join(', ')}`);
      if (!c.interviewScore) concerns.push('Interview assessment pending');

      aiRankings.push({
        candidateId: c.id,
        aiFitScore: computed,
        matchTier: tier,
        matchedHighlights: highlights.slice(0, 3),
        concerns: concerns.slice(0, 2),
        aiVerdict: `${tier} (${computed}/100) for ${c.positionApplied} with ${c.experienceYears}y experience.`
      });
    }

    aiRankings.sort((a, b) => b.aiFitScore - a.aiFitScore);

    if (!executiveSummary) {
      const top = aiRankings[0];
      const topCand = candidateProfiles.find(c => c.id === top?.candidateId);
      executiveSummary = topCand
        ? `Evaluated ${aiRankings.length} applicant(s). Top recommended candidate: ${topCand.name} (${top.aiFitScore}/100 — ${top.matchTier}).`
        : `Evaluated ${aiRankings.length} applicant(s).`;
    }

    db.logAudit({
      userId: req.user?.id || 'USR-CURRENT',
      userName: req.user?.name || 'HR Manager',
      role: req.user?.role || 'hr_manager',
      action: 'AI_CANDIDATES_FILTERED',
      target: `${aiRankings.length} candidates`,
      details: `AI Candidate Filter executed (${engineUsed}). Query: "${query || 'Best overall fit'}".`
    });

    res.json({
      success: true,
      engine: engineUsed,
      summary: executiveSummary,
      rankings: aiRankings
    });
  } catch (err: any) {
    console.error('[Screening Route] AI Filter error:', err);
    res.status(500).json({ error: err?.message || 'Failed to run AI candidate filter' });
  }
});

export default router;

