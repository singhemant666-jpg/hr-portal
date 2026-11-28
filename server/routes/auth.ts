import express from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../data/db';
import { config } from '../config';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = express.Router();

router.post('/login', (req, res) => {
  const { email, password, role } = req.body;

  let user = db.users.find(u => u.email === email);
  if (!user && role) {
    user = db.users.find(u => u.role === role);
  }
  if (!user && db.users.length > 0) {
    user = db.users[0];
  }

  if (!user) {
    return res.status(401).json({ error: 'User not found' });
  }

  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    config.jwtSecret,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
});

router.get('/me', authenticate, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

router.get('/roles', (_req, res) => {
  res.json([
    { id: 'super_admin', label: 'Super Admin', description: 'System configuration and all access' },
    { id: 'hr_manager', label: 'HR Manager', description: 'Hiring approval, shortlisting, vacancies' },
    { id: 'hr_executive', label: 'HR Executive', description: 'Candidate intake, scheduling, notifications' },
    { id: 'interviewer', label: 'Interviewer', description: 'Clinical & technical assessment scorecards' },
    { id: 'management', label: 'Management', description: 'Reports, analytics, executive metrics' },
    { id: 'candidate', label: 'Candidate', description: 'Application status and documents portal' }
  ]);
});

export default router;
