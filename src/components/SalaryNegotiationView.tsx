import React, { useState, useEffect } from 'react';
import { Candidate, Language, SalaryRecord } from '../types';
import { translations } from '../i18n';
import { DollarSign, Save, RotateCcw, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface SalaryNegotiationViewProps {
  candidates: Candidate[];
  language: Language;
  onSaveSalary: (candidateId: string, record: SalaryRecord, nextStatus: Candidate['status']) => void;
}

export const SalaryNegotiationView: React.FC<SalaryNegotiationViewProps> = ({
  candidates,
  language,
  onSaveSalary
}) => {
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('mpc_salary_cand');
      if (saved) return saved;
    }
    return candidates.find(c => c.status === 'Salary Negotiation')?.id || candidates[0]?.id || '';
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && selectedCandidateId) {
      localStorage.setItem('mpc_salary_cand', selectedCandidateId);
    }
  }, [selectedCandidateId]);

  const selectedCandidate = candidates.find(c => c.id === selectedCandidateId) || candidates[0];

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [currentSalary, setCurrentSalary] = useState<number | string>(selectedCandidate?.currentSalary || '');
  const [expectedSalary, setExpectedSalary] = useState<number | string>(selectedCandidate?.expectedSalary || '');
  const [proposedSalary, setProposedSalary] = useState<number | string>(selectedCandidate?.salaryRecord?.proposedSalary || '');
  const [agreedSalary, setAgreedSalary] = useState<number | string>(selectedCandidate?.agreedSalary || '');
  const [offerStatus, setOfferStatus] = useState<SalaryRecord['offerStatus']>(selectedCandidate?.salaryRecord?.offerStatus || 'Negotiation in Progress');
  const [nextStatus, setNextStatus] = useState<Candidate['status']>(selectedCandidate?.status || 'Salary Negotiation');
  const [joiningDate, setJoiningDate] = useState(selectedCandidate?.earliestJoining || selectedCandidate?.joiningDate || '');
  const [approver, setApprover] = useState(selectedCandidate?.salaryRecord?.approver || '');
  const [notes, setNotes] = useState(selectedCandidate?.salaryRecord?.notes || '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (selectedCandidate) {
      setCurrentSalary(selectedCandidate.currentSalary || '');
      setExpectedSalary(selectedCandidate.expectedSalary || '');
      setProposedSalary(selectedCandidate.salaryRecord?.proposedSalary || '');
      setAgreedSalary(selectedCandidate.agreedSalary || selectedCandidate.salaryRecord?.agreedSalary || '');
      setOfferStatus(selectedCandidate.salaryRecord?.offerStatus || 'Negotiation in Progress');
      setNextStatus(selectedCandidate.status === 'Hired' ? 'Hired' : 'Salary Negotiation');
      setJoiningDate(selectedCandidate.joiningDate || selectedCandidate.earliestJoining || '');
      setApprover(selectedCandidate.salaryRecord?.approver || 'Dr. Sameer Patel (Clinical Director)');
      setNotes(selectedCandidate.salaryRecord?.notes || '');
      setSavedNotice(false);
    }
  }, [selectedCandidateId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate) return;

    const record: SalaryRecord = {
      date,
      currentSalary,
      expectedSalary,
      proposedSalary,
      agreedSalary,
      offerStatus,
      joiningDate,
      approver,
      notes,
      updated: new Date().toISOString().slice(0, 10)
    };

    onSaveSalary(selectedCandidate.id, record, nextStatus);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '14px', color: 'var(--cds-primary)', marginBottom: '8px' }}>
            Recruitment pipeline · Stage 3 of 4
          </div>
          <h1 style={{ fontSize: '32px', fontWeight: 300, color: 'var(--cds-ink)' }}>
            Salary Negotiation & Offer
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
            Record salary discussions, clinic approvals, proposed figures, and joining commitments.
          </p>
        </div>

        <span className="badge badge-gray" style={{ fontSize: '12px', padding: '6px 12px' }}>
          Stage 3 of 4
        </span>
      </div>

      {savedNotice && (
        <div style={{
          backgroundColor: 'var(--cds-semantic-success-light)',
          borderLeft: '4px solid var(--cds-semantic-success)',
          padding: '14px 18px',
          color: 'var(--cds-semantic-success)',
          fontSize: '14px',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <CheckCircle2 size={18} />
          <span>Salary negotiation and offer record saved successfully.</span>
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
            <DollarSign size={28} />
          </div>
          <h3 style={{ fontSize: '20px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0 }}>
            No Candidates in Stage 3 (Salary Negotiation)
          </h3>
          <p style={{ fontSize: '14px', color: 'var(--colors-text-muted)', margin: 0, maxWidth: '440px' }}>
            Candidates who complete the interview assessment and receive positive recommendations will appear here for compensation structuring and offer generation.
          </p>
        </div>
      ) : (
        /* Form */
        <form onSubmit={handleSubmit} className="carbon-card" style={{ padding: '28px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px', marginBottom: '24px' }}>
          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Candidate *
            </label>
            <select
              value={selectedCandidateId}
              onChange={(e) => setSelectedCandidateId(e.target.value)}
              className="form-select"
              required
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {c.positionApplied} ({c.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Negotiation Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Current Monthly Salary (₹)
            </label>
            <input
              type="number"
              min="0"
              value={currentSalary}
              onChange={(e) => setCurrentSalary(e.target.value)}
              placeholder="e.g. 38000"
              className="form-input"
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Expected Monthly Salary (₹)
            </label>
            <input
              type="number"
              min="0"
              value={expectedSalary}
              onChange={(e) => setExpectedSalary(e.target.value)}
              placeholder="e.g. 45000"
              className="form-input"
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              MPC Proposed Monthly Salary (₹)
            </label>
            <input
              type="number"
              min="0"
              value={proposedSalary}
              onChange={(e) => setProposedSalary(e.target.value)}
              placeholder="e.g. 42000"
              className="form-input"
              style={{ fontWeight: 600, color: 'var(--cds-primary)' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Agreed / Accepted Monthly Salary (₹)
            </label>
            <input
              type="number"
              min="0"
              value={agreedSalary}
              onChange={(e) => setAgreedSalary(e.target.value)}
              placeholder="e.g. 44000"
              className="form-input"
              style={{ fontWeight: 600, color: 'var(--cds-semantic-success)' }}
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Offer Status
            </label>
            <select
              value={offerStatus}
              onChange={(e) => setOfferStatus(e.target.value as any)}
              className="form-select"
            >
              <option>Not Started</option>
              <option>Negotiation in Progress</option>
              <option>Pending Approval</option>
              <option>Offer Sent</option>
              <option>Accepted</option>
              <option>Declined</option>
              <option>Revised Offer Required</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Next Recruitment Status
            </label>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as any)}
              className="form-select"
            >
              <option>Salary Negotiation</option>
              <option>Offer Approval</option>
              <option>Hired</option>
              <option>On Hold</option>
              <option>Rejected</option>
              <option>Withdrawn</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Proposed Date of Joining
            </label>
            <input
              type="date"
              value={joiningDate}
              onChange={(e) => setJoiningDate(e.target.value)}
              className="form-input"
            />
          </div>

          <div>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Offer Approval By
            </label>
            <input
              type="text"
              value={approver}
              onChange={(e) => setApprover(e.target.value)}
              placeholder="Approver name"
              className="form-input"
            />
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
              Negotiation Notes / Conditions
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Discussion summary, benefits, shift conditions or reason for decision"
              className="form-textarea"
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--cds-hairline)', paddingTop: '20px' }}>
          <button
            type="button"
            onClick={() => {
              setProposedSalary('');
              setAgreedSalary('');
              setNotes('');
            }}
            className="btn btn-secondary"
          >
            Clear Form
          </button>
          <button type="submit" className="btn btn-primary" style={{ padding: '0 24px' }}>
            <Save size={16} />
            <span>Save Salary & Offer</span>
          </button>
        </div>
      </form>
      )}
    </div>
  );
};
