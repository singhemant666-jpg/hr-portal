import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { WhatsAppMessage } from '../../src/types';

const router = express.Router();

router.get('/', authenticate, (_req, res) => {
  res.json(db.whatsappMessages);
});

router.post('/send', authenticate, (req: AuthRequest, res) => {
  const body = req.body;
  const newMsg: WhatsAppMessage = {
    id: body.id || `WA-MSG-${String(db.whatsappMessages.length + 1).padStart(3, '0')}`,
    candidateId: body.candidateId || '',
    candidateName: body.candidateName || 'Candidate',
    candidatePhone: body.candidatePhone || '+91 98000 00000',
    type: body.type || 'Status Update',
    templateName: body.templateName || 'mpc_general_update_v1',
    content: body.content || 'Update from My Pain Clinic Global Bandra Clinic.',
    sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    deliveryStatus: 'Sent'
  };

  db.addWhatsAppMessage(newMsg);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Executive',
    role: req.user?.role || 'hr_executive',
    action: 'WHATSAPP_NOTICE_SENT',
    target: `${newMsg.candidateId} (${newMsg.candidateName})`,
    details: `Template: ${newMsg.templateName}. Type: ${newMsg.type}. Delivery: Sent.`
  });

  res.status(201).json(newMsg);
});

export default router;
