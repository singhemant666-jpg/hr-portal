import express from 'express';
import { db } from '../data/db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { EmployeeBankRecord } from '../../src/types';

const router = express.Router();

// GET /api/employee-bank
router.get('/', authenticate, (req, res) => {
  let records = db.employeeBank;

  const { search, department, position, rehireEligible, recordType } = req.query as Record<string, string>;

  if (search) {
    const q = search.toLowerCase();
    records = records.filter(r => 
      r.name.toLowerCase().includes(q) ||
      r.position.toLowerCase().includes(q) ||
      (r.phone && r.phone.toLowerCase().includes(q)) ||
      (r.email && r.email.toLowerCase().includes(q)) ||
      (r.skills && r.skills.some(s => s.toLowerCase().includes(q))) ||
      (r.notes && r.notes.toLowerCase().includes(q))
    );
  }

  if (department && department !== 'All') {
    records = records.filter(r => r.department === department);
  }

  if (position && position !== 'All') {
    records = records.filter(r => r.position.toLowerCase() === position.toLowerCase());
  }

  if (rehireEligible && rehireEligible !== 'All') {
    records = records.filter(r => r.rehireEligible === rehireEligible);
  }

  if (recordType && recordType !== 'All') {
    records = records.filter(r => r.recordType === recordType);
  }

  res.json(records);
});

