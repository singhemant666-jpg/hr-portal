import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { extractTextFromBuffer, extractTextFromFile } from '../utils/resumeExtractor';
import { runAiResumeScreening } from '../utils/aiResumeScreening';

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

    // Check if candidate has an actual file in uploads/
    let extractedDoc = undefined;
    if (candidate.resumeFileName) {
      const possiblePath = path.join(uploadDir, candidate.resumeFileName);
      if (fs.existsSync(possiblePath)) {
        try {
          extractedDoc = await extractTextFromFile(possiblePath);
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

export default router;

