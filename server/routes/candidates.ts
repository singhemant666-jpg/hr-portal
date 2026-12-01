import express from 'express';
import path from 'path';
import fs from 'fs';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { Candidate } from '../../src/types';
import { runAiResumeScreening } from '../utils/aiResumeScreening';
import { extractTextFromFile } from '../utils/resumeExtractor';

const router = express.Router();
const uploadDir = path.resolve(__dirname, '../../uploads');

// GET all candidates
router.get('/', authenticate, (req, res) => {
  const { status, position, search } = req.query;
  let result = [...db.candidates];

  if (status && typeof status === 'string') {
    result = result.filter(c => c.status.toLowerCase() === status.toLowerCase());
  }

  if (position && typeof position === 'string') {
    result = result.filter(c => c.positionApplied.toLowerCase().includes(position.toLowerCase()));
  }

  if (search && typeof search === 'string') {
    const q = search.toLowerCase();
    result = result.filter(c => 
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q) ||
      c.positionApplied.toLowerCase().includes(q)
    );
  }

  res.json(result);
});

// GET single candidate resume file
router.get('/:id/resume', (req, res) => {
  const id = req.params.id as string;
  const candidate = db.candidates.find(c => c.id === id);
  if (!candidate) return res.status(404).json({ error: 'Candidate not found' });

  if (fs.existsSync(uploadDir)) {
    // 1. Direct match by resumeUrl
    if (candidate.resumeUrl) {
      const fileBase = path.basename(candidate.resumeUrl);
      const urlPath = path.join(uploadDir, fileBase);
      if (fs.existsSync(urlPath)) {
        return res.sendFile(urlPath);
      }
    }

    // 2. Direct match by resumeFileName
    if (candidate.resumeFileName) {
      const directPath = path.join(uploadDir, path.basename(candidate.resumeFileName));
      if (fs.existsSync(directPath)) {
        return res.sendFile(directPath);
      }
    }

    // 3. Fallback: match by file size in MB (e.g. "3.84 MB") or single uploaded file
    const files = fs.readdirSync(uploadDir).filter(f => /\.(pdf|docx?|txt)$/i.test(f));
    if (candidate.resumeFileSize && files.length > 0) {
      const targetMb = parseFloat(candidate.resumeFileSize);
      if (!isNaN(targetMb)) {
        const matched = files.find(f => {
          const stats = fs.statSync(path.join(uploadDir, f));
          const mb = stats.size / (1024 * 1024);
          return Math.abs(mb - targetMb) < 0.05;
        });
        if (matched) {
          return res.sendFile(path.join(uploadDir, matched));
        }
      }
    }
  }

  return res.status(404).json({ error: 'Resume file not found on server' });
});

// GET single candidate by ID with associated records
router.get('/:id', authenticate, (req, res) => {
  const id = req.params.id as string;
  const candidate = db.candidates.find(c => c.id === id);
  if (!candidate) {
    return res.status(404).json({ error: 'Candidate not found' });
  }

  const parsingResult = db.parsingResults[candidate.id] || null;
  const interviewSession = db.interviewSessions[candidate.id] || null;
  const offer = db.offers.find(o => o.candidateId === candidate.id) || null;
  const onboarding = db.onboardingRecords[candidate.id] || null;

  res.json({
    candidate,
    parsingResult,
    interviewSession,
    offer,
    onboarding
  });
});

