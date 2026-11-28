import React, { useState, useRef, useEffect } from 'react';
import { Candidate, ResignationRecord, UserRole } from '../types';
import { mpcRoles } from '../mockData';
import { api } from '../api/client';
import { 
  FileText, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  User, 
  Building, 
  Calendar, 
  ShieldAlert, 
  Eraser, 
  Eye, 
  Check, 
  Briefcase,
  Layers,
  ArrowRight,
  Database
} from 'lucide-react';

interface ResignationFormViewProps {
  candidates: Candidate[];
  resignations: ResignationRecord[];
  onSaveResignation: (record: ResignationRecord) => void;
  onUpdateResignationStatus?: (id: string, status: ResignationRecord['status'], remarks?: string) => void;
  currentRole: UserRole;
}

export const ResignationFormView: React.FC<ResignationFormViewProps> = ({
  candidates,
  resignations,
  onSaveResignation,
  onUpdateResignationStatus,
  currentRole
}) => {
  const [activeTab, setActiveTab] = useState<'form' | 'tracker'>('form');
  const [selectedResignation, setSelectedResignation] = useState<ResignationRecord | null>(null);
  const [reviewRemark, setReviewRemark] = useState('');

  // Form State
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [employeeEmail, setEmployeeEmail] = useState('');
  const [employeePhone, setEmployeePhone] = useState('');
  const [position, setPosition] = useState('');
  const [customPosition, setCustomPosition] = useState('');
  const [department, setDepartment] = useState('Physiotherapy & Rehabilitation');
  const [clinicBranch, setClinicBranch] = useState('MPC Bandra Clinic, Mumbai');
  const [dateOfJoining, setDateOfJoining] = useState('');
  
  const todayStr = new Date().toISOString().split('T')[0];
  const [submissionDate, setSubmissionDate] = useState(todayStr);
  const [contractualNoticeDays, setContractualNoticeDays] = useState<number>(60);
  
  // Calculate default 60-day LWD
  const defaultLwd = new Date();
  defaultLwd.setDate(defaultLwd.getDate() + 60);
  const [requestedLastWorkingDay, setRequestedLastWorkingDay] = useState(defaultLwd.toISOString().split('T')[0]);
  
  const [reasonCategory, setReasonCategory] = useState<ResignationRecord['reasonCategory']>('Better Career Opportunity');
  const [detailedReason, setDetailedReason] = useState('');
  const [designatedHandoverPerson, setDesignatedHandoverPerson] = useState('');
  const [handoverPlanSummary, setHandoverPlanSummary] = useState('');
  
  const [patientRecordsHandoverCompleted, setPatientRecordsHandoverCompleted] = useState(false);
  const [assetsReturnConfirmed, setAssetsReturnConfirmed] = useState(false);
  const [policyAcknowledged, setPolicyAcknowledged] = useState(false);
  
  // Digital Signature
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawnSig, setHasDrawnSig] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [generatedRefId, setGeneratedRefId] = useState('');

  // Auto-populate when selecting an existing employee/candidate
  const handleCandidateSelect = (id: string) => {
    setSelectedCandidateId(id);
    const cand = candidates.find(c => c.id === id);
    if (cand) {
      setEmployeeName(cand.name);
      setEmployeeEmail(cand.email || '');
      setEmployeePhone(cand.phone || '');
      setPosition(cand.positionApplied || '');
      if (cand.joiningDate) setDateOfJoining(cand.joiningDate);
    }
  };

  // Recalculate LWD when notice days change
  const handleNoticeDaysChange = (days: number) => {
    setContractualNoticeDays(days);
    const date = new Date(submissionDate || todayStr);
    date.setDate(date.getDate() + days);
    setRequestedLastWorkingDay(date.toISOString().split('T')[0]);
  };

  // Canvas Drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0F62FE';
  }, [activeTab]);

  const startDrawing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsDrawing(true);
    setHasDrawnSig(true);
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnSig(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!employeeName.trim() || !position.trim()) {
      alert('Please provide Employee Full Name and Position.');
      return;
    }

    if (!policyAcknowledged) {
      alert('Please acknowledge the MPC Clinic Notice Period and Asset Return policy.');
      return;
    }

    if (!hasDrawnSig) {
      alert('Please sign on the Employee Digital Signature pad before submitting.');
      return;
    }

    const finalPosition = position === 'Other' ? (customPosition.trim() || 'Other') : position;
    if (position === 'Other' && !customPosition.trim()) {
      alert('Please specify your custom position / role.');
      return;
    }

    const refId = `RES-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const sigData = canvasRef.current ? canvasRef.current.toDataURL('image/png') : undefined;

    const newRecord: ResignationRecord = {
      id: refId,
      candidateId: selectedCandidateId || `EMP-${Date.now().toString().slice(-4)}`,
      employeeName: employeeName.trim(),
      employeeEmail: employeeEmail.trim(),
      employeePhone: employeePhone.trim(),
      position: finalPosition,
      department,
      clinicBranch,
      dateOfJoining: dateOfJoining || '2025-01-01',
      submissionDate,
      contractualNoticeDays,
      requestedLastWorkingDay,
      reasonCategory,
      detailedReason: detailedReason.trim(),
      designatedHandoverPerson: designatedHandoverPerson.trim(),
      handoverPlanSummary: handoverPlanSummary.trim(),
      patientRecordsHandoverCompleted,
      assetsReturnConfirmed,
      policyAcknowledged,
      employeeSignature: sigData,
      status: 'Pending HR Review',
      updatedAt: todayStr
    };

    onSaveResignation(newRecord);
    setGeneratedRefId(refId);
    setSubmittedSuccess(true);
  };

  const resetForm = () => {
    setSubmittedSuccess(false);
    setSelectedCandidateId('');
    setEmployeeName('');
    setEmployeeEmail('');
    setEmployeePhone('');
    setPosition('');
    setDetailedReason('');
    setDesignatedHandoverPerson('');
    setHandoverPlanSummary('');
    setPatientRecordsHandoverCompleted(false);
    setAssetsReturnConfirmed(false);
    setPolicyAcknowledged(false);
    clearSignature();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Banner */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        borderBottom: '1px solid var(--cds-hairline)',
        paddingBottom: '20px'
      }}>
        <div>
          <div style={{
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            letterSpacing: '0.8px',
            color: 'var(--cds-primary)',
            textTransform: 'uppercase',
            marginBottom: '4px'
          }}>
            MPC Bandra Clinic · Employee Self-Service
          </div>
          <h1 style={{
            fontSize: '28px',
            fontWeight: 300,
            color: 'var(--cds-ink)',
            letterSpacing: '-0.3px',
            margin: 0
          }}>
            Employee Resignation & Exit Form
          </h1>
          <p style={{
            fontSize: '13px',
            color: 'var(--cds-ink-muted)',
            marginTop: '4px',
            marginBottom: 0
          }}>
            Formal resignation application, notice period service calculation, patient handover, and asset clearance acknowledgment.
          </p>
        </div>

        {/* View Switcher */}
        <div style={{ display: 'flex', gap: '0px', border: '1px solid var(--cds-hairline)' }}>
          <button
            onClick={() => setActiveTab('form')}
            style={{
              height: '36px',
              padding: '0 16px',
              border: 'none',
              backgroundColor: activeTab === 'form' ? 'var(--cds-primary)' : 'var(--cds-surface-1)',
              color: activeTab === 'form' ? '#FFFFFF' : 'var(--cds-ink)',
              fontSize: '13px',
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            Fill Resignation Form
          </button>
          <button
            onClick={() => setActiveTab('tracker')}
            style={{
              height: '36px',
              padding: '0 16px',
              border: 'none',
              backgroundColor: activeTab === 'tracker' ? 'var(--cds-primary)' : 'var(--cds-surface-1)',
              color: activeTab === 'tracker' ? '#FFFFFF' : 'var(--cds-ink)',
              fontSize: '13px',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <span>Exit Pipeline ({resignations.length})</span>
          </button>
        </div>
      </div>

      {/* SUCCESS CONFIRMATION MODAL / PANEL */}
      {submittedSuccess && activeTab === 'form' && (
        <div className="carbon-card" style={{
          padding: '32px',
          borderLeft: '4px solid var(--cds-semantic-success)',
          backgroundColor: '#FFFFFF'
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
            <CheckCircle2 size={32} color="#198038" />
            <div style={{ flex: 1 }}>
              <h2 style={{ fontSize: '20px', fontWeight: 400, color: 'var(--cds-ink)', margin: '0 0 8px' }}>
                Resignation Submitted Successfully
              </h2>
              <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', lineHeight: 1.6, margin: '0 0 16px' }}>
                Your formal resignation request has been registered in the MPC Bandra Clinic HR system under Reference ID:
                <strong style={{ color: 'var(--cds-ink)', marginLeft: '6px', fontFamily: 'var(--font-mono)' }}>
                  {generatedRefId}
                </strong>.
                HR Management and Clinical Operations have been notified. Full and Final (FnF) clearance will proceed following notice period completion.
              </p>

              <div style={{
                backgroundColor: 'var(--cds-surface-1)',
                padding: '16px',
                border: '1px solid var(--cds-hairline)',
                marginBottom: '20px',
                fontSize: '13px'
              }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                  <div>
                    <span style={{ color: 'var(--cds-ink-muted)', display: 'block', fontSize: '11px' }}>EMPLOYEE</span>
                    <strong>{employeeName}</strong> ({position})
                  </div>
                  <div>
                    <span style={{ color: 'var(--cds-ink-muted)', display: 'block', fontSize: '11px' }}>NOTICE PERIOD</span>
                    <strong>{contractualNoticeDays} Days</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--cds-ink-muted)', display: 'block', fontSize: '11px' }}>REQUESTED LWD</span>
                    <strong style={{ color: 'var(--cds-primary)' }}>{requestedLastWorkingDay}</strong>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  onClick={() => setActiveTab('tracker')}
                  className="btn btn-primary"
                  style={{ height: '36px', padding: '0 18px', fontSize: '13px' }}
                >
                  View In Exit Pipeline
                </button>
                <button
                  onClick={resetForm}
                  className="btn btn-secondary"
                  style={{ height: '36px', padding: '0 18px', fontSize: '13px' }}
                >
                  Submit Another Application
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FORM TAB */}
      {activeTab === 'form' && !submittedSuccess && (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Clinic Notice Banner */}
          <div style={{
            backgroundColor: 'var(--cds-surface-1)',
            border: '1px solid var(--cds-hairline)',
            borderLeft: '4px solid var(--cds-primary)',
            padding: '16px 20px',
            fontSize: '13px',
            color: 'var(--cds-ink)',
            lineHeight: 1.6
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <ShieldAlert size={16} color="var(--cds-primary)" />
              <strong style={{ fontSize: '13px' }}>MPC Bandra Clinic Resignation & Notice Period Guidelines</strong>
            </div>
            As per MPC Clinic Employment Policy, clinical and managerial staff are required to serve the standard <strong>60-day notice period</strong> (or 30 days for support roles). Unplanned leave taken during the notice period is not permitted and will extend the last working day. Full and Final (FnF) settlement and security deposit release will be processed within <strong>30–60 days</strong> following full asset and case record clearance.
          </div>

          {/* Section 1: Employee Details */}
          <div className="carbon-card" style={{ padding: '24px' }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--cds-ink)',
              margin: '0 0 6px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <User size={18} color="var(--cds-primary)" />
              <span>1. Employee & Employment Information</span>
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', margin: '0 0 20px' }}>
              Select your profile from the registered employee roster or enter your official details manually.
            </p>

            {/* Quick selector */}
            <div style={{ marginBottom: '18px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                Select Active Employee / Candidate (Optional Auto-Fill)
              </label>
              <select
                value={selectedCandidateId}
                onChange={(e) => handleCandidateSelect(e.target.value)}
                style={{
                  width: '100%',
                  height: '38px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--cds-hairline)',
                  padding: '0 12px',
                  fontSize: '13px',
                  color: 'var(--cds-ink)',
                  fontFamily: 'inherit'
                }}
              >
                <option value="">-- Choose employee from clinic roster or type below --</option>
                {candidates.map((cand) => (
                  <option key={cand.id} value={cand.id}>
                    {cand.name} — {cand.positionApplied} ({cand.id})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Full Name <span style={{ color: 'var(--cds-semantic-error)' }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="e.g. Dr. Ramesh Sharma / Priya Verma"
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Position / Role <span style={{ color: 'var(--cds-semantic-error)' }}>*</span>
                </label>
                <select
                  required
                  value={position}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPosition(val);
                    if (val !== 'Other') setCustomPosition('');
                  }}
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    backgroundColor: '#FFFFFF',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value="">Select designation</option>
                  {mpcRoles.map(role => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>

                {position === 'Other' && (
                  <div style={{ marginTop: '8px' }}>
                    <input
                      type="text"
                      required
                      value={customPosition}
                      onChange={(e) => setCustomPosition(e.target.value)}
                      placeholder="Enter custom position / role"
                      style={{
                        width: '100%',
                        height: '38px',
                        border: '1px solid var(--cds-hairline)',
                        padding: '0 12px',
                        fontSize: '13px',
                        backgroundColor: '#FFFFFF',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    backgroundColor: '#FFFFFF',
                    boxSizing: 'border-box'
                  }}
                >
                  <option>Physiotherapy & Rehabilitation</option>
                  <option>Consulting & Medical Direction</option>
                  <option>Clinical Operations & Floor Management</option>
                  <option>Front Desk & Patient Relations</option>
                  <option>Wellness & Pilates</option>
                  <option>Finance & Accounts</option>
                  <option>Marketing & Growth</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Official Email Address
                </label>
                <input
                  type="email"
                  value={employeeEmail}
                  onChange={(e) => setEmployeeEmail(e.target.value)}
                  placeholder="name@mpc.clinic"
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Contact Mobile Number <span style={{ color: 'var(--cds-semantic-error)' }}>*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={employeePhone}
                  onChange={(e) => setEmployeePhone(e.target.value)}
                  placeholder="+91 98200 00000"
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Date of Joining MPC
                </label>
                <input
                  type="date"
                  value={dateOfJoining}
                  onChange={(e) => setDateOfJoining(e.target.value)}
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Resignation Dates & Reason */}
          <div className="carbon-card" style={{ padding: '24px' }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--cds-ink)',
              margin: '0 0 6px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Calendar size={18} color="var(--cds-primary)" />
              <span>2. Resignation Timeline & Reason</span>
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', margin: '0 0 20px' }}>
              Specify your notice period duration, intended last working day, and reason for separation.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Submission Date <span style={{ color: 'var(--cds-semantic-error)' }}>*</span>
                </label>
                <input
                  type="date"
                  required
                  value={submissionDate}
                  onChange={(e) => setSubmissionDate(e.target.value)}
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Notice Period Duration
                </label>
                <select
                  value={contractualNoticeDays}
                  onChange={(e) => handleNoticeDaysChange(Number(e.target.value))}
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    backgroundColor: '#FFFFFF',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value={60}>60 Days (Standard MPC Policy)</option>
                  <option value={30}>30 Days (Probation / Support Roles)</option>
                  <option value={45}>45 Days</option>
                  <option value={90}>90 Days (Executive / Director)</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Requested Last Working Day (LWD) <span style={{ color: 'var(--cds-semantic-error)' }}>*</span>
                </label>
                <input
                  type="date"
                  required
                  value={requestedLastWorkingDay}
                  onChange={(e) => setRequestedLastWorkingDay(e.target.value)}
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                Primary Reason for Resignation <span style={{ color: 'var(--cds-semantic-error)' }}>*</span>
              </label>
              <select
                required
                value={reasonCategory}
                onChange={(e) => setReasonCategory(e.target.value as ResignationRecord['reasonCategory'])}
                style={{
                  width: '100%',
                  height: '38px',
                  border: '1px solid var(--cds-hairline)',
                  padding: '0 12px',
                  fontSize: '13px',
                  backgroundColor: '#FFFFFF',
                  boxSizing: 'border-box'
                }}
              >
                <option value="Better Career Opportunity">Better Career Opportunity / New Offer</option>
                <option value="Higher Education / Research">Higher Education / Clinical Fellowship / Research</option>
                <option value="Relocation / Family Reason">Relocation to Another City / Family Reason</option>
                <option value="Health / Medical Reasons">Health / Medical Reasons</option>
                <option value="Compensation & Growth">Compensation & Career Progression</option>
                <option value="Work Schedule / Commute">Work Schedule / Shift Hours / Commute</option>
                <option value="Personal Circumstances">Personal Circumstances</option>
                <option value="Other">Other Reasons</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                Detailed Statement & Constructive Feedback (Optional / Helpful for HR)
              </label>
              <textarea
                value={detailedReason}
                onChange={(e) => setDetailedReason(e.target.value)}
                rows={3}
                placeholder="Share any context regarding your decision, key learnings, or feedback regarding clinic operations..."
                style={{
                  width: '100%',
                  border: '1px solid var(--cds-hairline)',
                  padding: '10px 12px',
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          {/* Section 3: Patient Care & Handover Plan */}
          <div className="carbon-card" style={{ padding: '24px' }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--cds-ink)',
              margin: '0 0 6px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <Briefcase size={18} color="var(--cds-primary)" />
              <span>3. Clinical Patient Handover & Case Transition</span>
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', margin: '0 0 20px' }}>
              Ensure zero patient disruption. Nominate the colleague who will take over active patient treatment plans.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '16px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Designated Handover Colleague / Lead
                </label>
                <input
                  type="text"
                  value={designatedHandoverPerson}
                  onChange={(e) => setDesignatedHandoverPerson(e.target.value)}
                  placeholder="e.g. Dr. Sameer Patel / Lead Physio"
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '6px' }}>
                  Handover Plan Summary & Notes
                </label>
                <input
                  type="text"
                  value={handoverPlanSummary}
                  onChange={(e) => setHandoverPlanSummary(e.target.value)}
                  placeholder="e.g. 24 ongoing physiotherapy treatment plans reviewed; equipment calibration logs updated"
                  style={{
                    width: '100%',
                    height: '38px',
                    border: '1px solid var(--cds-hairline)',
                    padding: '0 12px',
                    fontSize: '13px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: 'var(--cds-ink)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={patientRecordsHandoverCompleted}
                  onChange={(e) => setPatientRecordsHandoverCompleted(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--cds-primary)' }}
                />
                <span>I confirm that all active patient medical records, exercise prescription charts, and diagnostic notes are up to date in the clinic EMR system.</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: 'var(--cds-ink)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={assetsReturnConfirmed}
                  onChange={(e) => setAssetsReturnConfirmed(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--cds-primary)' }}
                />
                <span>I commit to returning all MPC clinic property (Assigned Tablet / Device, Locker Key, Uniform Scrubs, Employee ID badge) on or before my final working day.</span>
              </label>
            </div>
          </div>

          {/* Section 4: Employee Undertaking & Digital Signature */}
          <div className="carbon-card" style={{ padding: '24px' }}>
            <h3 style={{
              fontSize: '16px',
              fontWeight: 600,
              color: 'var(--cds-ink)',
              margin: '0 0 6px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <CheckCircle2 size={18} color="var(--cds-primary)" />
              <span>4. Formal Declaration & Digital Signature</span>
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', margin: '0 0 20px' }}>
              Read the policy undertaking and sign below using your pointer or touch screen.
            </p>

            <div style={{
              backgroundColor: 'var(--cds-surface-1)',
              padding: '16px',
              border: '1px solid var(--cds-hairline)',
              marginBottom: '20px'
            }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '13px', color: 'var(--cds-ink)', cursor: 'pointer', lineHeight: 1.5 }}>
                <input
                  type="checkbox"
                  required
                  checked={policyAcknowledged}
                  onChange={(e) => setPolicyAcknowledged(e.target.checked)}
                  style={{ width: '16px', height: '16px', marginTop: '2px', accentColor: 'var(--cds-primary)' }}
                />
                <span>
                  <strong>Employee Resignation Declaration:</strong> I hereby tender my voluntary resignation from My Pain Clinic Global (Bandra Clinic). I understand that submission of this form initiates my notice period. I confirm that I will fulfill all handover duties, refrain from taking unapproved leave, and return all clinic assets. I understand that the Full & Final (FnF) settlement will be processed within 30–60 days following my last working day as per clinic policy.
                </span>
              </label>
            </div>

            {/* Signature Canvas */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                  Employee Digital Signature (Draw Inside Box Below) <span style={{ color: 'var(--cds-semantic-error)' }}>*</span>
                </label>
                <button
                  type="button"
                  onClick={clearSignature}
                  className="btn btn-tertiary"
                  style={{ height: '28px', padding: '0 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <Eraser size={12} />
                  <span>Clear Signature</span>
                </button>
              </div>

              <div style={{
                border: '1px solid var(--cds-hairline)',
                backgroundColor: '#FFFFFF',
                width: '100%',
                height: '140px',
                position: 'relative'
              }}>
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={140}
                  onPointerDown={startDrawing}
                  onPointerMove={draw}
                  onPointerUp={stopDrawing}
                  onPointerLeave={stopDrawing}
                  style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'crosshair' }}
                />
                {!hasDrawnSig && (
                  <div style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    pointerEvents: 'none',
                    color: 'var(--cds-ink-subtle)',
                    fontSize: '12px'
                  }}>
                    Sign here with your mouse, finger, or stylus
                  </div>
                )}
              </div>
            </div>

            {/* Submit Bar */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: '24px',
              paddingTop: '20px',
              borderTop: '1px solid var(--cds-hairline)'
            }}>
              <button
                type="button"
                onClick={resetForm}
                className="btn btn-tertiary"
                style={{ height: '40px', padding: '0 20px', fontSize: '13px' }}
              >
                Reset Form
              </button>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ height: '40px', padding: '0 24px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <Send size={15} />
                <span>Submit Official Resignation</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TRACKER TAB: Resignation Pipeline */}
      {activeTab === 'tracker' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="carbon-card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--cds-ink)', margin: '0 0 4px' }}>
                  Resignation & Exit Pipeline ({resignations.length})
                </h3>
                <p style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', margin: 0 }}>
                  Active resignation applications under notice period or awaiting HR clearance.
                </p>
              </div>

              <button
                onClick={() => {
                  setSubmittedSuccess(false);
                  setActiveTab('form');
                }}
                className="btn btn-primary"
                style={{ height: '36px', padding: '0 16px', fontSize: '13px' }}
              >
                + New Resignation
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="carbon-table">
                <thead>
                  <tr>
                    <th>Ref ID / Employee</th>
                    <th>Designation</th>
                    <th>Submission Date</th>
                    <th>Notice Days</th>
                    <th>Requested LWD</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {resignations.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--cds-ink-muted)' }}>
                        No resignation records filed yet.
                      </td>
                    </tr>
                  ) : (
                    resignations.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--cds-ink)' }}>{r.employeeName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)', fontFamily: 'var(--font-mono)' }}>
                            {r.id} · {r.candidateId}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '13px' }}>{r.position}</div>
                          <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>{r.department}</div>
                        </td>
                        <td>{r.submissionDate}</td>
                        <td>
                          <span style={{
                            display: 'inline-block',
                            padding: '2px 8px',
                            backgroundColor: 'var(--cds-surface-1)',
                            border: '1px solid var(--cds-hairline)',
                            fontSize: '11px',
                            fontWeight: 600
                          }}>
                            {r.contractualNoticeDays} Days
                          </span>
                        </td>
                        <td>
                          <strong style={{ color: 'var(--cds-primary)' }}>{r.requestedLastWorkingDay}</strong>
                        </td>
                        <td>
                          <span className={`tag ${
                            r.status === 'Approved' || r.status === 'Exit Completed'
                              ? 'tag-green'
                              : r.status === 'Notice Period Serving'
                              ? 'tag-blue'
                              : 'tag-gray'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            onClick={() => {
                              setSelectedResignation(r);
                              setReviewRemark(r.hrRemarks || '');
                            }}
                            className="btn btn-tertiary"
                            style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                          >
                            <Eye size={13} style={{ marginRight: '4px' }} />
                            <span>Details</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL MODAL FOR RESIGNATION */}
      {selectedResignation && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(22, 22, 22, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid var(--cds-hairline)',
            width: '100%',
            maxWidth: '680px',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: '28px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '12px' }}>
              <div>
                <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--cds-primary)' }}>
                  {selectedResignation.id}
                </span>
                <h3 style={{ fontSize: '20px', fontWeight: 400, margin: '4px 0 0', color: 'var(--cds-ink)' }}>
                  Resignation Details: {selectedResignation.employeeName}
                </h3>
              </div>
              <button
                onClick={() => setSelectedResignation(null)}
                className="btn btn-tertiary"
                style={{ height: '32px', padding: '0 10px', fontSize: '12px' }}
              >
                Close
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '18px', fontSize: '13px' }}>
              <div>
                <span style={{ color: 'var(--cds-ink-muted)', fontSize: '11px', display: 'block' }}>DESIGNATION</span>
                <strong>{selectedResignation.position}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--cds-ink-muted)', fontSize: '11px', display: 'block' }}>DEPARTMENT</span>
                <span>{selectedResignation.department}</span>
              </div>
              <div>
                <span style={{ color: 'var(--cds-ink-muted)', fontSize: '11px', display: 'block' }}>SUBMISSION DATE</span>
                <span>{selectedResignation.submissionDate}</span>
              </div>
              <div>
                <span style={{ color: 'var(--cds-ink-muted)', fontSize: '11px', display: 'block' }}>REQUESTED LAST WORKING DAY</span>
                <strong style={{ color: 'var(--cds-primary)' }}>{selectedResignation.requestedLastWorkingDay}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--cds-ink-muted)', fontSize: '11px', display: 'block' }}>REASON CATEGORY</span>
                <span>{selectedResignation.reasonCategory}</span>
              </div>
              <div>
                <span style={{ color: 'var(--cds-ink-muted)', fontSize: '11px', display: 'block' }}>HANDOVER RECIPIENT</span>
                <span>{selectedResignation.designatedHandoverPerson || 'Not assigned'}</span>
              </div>
            </div>

            {selectedResignation.detailedReason && (
              <div style={{
                backgroundColor: 'var(--cds-surface-1)',
                padding: '12px 16px',
                border: '1px solid var(--cds-hairline)',
                marginBottom: '18px',
                fontSize: '13px'
              }}>
                <span style={{ fontSize: '11px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>
                  EMPLOYEE STATEMENT:
                </span>
                <p style={{ margin: 0, fontStyle: 'italic', color: 'var(--cds-ink)', lineHeight: 1.5 }}>
                  "{selectedResignation.detailedReason}"
                </p>
              </div>
            )}

            {/* Handover & Clearance Status */}
            <div style={{ marginBottom: '18px', fontSize: '13px' }}>
              <div style={{ fontWeight: 600, marginBottom: '8px' }}>Clearance & Handover Checklist:</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={14} color={selectedResignation.patientRecordsHandoverCompleted ? '#198038' : '#8D8D8D'} />
                  <span>EMR Case Records & Patient Handover Completed</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={14} color={selectedResignation.assetsReturnConfirmed ? '#198038' : '#8D8D8D'} />
                  <span>Clinic Assets (Tablet, Scrubs, Locker Key) Return Undertaking</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Check size={14} color={selectedResignation.policyAcknowledged ? '#198038' : '#8D8D8D'} />
                  <span>MPC Notice Period & FnF (30–60 Day) Policy Acknowledged</span>
                </div>
              </div>
            </div>

            {/* Signature Preview */}
            {selectedResignation.employeeSignature && (
              <div style={{ marginBottom: '20px' }}>
                <span style={{ fontSize: '11px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  EMPLOYEE DIGITAL SIGNATURE:
                </span>
                <div style={{ border: '1px solid var(--cds-hairline)', padding: '6px', width: '220px', height: '60px', backgroundColor: '#FAFAFA' }}>
                  <img
                    src={selectedResignation.employeeSignature}
                    alt="Employee Signature"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                </div>
              </div>
            )}

            <div style={{ marginTop: '16px', borderTop: '1px solid var(--cds-hairline)', paddingTop: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                HR Review Remarks & Settlement Notes:
              </label>
              <input
                type="text"
                value={reviewRemark}
                onChange={(e) => setReviewRemark(e.target.value)}
                placeholder="e.g. Handover verified with Dr. Sameer Patel; iPad Mini & Locker key received."
                className="form-input"
                style={{ fontSize: '13px' }}
              />
            </div>

            {/* HR Action Controls */}
            {onUpdateResignationStatus && (
              <div style={{
                paddingTop: '16px',
                borderTop: '1px solid var(--cds-hairline)',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px'
              }}>
                {selectedResignation.status === 'Pending HR Review' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateResignationStatus(selectedResignation.id, 'Withdrawn', reviewRemark || 'Application withdrawn by request.');
                        setSelectedResignation(null);
                      }}
                      className="btn btn-secondary"
                      style={{ height: '34px', fontSize: '12px' }}
                    >
                      Decline / Withdraw
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateResignationStatus(selectedResignation.id, 'Notice Period Serving', reviewRemark || 'Resignation accepted. Serving 60-day notice.');
                        setSelectedResignation(null);
                      }}
                      className="btn btn-primary"
                      style={{ height: '34px', fontSize: '12px' }}
                    >
                      Acknowledge & Start Notice Period
                    </button>
                  </>
                )}
                {selectedResignation.status === 'Notice Period Serving' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateResignationStatus(selectedResignation.id, 'Clearance In Progress', reviewRemark || 'Clinical handover complete; verifying asset returns.');
                        setSelectedResignation(null);
                      }}
                      className="btn btn-secondary"
                      style={{ height: '34px', fontSize: '12px' }}
                    >
                      Initiate Asset Clearance
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateResignationStatus(selectedResignation.id, 'Exit Completed', reviewRemark || 'Full handover and asset return completed. FnF queued.');
                        setSelectedResignation(null);
                      }}
                      className="btn btn-primary"
                      style={{ height: '34px', fontSize: '12px' }}
                    >
                      Mark Exit Completed
                    </button>
                  </>
                )}
                {selectedResignation.status === 'Clearance In Progress' && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateResignationStatus(selectedResignation.id, 'Exit Completed', reviewRemark || 'Full handover and asset return completed. FnF queued.');
                      setSelectedResignation(null);
                    }}
                    className="btn btn-primary"
                    style={{ height: '34px', fontSize: '12px' }}
                  >
                    Mark Exit Completed
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await api.syncResignationToEmployeeBank(selectedResignation.id);
                      alert(`Successfully archived ${selectedResignation.employeeName} to Old Employee Data Bank!`);
                    } catch (e: any) {
                      alert('Sync notice: ' + (e.message || 'Already in Employee Bank'));
                    }
                  }}
                  className="btn btn-secondary"
                  style={{ height: '34px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                  title="Archive to Employee Bank for future talent reach-out"
                >
                  <Database size={13} />
                  <span>Save to Employee Bank</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
