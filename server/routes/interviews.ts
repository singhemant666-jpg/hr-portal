import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { InterviewSession } from '../../src/types';

const router = express.Router();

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