// GET /api/employee-bank/:id
router.get('/:id', authenticate, (req, res) => {
  const item = db.employeeBank.find(r => r.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Record not found in employee bank' });
  res.json(item);
});

// POST /api/employee-bank
router.post('/', authenticate, (req: AuthRequest, res) => {
  const body = req.body;
  if (!body.name || !body.position) {
    return res.status(400).json({ error: 'Name and Position are required fields' });
  }

  const now = new Date().toISOString();
  const id = body.id || `EB-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

  const newRecord: EmployeeBankRecord = {
    id,
    employeeId: body.employeeId || undefined,
    name: body.name.trim(),
    phone: body.phone?.trim() || '',
    email: body.email?.trim() || '',
    position: body.position.trim(),
    department: body.department || 'Physiotherapy & Rehabilitation',
    clinicBranch: body.clinicBranch || 'MPC Bandra Clinic, Mumbai',
    recordType: body.recordType || 'Old Employee',
    dateOfJoining: body.dateOfJoining || undefined,
    lastWorkingDay: body.lastWorkingDay || undefined,
    yearsOfExperience: Number(body.yearsOfExperience) || 0,
    lastDrawnSalary: body.lastDrawnSalary || undefined,
    reasonForLeaving: body.reasonForLeaving || undefined,
    previousCompany: body.previousCompany || undefined,
    performanceRating: Number(body.performanceRating) || 4,
    rehireEligible: body.rehireEligible || 'Eligible',
    skills: Array.isArray(body.skills) ? body.skills : (body.skills ? String(body.skills).split(',').map((s: string) => s.trim()) : [body.position]),
    notes: body.notes || undefined,
    resumeFileName: body.resumeFileName || undefined,
    resumeUrl: body.resumeUrl || undefined,
    resumeFileSize: body.resumeFileSize || undefined,
    lastContactedDate: undefined,
    contactCount: 0,
    createdAt: now,
    updatedAt: now
  };

  db.addEmployeeBankRecord(newRecord);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'EMPLOYEE_BANK_RECORD_CREATED',
    target: `${newRecord.id} (${newRecord.name})`,
    details: `Added ${newRecord.name} (${newRecord.position}) to Old Employee Data Bank. Rehire Status: ${newRecord.rehireEligible}.`
  });

  res.status(201).json(newRecord);
});

// PUT /api/employee-bank/:id
router.put('/:id', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const updates = req.body;

  const updated = db.updateEmployeeBankRecord(id, updates);
  if (!updated) return res.status(404).json({ error: 'Record not found in employee bank' });

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'EMPLOYEE_BANK_RECORD_UPDATED',
    target: `${updated.id} (${updated.name})`,
    details: `Updated talent bank record for ${updated.name}. Position: ${updated.position}. Rehire: ${updated.rehireEligible}.`
  });

  res.json(updated);
});

// DELETE /api/employee-bank/:id
router.delete('/:id', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const existing = db.employeeBank.find(e => e.id === id);
  if (!existing) return res.status(404).json({ error: 'Record not found' });

  db.deleteEmployeeBankRecord(id);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'EMPLOYEE_BANK_RECORD_DELETED',
    target: `${id} (${existing.name})`,
    details: `Deleted record of ${existing.name} from Old Employee Data Bank.`
  });

  res.json({ success: true });
});

// POST /api/employee-bank/:id/reach-out
router.post('/:id/reach-out', authenticate, (req: AuthRequest, res) => {
  const id = req.params.id as string;
  const { channel, messageNote } = req.body;
  if (!channel) return res.status(400).json({ error: 'Channel (whatsapp/email/phone) is required' });

  const updated = db.recordReachOut(id, channel, messageNote);
  if (!updated) return res.status(404).json({ error: 'Record not found' });

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'TALENT_BANK_REACH_OUT',
    target: `${updated.id} (${updated.name})`,
    details: `Contacted candidate via ${channel.toUpperCase()}. Times contacted: ${updated.contactCount}.`
  });

  res.json(updated);
});

// POST /api/employee-bank/sync-resignation/:resignationId
router.post('/sync-resignation/:resignationId', authenticate, (req: AuthRequest, res) => {
  const resId = req.params.resignationId as string;
  const reg = db.resignations.find(r => r.id === resId);
  if (!reg) return res.status(404).json({ error: 'Resignation record not found' });

  // Check if already in bank
  const existing = db.employeeBank.find(e => e.employeeId === reg.candidateId || (e.name === reg.employeeName && e.email === reg.employeeEmail));
  if (existing) {
    return res.json({ message: 'Employee already exists in Talent Bank', record: existing });
  }

  const now = new Date().toISOString();
  const id = `EB-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

  // Calculate approximate years of experience from joining date
  let yrs = 2;
  if (reg.dateOfJoining) {
    const diffMs = Date.now() - new Date(reg.dateOfJoining).getTime();
    yrs = Math.max(0.5, Math.round((diffMs / (1000 * 60 * 60 * 24 * 365.25)) * 10) / 10);
  }

  const record: EmployeeBankRecord = {
    id,
    employeeId: reg.candidateId,
    name: reg.employeeName,
    phone: reg.employeePhone,
    email: reg.employeeEmail,
    position: reg.position,
    department: reg.department,
    clinicBranch: reg.clinicBranch,
    recordType: 'Ex-Employee',
    dateOfJoining: reg.dateOfJoining,
    lastWorkingDay: reg.approvedLastWorkingDay || reg.requestedLastWorkingDay,
    yearsOfExperience: yrs,
    reasonForLeaving: `${reg.reasonCategory}: ${reg.detailedReason}`,
    performanceRating: 5,
    rehireEligible: 'Eligible',
    skills: [reg.position, 'Patient Care', 'Clinical Procedures', 'Bandra Clinic Protocol'],
    notes: `Archived from Exit Clearance (${reg.id}). Handover completed to ${reg.designatedHandoverPerson}.`,
    contactCount: 0,
    createdAt: now,
    updatedAt: now
  };

  db.addEmployeeBankRecord(record);

  db.logAudit({
    userId: req.user?.id || 'USR-CURRENT',
    userName: req.user?.name || 'HR Manager',
    role: req.user?.role || 'hr_manager',
    action: 'RESIGNATION_ARCHIVED_TO_EMPLOYEE_BANK',
    target: `${record.id} (${record.name})`,
    details: `Synced resignation ${reg.id} of ${record.name} into Employee Bank for future talent reach-out.`
  });

  res.status(201).json(record);
});

export default router;