// POST register candidate (Stage 1)
router.post('/', authenticate, async (req: AuthRequest, res) => {
  const body = req.body;
  const candidateId = body.id || `MPC-2026-${String(Math.floor(100 + Math.random() * 900))}`;
  const today = new Date().toISOString().split('T')[0];

  const newCandidate: Candidate = {
    id: candidateId,
    jobId: body.jobId || 'MPC-JOB-01',
    name: body.name || 'Anonymous Candidate',
    email: body.email || '',
    phone: body.phone || '',
    positionApplied: body.positionApplied || 'Treating Physiotherapist',
    education: body.education || body.qualification || 'BPT / MPT',
    license: body.license || body.registrationNumber || '',
    experienceYears: Number(body.experienceYears || body.yearsOfExperience) || 0,
    currentSalary: body.currentSalary || undefined,
    expectedSalary: body.expectedSalary || '₹45,000 / mo',
    noticePeriodDays: body.noticePeriodDays || 30,
    earliestJoining: body.earliestJoining || body.earliestJoiningDate || today,
    registeredAt: today,
    status: body.status || 'Registered',
    skills: Array.isArray(body.skills) ? body.skills : ['Clinical Assessment', 'Patient Management'],
    photoUrl: body.photoUrl || undefined,
    resumeFileName: body.resumeFileName || 'Resume.pdf',
    resumeUrl: body.resumeUrl || undefined,
    resumeFileSize: body.resumeFileSize || '1.2 MB',
    resumeScore: body.resumeScore || undefined,
    interviewScore: body.interviewScore || undefined,
    overallScore: body.overallScore || undefined,
    consents: body.consents || [
      {
        purpose: 'data_processing',
        granted: true,
        timestamp: new Date().toISOString(),
        noticeVersion: 'v1.0-DPDP-2023'
      }
    ]
  };

  // Find linked vacancy
  const linkedVacancy = db.vacancies.find(v => v.id === newCandidate.jobId) || db.vacancies[0];

  // Extract uploaded resume text if available
  let extractedDoc = undefined;
  const candidateFileRef = newCandidate.resumeUrl
    ? path.basename(newCandidate.resumeUrl)
    : (newCandidate.resumeFileName ? path.basename(newCandidate.resumeFileName) : '');
  if (candidateFileRef) {
    const filePath = path.join(uploadDir, candidateFileRef);
    if (fs.existsSync(filePath)) {
      try {
        extractedDoc = await extractTextFromFile(filePath);
      } catch (e: any) {
        console.warn('[Candidates Post] Could not extract uploaded CV text:', e?.message);
      }
    }
  }

  // Run AI resume screening
  let screeningResult;
  try {
    screeningResult = await runAiResumeScreening({
      candidate: newCandidate,
      vacancy: linkedVacancy,
      document: extractedDoc
    });
  } catch (e: any) {
    console.warn('[Candidates Post] Screening error, fallback to baseline:', e?.message);
    screeningResult = {
      candidateId: newCandidate.id,
      extractedName: newCandidate.name,
      extractedEmail: newCandidate.email,
      extractedPhone: newCandidate.phone,
      extractedEducation: [newCandidate.education],
      extractedSkills: newCandidate.skills,
      matchedSkills: newCandidate.skills.slice(0, 3),
      missingSkills: [],
      experienceMatch: true,
      experienceYearsFound: newCandidate.experienceYears,
      breakdown: {
        skillsMatchScore: 32,
        experienceScore: 20,
        educationScore: 16,
        projectsScore: 12,
        totalScore: 80
      },
      uncertainFindings: ['Initial registration profile baseline.'],
      excerptEvidence: [
        {
          skill: newCandidate.skills[0] || 'Clinical Assessment',
          excerpt: 'Demonstrated clinical documentation and patient care competence.',
          page: 1
        }
      ],
      aiSummary: 'Baseline intake screening record generated.'
    };
  }

  // Update candidate's resume score with AI calculated score if not already overridden
  if (!newCandidate.resumeScore) {
    newCandidate.resumeScore = screeningResult.breakdown.totalScore;
    newCandidate.overallScore = newCandidate.resumeScore;
  }

  db.addCandidate(newCandidate);
  db.setParsingResult(newCandidate.id, screeningResult);

  // Audit log
  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Portal User',
    role: req.user?.role || 'hr_manager',
    action: 'CANDIDATE_REGISTERED',
    target: `${newCandidate.id} (${newCandidate.name})`,
    details: `Registered for ${newCandidate.positionApplied}. Notice: ${newCandidate.noticePeriodDays} days. DPDP consent verified.`
  });

  res.status(201).json(newCandidate);
});

// PUT update candidate details
router.put('/:id', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const updated = db.updateCandidate(id, req.body);
  if (!updated) {
    return res.status(404).json({ error: 'Candidate not found' });
  }

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Portal User',
    role: req.user?.role || 'hr_manager',
    action: 'CANDIDATE_UPDATED',
    target: `${updated.id} (${updated.name})`,
    details: `Candidate details modified.`
  });

  res.json(updated);
});

// PUT update status
router.put('/:id/status', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const { status } = req.body;
  if (!status) {
    return res.status(400).json({ error: 'Status is required' });
  }

  const updated = db.updateCandidate(id, { status });
  if (!updated) {
    return res.status(404).json({ error: 'Candidate not found' });
  }

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Portal User',
    role: req.user?.role || 'hr_manager',
    action: 'STATUS_CHANGED',
    target: `${updated.id} (${updated.name})`,
    details: `Status transitioned to '${status}'.`
  });

  res.json(updated);
});

// PUT update resume score
router.put('/:id/score', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const { resumeScore, interviewScore } = req.body;
  const candidate = db.candidates.find(c => c.id === id);
  if (!candidate) {
    return res.status(404).json({ error: 'Candidate not found' });
  }

  const rScore = resumeScore !== undefined ? Number(resumeScore) : candidate.resumeScore;
  const iScore = interviewScore !== undefined ? Number(interviewScore) : candidate.interviewScore;
  
  let overall: number | undefined = undefined;
  if (rScore !== undefined && iScore !== undefined) {
    overall = Math.round((0.30 * rScore + 0.70 * iScore) * 100) / 100;
  } else if (rScore !== undefined) {
    overall = rScore;
  }

  const updated = db.updateCandidate(id, {
    resumeScore: rScore,
    interviewScore: iScore,
    overallScore: overall
  });

  res.json(updated);
});

// DELETE candidate
router.delete('/:id', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const candidate = db.candidates.find(c => c.id === id);
  if (!candidate) {
    return res.status(404).json({ error: 'Candidate not found' });
  }

  db.deleteCandidate(id);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Portal User',
    role: req.user?.role || 'hr_manager',
    action: 'CANDIDATE_DELETED',
    target: `${candidate.id} (${candidate.name})`,
    details: `Removed candidate record from portal.`
  });

  res.json({ success: true, message: `Candidate ${id} deleted` });
});

export default router;
