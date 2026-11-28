import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = express.Router();

router.get('/', authenticate, (_req, res) => {
  res.json(db.auditLogs);
});

router.post('/', authenticate, (req: AuthRequest, res) => {
  const { action, target, details } = req.body;
  const log = db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'System User',
    role: req.user?.role || 'hr_manager',
    action: action || 'CUSTOM_ACTION',
    target: target || 'General',
    details: details || ''
  });
  res.status(201).json(log);
});

export default router;
