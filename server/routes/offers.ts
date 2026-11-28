import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { OfferLetter } from '../../src/types';

const router = express.Router();

router.get('/', authenticate, (_req, res) => {
  res.json(db.offers);
});

router.get('/:candidateId', authenticate, (req, res) => {
  const candidateId = req.params.candidateId as string;
  const offer = db.offers.find(o => o.candidateId === candidateId);
  if (!offer) return res.status(404).json({ error: 'Offer not found for candidate' });
  res.json(offer);
});

router.post('/', authenticate, (req: AuthRequest, res) => {
  const body = req.body;
  const newOffer: OfferLetter = {
    id: body.id || `OFFER-${Date.now()}`,
    candidateId: body.candidateId,
    jobId: body.jobId || 'MPC-JOB-01',
    roleTitle: body.roleTitle || 'Treating Physiotherapist',
    department: body.department || 'Physiotherapy & Rehabilitation',
    annualCompensation: body.annualCompensation || '₹4,80,000 INR',
    joiningDate: body.joiningDate || new Date().toISOString().split('T')[0],
    location: body.location || 'MPC Bandra Clinic, Mumbai',
    reportingManager: body.reportingManager || 'Dr. Sameer Patel (Clinical Director)',
    status: body.status || 'Draft',
    approvedBy: body.approvedBy || req.user?.name || 'Authorized HR Director',
    generatedAt: body.generatedAt || new Date().toLocaleString(),
    whatsappSentAt: body.whatsappSentAt || undefined
  };

  db.upsertOffer(newOffer);

  const cand = db.candidates.find(c => c.id === newOffer.candidateId);
  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'OFFER_LETTER_SAVED',
    target: `${newOffer.candidateId} (${cand?.name || 'Candidate'})`,
    details: `Offer ${newOffer.id} saved with status '${newOffer.status}' at ${newOffer.annualCompensation}.`
  });

  res.status(201).json(newOffer);
});

router.put('/:id/status', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const { status, approvedBy } = req.body;
  const idx = db.offers.findIndex(o => o.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Offer not found' });

  db.offers[idx].status = status;
  if (approvedBy) db.offers[idx].approvedBy = approvedBy;
  db.save();

  res.json(db.offers[idx]);
});

export default router;
