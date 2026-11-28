import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { ResignationRecord } from '../../src/types';

const router = express.Router();

router.get('/', authenticate, (_req, res) => {
  res.json(db.resignations);
});

router.get('/:id', authenticate, (req, res) => {
  const id = req.params.id as string;
  const item = db.resignations.find(r => r.id === id);
  if (!item) return res.status(404).json({ error: 'Resignation record not found' });
  res.json(item);
});

router.post('/', authenticate, (req: AuthRequest, res) => {
  const body = req.body;
  const refId = body.id || `RES-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const today = new Date().toISOString().split('T')[0];

  const newRecord: ResignationRecord = {
    id: refId,
    candidateId: body.candidateId || `EMP-${Date.now().toString().slice(-4)}`,
    employeeName: body.employeeName || 'Clinic Staff Member',
    employeeEmail: body.employeeEmail || '',
    employeePhone: body.employeePhone || '',
    position: body.position || 'Treating Physiotherapist',
    department: body.department || 'Physiotherapy & Rehabilitation',
    clinicBranch: body.clinicBranch || 'MPC Bandra Clinic, Mumbai',
    dateOfJoining: body.dateOfJoining || '2025-01-01',
    submissionDate: body.submissionDate || today,
    contractualNoticeDays: Number(body.contractualNoticeDays) || 60,
    requestedLastWorkingDay: body.requestedLastWorkingDay || today,
    approvedLastWorkingDay: body.approvedLastWorkingDay || undefined,
    reasonCategory: body.reasonCategory || 'Better Career Opportunity',
    detailedReason: body.detailedReason || '',
    designatedHandoverPerson: body.designatedHandoverPerson || '',
    handoverPlanSummary: body.handoverPlanSummary || '',
    patientRecordsHandoverCompleted: Boolean(body.patientRecordsHandoverCompleted),
    assetsReturnConfirmed: Boolean(body.assetsReturnConfirmed),
    policyAcknowledged: Boolean(body.policyAcknowledged),
    employeeSignature: body.employeeSignature || undefined,
    status: body.status || 'Pending HR Review',
    hrRemarks: body.hrRemarks || '',
    fnfTargetDate: body.fnfTargetDate || undefined,
    updatedAt: today
  };

  db.addResignation(newRecord);

  db.logAudit({
    userId: req.user?.id || 'USR-EMP-SELF',
    userName: newRecord.employeeName,
    role: req.user?.role || 'candidate',
    action: 'RESIGNATION_SUBMITTED',
    target: `${newRecord.id} (${newRecord.employeeName})`,
    details: `Role: ${newRecord.position}. Notice: ${newRecord.contractualNoticeDays} days. Requested LWD: ${newRecord.requestedLastWorkingDay}.`
  });

  res.status(201).json(newRecord);
});

router.put('/:id/status', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const { status, remarks, approvedLastWorkingDay, fnfTargetDate } = req.body;
  if (!status) return res.status(400).json({ error: 'Status is required' });

  const updated = db.updateResignation(id, {
    status,
    hrRemarks: remarks,
    approvedLastWorkingDay,
    fnfTargetDate
  });

  if (!updated) return res.status(404).json({ error: 'Resignation record not found' });

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'RESIGNATION_STATUS_UPDATED',
    target: `${updated.id} (${updated.employeeName})`,
    details: `Exit status updated to '${status}'. Remarks: ${remarks || 'None'}.`
  });

  res.json(updated);
});

export default router;
