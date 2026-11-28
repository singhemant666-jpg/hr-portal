import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { Vacancy } from '../../src/types';

const router = express.Router();

router.get('/', authenticate, (_req, res) => {
  res.json(db.vacancies);
});

router.get('/:id', authenticate, (req, res) => {
  const id = req.params.id as string;
  const vacancy = db.vacancies.find(v => v.id === id);
  if (!vacancy) return res.status(404).json({ error: 'Vacancy not found' });
  res.json(vacancy);
});

router.post('/', authenticate, (req: AuthRequest, res) => {
  const body = req.body;
  const newVacancy: Vacancy = {
    id: body.id || `MPC-JOB-${String(db.vacancies.length + 1).padStart(2, '0')}`,
    title: body.title || 'Treating Physiotherapist',
    titleHi: body.titleHi || body.title || 'फिजियोथेरेपिस्ट',
    department: body.department || 'Physiotherapy & Rehabilitation',
    departmentHi: body.departmentHi || 'फिजियोथेरेपी',
    location: body.location || 'MPC Bandra Clinic, Mumbai',
    type: body.type || 'Full-time',
    minExperienceYears: Number(body.minExperienceYears) || 2,
    salaryRange: body.salaryRange || '₹35,000 - ₹55,000 / month',
    requiredSkills: body.requiredSkills || ['Clinical Assessment', 'Patient Care'],
    preferredSkills: body.preferredSkills || ['Manual Therapy'],
    openPositions: Number(body.openPositions) || 1,
    status: body.status || 'Active',
    createdDate: new Date().toISOString().split('T')[0],
    closingDate: body.closingDate || '2026-12-31',
    weights: body.weights || {
      resumeMatch: 30,
      technicalKnowledge: 30,
      problemSolving: 20,
      communication: 10,
      culturalFit: 10
    }
  };

  db.addVacancy(newVacancy);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'VACANCY_CREATED',
    target: `${newVacancy.id} (${newVacancy.title})`,
    details: `Created vacancy with ${newVacancy.openPositions} open position(s) at ${newVacancy.location}.`
  });

  res.status(201).json(newVacancy);
});

router.put('/:id', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const updated = db.updateVacancy(id, req.body);
  if (!updated) return res.status(404).json({ error: 'Vacancy not found' });

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'VACANCY_UPDATED',
    target: `${updated.id} (${updated.title})`,
    details: `Updated criteria and rubric weights.`
  });

  res.json(updated);
});

export default router;
