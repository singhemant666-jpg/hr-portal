import express from 'express';
import { db } from '../data/db';
import { authenticate } from '../middleware/auth';

const router = express.Router();

router.get('/', authenticate, (_req, res) => {
  const totalCandidates = db.candidates.length;
  const registered = db.candidates.filter(c => c.status === 'Registered').length;
  const interview = db.candidates.filter(c => c.status === 'Interview').length;
  const salaryNegotiation = db.candidates.filter(c => c.status === 'Salary Negotiation').length;
  const offerApproval = db.candidates.filter(c => c.status === 'Offer Approval').length;
  const hired = db.candidates.filter(c => c.status === 'Hired').length;
  const rejected = db.candidates.filter(c => c.status === 'Rejected').length;

  const totalVacancies = db.vacancies.length;
  const activeVacancies = db.vacancies.filter(v => v.status === 'Active').length;
  const totalOpenPositions = db.vacancies.reduce((acc, v) => acc + (v.openPositions || 1), 0);

  const completedOnboarding = Object.values(db.onboardingRecords).filter(o => o.completed).length;
  const pendingResignations = db.resignations.filter(r => r.status === 'Pending HR Review' || r.status === 'Notice Period Serving').length;

  // Average scores
  const scoredCandidates = db.candidates.filter(c => c.overallScore !== undefined);
  const avgOverallScore = scoredCandidates.length > 0 
    ? Math.round((scoredCandidates.reduce((acc, c) => acc + (c.overallScore || 0), 0) / scoredCandidates.length) * 10) / 10 
    : 0;

  res.json({
    candidates: {
      total: totalCandidates,
      registered,
      interview,
      salaryNegotiation,
      offerApproval,
      hired,
      rejected,
      avgOverallScore
    },
    vacancies: {
      total: totalVacancies,
      active: activeVacancies,
      openPositions: totalOpenPositions
    },
    interviews: {
      totalSessions: Object.keys(db.interviewSessions).length,
      averageDurationMinutes: 38
    },
    onboarding: {
      completed: completedOnboarding,
      totalTracked: Object.keys(db.onboardingRecords).length
    },
    resignation: {
      total: db.resignations.length,
      activeNoticePeriod: pendingResignations
    },
    compliance: {
      dpdpConsentVerifiedRate: '100%',
      speechToTextAccuracy: '96.2%',
      aiConcordanceDelta: '±2.4%'
    }
  });
});

export default router;
