import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { SalaryRecord } from '../../src/types';

const router = express.Router();

router.get('/:candidateId', authenticate, (req, res) => {
  const candidateId = req.params.candidateId as string;
  const cand = db.candidates.find(c => c.id === candidateId);
  if (!cand) return res.status(404).json({ error: 'Candidate not found' });
  res.json(cand.salaryRecord || null);
});

router.post('/:candidateId', authenticate, (req: AuthRequest, res) => {
  const candidateId = req.params.candidateId as string;
  const { salaryRecord, nextStatus } = req.body;

  const cand = db.candidates.find(c => c.id === candidateId);
  if (!cand) return res.status(404).json({ error: 'Candidate not found' });

  const record: SalaryRecord = {
    date: salaryRecord?.date || new Date().toISOString().split('T')[0],
    currentSalary: salaryRecord?.currentSalary || cand.currentSalary,
    expectedSalary: salaryRecord?.expectedSalary || cand.expectedSalary,
    proposedSalary: salaryRecord?.proposedSalary,
    agreedSalary: salaryRecord?.agreedSalary,
    offerStatus: salaryRecord?.offerStatus || 'Negotiation in Progress',
    joiningDate: salaryRecord?.joiningDate || cand.earliestJoining,
    approver: salaryRecord?.approver || req.user?.name || 'HR Director',
    notes: salaryRecord?.notes || '',
    updated: new Date().toISOString()
  };

  const statusToSet = nextStatus || (record.offerStatus === 'Accepted' ? 'Offer Approval' : cand.status);

  db.updateCandidate(candidateId, {
    currentSalary: record.currentSalary,
    expectedSalary: record.expectedSalary,
    agreedSalary: record.agreedSalary,
    joiningDate: record.joiningDate,
    salaryRecord: record,
    status: statusToSet as any
  });

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'SALARY_OFFER_SAVED',
    target: `${candidateId} (${cand.name})`,
    details: `Offered: ₹${record.proposedSalary}. Agreed: ₹${record.agreedSalary}. Status: ${record.offerStatus}.`
  });

  res.json({
    candidateId,
    salaryRecord: record,
    status: statusToSet
  });
});

export default router;
