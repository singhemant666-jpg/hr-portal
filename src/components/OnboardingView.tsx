import React, { useState, useEffect, useRef } from 'react';
import { Candidate, Language, OnboardingRecord } from '../types';
import { onboardingTasks, policies } from '../mockData';
import { translations } from '../i18n';
import { CheckCircle2, ShieldCheck, FileCheck, Save, Edit2, AlertCircle } from 'lucide-react';

interface OnboardingViewProps {
  candidates: Candidate[];
  onboardingRecords: Record<string, OnboardingRecord>;
  language: Language;
  onSaveOnboarding: (record: OnboardingRecord) => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  candidates,
  onboardingRecords,
  language,
  onSaveOnboarding
}) => {
  const hiredCandidates = candidates.filter(c => c.status === 'Hired');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(
    hiredCandidates[0]?.id || candidates[0]?.id || ''
  );

  const selectedCandidate = candidates.find(c => c.id === selectedCandidateId) || hiredCandidates[0] || candidates[0];
  const existingRecord = onboardingRecords[selectedCandidate?.id];

  const [joiningDate, setJoiningDate] = useState(existingRecord?.joiningDate || selectedCandidate?.earliestJoining || '');
  const [acceptedSalary, setAcceptedSalary] = useState<string | number>(existingRecord?.acceptedSalary || selectedCandidate?.agreedSalary || selectedCandidate?.expectedSalary || '');
  const [hrRepresentative, setHrRepresentative] = useState(existingRecord?.hr || 'Sunita Rao (HR Manager)');

  // 15 Tasks
  const [taskStates, setTaskStates] = useState<Record<number, { status: string; remarks: string }>>(
    existingRecord?.tasks || {}
  );

  // Policy & Signatures
  const [policyAcknowledged, setPolicyAcknowledged] = useState(!!existingRecord?.policyAcknowledged);
  const [employeeSignName, setEmployeeSignName] = useState(existingRecord?.employeeSignName || selectedCandidate?.name || '');
  const [onboardRemarks, setOnboardRemarks] = useState(existingRecord?.remarks || '');
  const [isCompleted, setIsCompleted] = useState(!!existingRecord?.completed);

  // Canvas Refs for signatures
  const employeeCanvasRef = useRef<HTMLCanvasElement>(null);
  const hrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [employeeSigDrawn, setEmployeeSigDrawn] = useState(false);
  const [hrSigDrawn, setHrSigDrawn] = useState(false);
  const [noticeMsg, setNoticeMsg] = useState<{ text: string; type: 'success' | 'warn' } | null>(null);

  useEffect(() => {
    if (selectedCandidate) {
      const rec = onboardingRecords[selectedCandidate.id];
      setJoiningDate(rec?.joiningDate || selectedCandidate.earliestJoining || selectedCandidate.joiningDate || '');
      setAcceptedSalary(rec?.acceptedSalary || selectedCandidate.agreedSalary || selectedCandidate.expectedSalary || '');
      setHrRepresentative(rec?.hr || 'Sunita Rao (HR Manager)');
      setTaskStates(rec?.tasks || {});
      setPolicyAcknowledged(!!rec?.policyAcknowledged);
      setEmployeeSignName(rec?.employeeSignName || selectedCandidate.name);
      setOnboardRemarks(rec?.remarks || '');
      setIsCompleted(!!rec?.completed);

      clearCanvas(employeeCanvasRef.current);
      clearCanvas(hrCanvasRef.current);
      setEmployeeSigDrawn(false);
      setHrSigDrawn(false);
    }
  }, [selectedCandidateId, onboardingRecords]);

  // Setup signature drawing
  useEffect(() => {
    setupDrawing(employeeCanvasRef.current, () => setEmployeeSigDrawn(true));
    setupDrawing(hrCanvasRef.current, () => setHrSigDrawn(true));
  }, []);

  const setupDrawing = (canvas: HTMLCanvasElement | null, onDraw: () => void) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let drawing = false;
    canvas.width = canvas.clientWidth * 2;
    canvas.height = canvas.clientHeight * 2;
    ctx.scale(2, 2);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0F62FE'; // IBM Blue signature stroke

    const getPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      return {
        x: (clientX - rect.left),
        y: (clientY - rect.top)
      };
    };

    const start = (e: any) => {
      drawing = true;
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      onDraw();
    };

    const move = (e: any) => {
      if (!drawing) return;
      e.preventDefault();
      const p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };

    const stop = () => {
      drawing = false;
    };

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);

    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', stop);
  };

  const clearCanvas = (canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const handleTaskStatusChange = (index: number, newStatus: string) => {
    setTaskStates(prev => ({
      ...prev,
      [index]: {
        status: newStatus,
        remarks: prev[index]?.remarks || ''
      }
    }));
  };

  const handleTaskRemarkChange = (index: number, newRemark: string) => {
    setTaskStates(prev => ({
      ...prev,
      [index]: {
        status: prev[index]?.status || 'Pending',
        remarks: newRemark
      }
    }));
  };

  const handleSave = (complete: boolean) => {
    if (!selectedCandidate) return;

    if (complete) {
      const pendingCount = onboardingTasks.filter((_, i) => {
        const s = taskStates[i]?.status;
        return !s || (s !== 'Completed' && s !== 'Not Applicable');
      }).length;

      if (pendingCount > 0) {
        setNoticeMsg({
          text: `Cannot complete onboarding: ${pendingCount} checklist tasks are still pending.`,
          type: 'warn'
        });
        return;
      }

      if (!policyAcknowledged) {
        setNoticeMsg({
          text: 'Employee policy acknowledgement is required before completion.',
          type: 'warn'
        });
        return;
      }
    }

    const employeeSig = employeeCanvasRef.current?.toDataURL('image/png');
    const hrSig = hrCanvasRef.current?.toDataURL('image/png');

    const record: OnboardingRecord = {
      candidateId: selectedCandidate.id,
      tasks: taskStates,
      joiningDate,
      acceptedSalary,
      hr: hrRepresentative,
      policyAcknowledged,
      employeeSignName,
      employeeSignature: employeeSig,
      hrSignature: hrSig,
      remarks: onboardRemarks,
      completed: complete,
      completedAt: complete ? new Date().toISOString() : undefined,
      updated: new Date().toISOString().slice(0, 10)
    };

    onSaveOnboarding(record);
    setIsCompleted(complete);
    setNoticeMsg({
      text: complete ? 'Employee onboarding verified and saved to database.' : 'Onboarding progress saved successfully.',
      type: 'success'
    });
    setTimeout(() => setNoticeMsg(null), 3500);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '14px', color: 'var(--cds-primary)', marginBottom: '8px' }}>
            Recruitment pipeline · Stage 4 of 4
          </div>
          <h1 style={{ fontSize: '32px', fontWeight: 300, color: 'var(--cds-ink)' }}>
            Employee Onboarding
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
            Verify qualification documents, allocate clinic assets, review MPC Bandra policies, and capture signatures.
          </p>
        </div>

        <span className="badge badge-gray" style={{ fontSize: '12px', padding: '6px 12px' }}>
          Stage 4 of 4
        </span>
      </div>

      {noticeMsg && (
        <div style={{
          backgroundColor: noticeMsg.type === 'success' ? 'var(--cds-semantic-success-light)' : 'var(--cds-semantic-warning-light)',
          borderLeft: `4px solid ${noticeMsg.type === 'success' ? 'var(--cds-semantic-success)' : 'var(--cds-semantic-warning)'}`,
          padding: '14px 18px',
          color: noticeMsg.type === 'success' ? 'var(--cds-semantic-success)' : '#8A6100',
          fontSize: '14px',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {noticeMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{noticeMsg.text}</span>
        </div>
      )}

      {!selectedCandidate ? (
        <div style={{
          backgroundColor: 'var(--colors-canvas)',
          border: '1px solid var(--colors-hairline)',
          borderRadius: 'var(--rounded-md)',
          padding: '56px 32px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            backgroundColor: 'var(--colors-canvas-soft)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--colors-accent)'
          }}>
            <FileCheck size={28} />
          </div>
          <h3 style={{ fontSize: '20px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0 }}>
            No Candidates in Stage 4 (Employee Onboarding)
          </h3>
          <p style={{ fontSize: '14px', color: 'var(--colors-text-muted)', margin: 0, maxWidth: '440px' }}>
            Hired candidates who have accepted their clinic job offer will appear here for document verification, asset allocation, and policy acknowledgements.
          </p>
        </div>
      ) : (
        <>
          {/* Candidate Picker Bar */}
          <div className="carbon-card" style={{ padding: '20px 24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', alignItems: 'center' }}>
          <div>
            <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              Hired employee *
            </label>
            <select
              value={selectedCandidateId}
              onChange={(e) => setSelectedCandidateId(e.target.value)}
              className="form-select"
            >
              {candidates.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.positionApplied} ({c.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              Date of joining *
            </label>
            <input
              type="date"
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              Offered salary accepted (₹) *
            </label>
            <input
              type="number"
              value={acceptedSalary}
              onChange={(e) => setAcceptedSalary(e.target.value)}
              className="form-input"
              style={{ fontWeight: 600, color: 'var(--cds-semantic-success)' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              HR representative
            </label>
            <input
              type="text"
              value={hrRepresentative}
              onChange={(e) => setHrRepresentative(e.target.value)}
              className="form-input"
            />
          </div>
        </div>
      </div>

      {/* Split: Left 15 Tasks | Right 11 Policies + Signatures */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
        {/* Left: 15-Item Document & Asset Checklist */}
        <div className="carbon-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '12px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)' }}>
              Employee document & task checklist
            </h3>
            <span className="badge badge-blue">15 Steps</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '700px', overflowY: 'auto', paddingRight: '6px' }}>
            {onboardingTasks.map((task, idx) => {
              const currentStatus = taskStates[idx]?.status || 'Pending';
              const currentRemarks = taskStates[idx]?.remarks || '';
              return (
                <div
                  key={idx}
                  style={{
                    backgroundColor: 'var(--cds-surface-1)',
                    border: '1px solid var(--cds-hairline)',
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--cds-ink)' }}>
                        {idx + 1}. {task[0]}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '2px' }}>
                        {task[1]}
                      </div>
                    </div>

                    <select
                      value={currentStatus}
                      onChange={(e) => handleTaskStatusChange(idx, e.target.value)}
                      className="form-select"
                      style={{
                        width: '160px',
                        height: '34px',
                        fontSize: '12px',
                        backgroundColor: currentStatus === 'Completed' ? '#DEFBE6' : 'var(--cds-canvas)',
                        color: currentStatus === 'Completed' ? '#0E6027' : 'var(--cds-ink)',
                        border: '1px solid var(--cds-hairline)'
                      }}
                    >
                      <option>Pending</option>
                      <option>Completed</option>
                      <option>Awaiting Employee</option>
                      <option>Not Applicable</option>
                    </select>
                  </div>

                  <input
                    type="text"
                    value={currentRemarks}
                    onChange={(e) => handleTaskRemarkChange(idx, e.target.value)}
                    placeholder="Remarks / reference identifier (optional)"
                    className="form-input"
                    style={{ height: '32px', fontSize: '12px', backgroundColor: 'var(--cds-canvas)' }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Policy Review & Digital Signatures */}
        <div className="carbon-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '12px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)' }}>
              MPC – Bandra Employment Policy Letter
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
              Review these 11 employment conditions with the employee before capturing signature.
            </p>
          </div>

          {/* 11 Policies List */}
          <div style={{ maxHeight: '240px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', paddingRight: '6px' }}>
            {policies.map((p, idx) => (
              <div key={idx} style={{ borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '8px' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                  {idx + 1}. {p[0]}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', lineHeight: 1.4, marginTop: '2px' }}>
                  {p[1]}
                </div>
              </div>
            ))}
          </div>

          {/* Policy Acknowledgement */}
          <div style={{
            backgroundColor: 'var(--cds-surface-1)',
            padding: '14px',
            border: '1px solid var(--cds-hairline)'
          }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '12px', color: 'var(--cds-ink)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={policyAcknowledged}
                onChange={(e) => setPolicyAcknowledged(e.target.checked)}
                style={{ marginTop: '2px' }}
              />
              <span>
                <strong>Employee acknowledgement:</strong> I confirm that I have been given an opportunity to read and ask questions about the policies above. My signature acknowledges receipt and discussion.
              </span>
            </label>
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              Employee Full Name
            </label>
            <input
              type="text"
              value={employeeSignName}
              onChange={(e) => setEmployeeSignName(e.target.value)}
              placeholder="Type full legal name"
              className="form-input"
            />
          </div>

          {/* Employee Signature Canvas */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)' }}>
                Employee signature (draw below)
              </label>
              <button
                type="button"
                onClick={() => {
                  clearCanvas(employeeCanvasRef.current);
                  setEmployeeSigDrawn(false);
                }}
                className="btn btn-secondary"
                style={{ height: '24px', padding: '0 8px', fontSize: '11px' }}
              >
                Clear
              </button>
            </div>
            <canvas
              ref={employeeCanvasRef}
              style={{
                width: '100%',
                height: '90px',
                backgroundColor: 'var(--cds-surface-1)',
                border: '1px dashed var(--cds-ink-subtle)',
                cursor: 'crosshair',
                display: 'block'
              }}
            />
          </div>

          {/* HR Signature Canvas */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)' }}>
                HR representative signature (draw below)
              </label>
              <button
                type="button"
                onClick={() => {
                  clearCanvas(hrCanvasRef.current);
                  setHrSigDrawn(false);
                }}
                className="btn btn-secondary"
                style={{ height: '24px', padding: '0 8px', fontSize: '11px' }}
              >
                Clear
              </button>
            </div>
            <canvas
              ref={hrCanvasRef}
              style={{
                width: '100%',
                height: '90px',
                backgroundColor: 'var(--cds-surface-1)',
                border: '1px dashed var(--cds-ink-subtle)',
                cursor: 'crosshair',
                display: 'block'
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              Additional onboarding remarks
            </label>
            <textarea
              rows={2}
              value={onboardRemarks}
              onChange={(e) => setOnboardRemarks(e.target.value)}
              placeholder="e.g. Uniform Scrubs size M issued; locker assigned."
              className="form-textarea"
              style={{ fontSize: '12px' }}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', borderTop: '1px solid var(--cds-hairline)', paddingTop: '16px' }}>
            <button
              type="button"
              onClick={() => handleSave(false)}
              className="btn btn-secondary"
            >
              Save progress
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="btn btn-primary"
            >
              <CheckCircle2 size={16} />
              <span>Complete onboarding</span>
            </button>
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
};
