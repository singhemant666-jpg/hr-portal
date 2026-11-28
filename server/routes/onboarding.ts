import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { OnboardingRecord } from '../../src/types';

const router = express.Router();

router.get('/', authenticate, (_req, res) => {
  res.json(db.onboardingRecords);
});

router.get('/:candidateId', authenticate, (req, res) => {
  const candidateId = req.params.candidateId as string;
  const record = db.onboardingRecords[candidateId];
  if (!record) return res.status(404).json({ error: 'Onboarding record not found' });
  res.json(record);
});

router.post('/', authenticate, (req: AuthRequest, res) => {
  const body = req.body;
  if (!body.candidateId) {
    return res.status(400).json({ error: 'candidateId is required' });
  }

  const record: OnboardingRecord = {
    candidateId: body.candidateId,
    tasks: body.tasks || {},
    joiningDate: body.joiningDate || new Date().toISOString().split('T')[0],
    acceptedSalary: body.acceptedSalary || '₹40,000 / mo',
    hr: body.hr || req.user?.name || 'Authorized HR Representative',
    policyAcknowledged: Boolean(body.policyAcknowledged),
    employeeSignName: body.employeeSignName || '',
    employeeSignature: body.employeeSignature || undefined,
    hrSignature: body.hrSignature || undefined,
    remarks: body.remarks || '',
    completed: Boolean(body.completed),
    completedAt: body.completed ? (body.completedAt || new Date().toISOString()) : undefined,
    updated: new Date().toISOString()
  };

  db.setOnboardingRecord(record);

  // If onboarding is completed, automatically mark candidate as 'Hired'
  if (record.completed) {
    db.updateCandidate(record.candidateId, { status: 'Hired' });
  }

  const cand = db.candidates.find(c => c.id === record.candidateId);
  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: record.completed ? 'ONBOARDING_COMPLETED' : 'ONBOARDING_SAVED',
    target: `${record.candidateId} (${cand?.name || 'Employee'})`,
    details: `15-item checklist updated. Policies acknowledged: ${record.policyAcknowledged}. Completed: ${record.completed}.`
  });

  res.status(200).json(record);
});

export default router;
