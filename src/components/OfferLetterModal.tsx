import React, { useState } from 'react';
import { Candidate, OfferLetter, Language } from '../types';
import { translations } from '../i18n';
import { 
  FileCheck2, 
  X, 
  Printer, 
  ShieldCheck, 
  MessageSquare
} from 'lucide-react';

interface OfferLetterModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate?: Candidate | null;
  existingOffer?: OfferLetter;
  language: Language;
  onSaveOffer: (offer: OfferLetter) => void;
  onSendWhatsApp: (candidate: Candidate, offer: OfferLetter) => void;
}

export const OfferLetterModal: React.FC<OfferLetterModalProps> = ({
  isOpen,
  onClose,
  candidate,
  existingOffer,
  language,
  onSaveOffer,
  onSendWhatsApp
}) => {
  const t = translations[language];

  const candName = candidate?.name || 'Selected Candidate';
  const candEmail = candidate?.email || 'candidate@example.com';
  const candId = candidate?.id || 'CAND-001';
  const candJobId = candidate?.jobId || 'MPC-JOB-01';

  const [roleTitle, setRoleTitle] = useState(existingOffer?.roleTitle || candidate?.positionApplied || 'Treating Physiotherapist');
  const [department, setDepartment] = useState(existingOffer?.department || 'Physiotherapy & Rehabilitation');
  const [compensation, setCompensation] = useState<string>(
    existingOffer?.annualCompensation || 
    (candidate?.agreedSalary ? `₹${(Number(candidate.agreedSalary) * 12).toLocaleString('en-IN')} INR (₹${Number(candidate.agreedSalary).toLocaleString('en-IN')}/mo)` :
     candidate?.expectedSalary ? `₹${(Number(candidate.expectedSalary) * 12).toLocaleString('en-IN')} INR (₹${Number(candidate.expectedSalary).toLocaleString('en-IN')}/mo)` : 
     '₹6,00,000 INR (₹50,000/mo)')
  );
  const [joiningDate, setJoiningDate] = useState(existingOffer?.joiningDate || candidate?.earliestJoining || candidate?.joiningDate || '15 November 2026');
  const [location, setLocation] = useState(existingOffer?.location || 'MPC Bandra Clinic, Mumbai');
  const [reportingManager, setReportingManager] = useState(existingOffer?.reportingManager || 'Dr. Sameer Patel (Clinical Director)');
  const [status, setStatus] = useState<OfferLetter['status']>(existingOffer?.status || 'Draft');

  if (!isOpen) return null;

  const handleApprove = () => {
    setStatus('Approved');
    const updatedOffer: OfferLetter = {
      id: existingOffer?.id || `OFFER-${Date.now()}`,
      candidateId: candId,
      jobId: candJobId,
      roleTitle,
      department,
      annualCompensation: compensation,
      joiningDate,
      location,
      reportingManager,
      status: 'Approved',
      approvedBy: 'Authorized HR Director',
      generatedAt: new Date().toLocaleString()
    };
    onSaveOffer(updatedOffer);
  };

  const handleSendViaWhatsApp = () => {
    const updatedOffer: OfferLetter = {
      id: existingOffer?.id || `OFFER-${Date.now()}`,
      candidateId: candId,
      jobId: candJobId,
      roleTitle,
      department,
      annualCompensation: compensation,
      joiningDate,
      location,
      reportingManager,
      status: 'Sent',
      approvedBy: existingOffer?.approvedBy || 'Authorized HR Director',
      generatedAt: existingOffer?.generatedAt || new Date().toLocaleString()
    };
    setStatus('Sent');
    onSaveOffer(updatedOffer);
    if (candidate) {
      onSendWhatsApp(candidate, updatedOffer);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '880px', padding: '32px' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '16px', marginBottom: '24px' }}>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--cds-primary)' }}>Formal documentation</div>
            <h3 style={{ fontSize: '24px', fontWeight: 300, color: 'var(--cds-ink)' }}>
              {t.offers.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--cds-ink-muted)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Form & Live Offer Letter Document Preview */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '24px' }}>
          {/* Left: Input parameters */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                Candidate name
              </label>
              <input
                type="text"
                disabled
                value={candName}
                className="form-input"
                style={{ opacity: 0.7 }}
              />
            </div>

            <div>
              <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                Designation / Role title
              </label>
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                className="form-input"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="form-input"
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Joining date
                </label>
                <input
                  type="text"
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className="form-input"
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                Annual compensation (CTC)
              </label>
              <input
                type="text"
                value={compensation}
                onChange={(e) => setCompensation(e.target.value)}
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--cds-primary)' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                Reporting manager
              </label>
              <input
                type="text"
                value={reportingManager}
                onChange={(e) => setReportingManager(e.target.value)}
                className="form-input"
              />
            </div>

            <div style={{
              backgroundColor: 'var(--cds-surface-1)',
              padding: '12px 16px',
              border: '1px solid var(--cds-hairline)'
            }}>
              <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginBottom: '4px' }}>Current offer status</div>
              <span className={`badge ${status === 'Approved' ? 'badge-green' : status === 'Sent' ? 'badge-blue' : 'badge-amber'}`}>
                {status}
              </span>
            </div>
          </div>

          {/* Right: Letterhead Preview */}
          <div className="printable-offer" style={{
            backgroundColor: '#FFFFFF',
            color: '#161616',
            border: '1px solid var(--cds-hairline)',
            padding: '24px',
            fontFamily: 'var(--font-sans)',
            lineHeight: 1.5,
            fontSize: '13px',
            maxHeight: '420px',
            overflowY: 'auto'
          }}>
            <div style={{ borderBottom: '2px solid #141414', paddingBottom: '12px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '18px', fontWeight: 700, color: '#141414', letterSpacing: '0.5px' }}>
                  MY PAIN CLINIC GLOBAL
                </div>
                <div style={{ fontSize: '11px', color: '#525252' }}>
                  Bandra West, Mumbai 400050 · Clinical Excellence & Interventional Care
                </div>
              </div>
              <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--colors-accent)', fontWeight: 600 }}>
                MPC/HR/APPT/2026
              </span>
            </div>

            <div style={{ marginBottom: '12px' }}>
              <strong>Date:</strong> {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}<br />
              <strong>To:</strong> {candName} ({candEmail})
            </div>

            <div style={{ fontWeight: 600, margin: '12px 0 6px', textDecoration: 'underline' }}>
              SUBJECT: LETTER OF APPOINTMENT FOR THE POSITION OF {roleTitle.toUpperCase()}
            </div>

            <p style={{ margin: '0 0 8px' }}>
              Dear {candName},
            </p>
            <p style={{ margin: '0 0 8px' }}>
              Further to your clinical evaluation and interview rounds, we are pleased to offer you the role of <strong>{roleTitle}</strong> in our <strong>{department}</strong> team at My Pain Clinic Global.
            </p>

            <table style={{ margin: '12px 0', border: '1px solid #E0E0E0', width: '100%' }}>
              <tbody>
                <tr style={{ background: '#F4F4F4' }}>
                  <td style={{ padding: '6px 10px', fontWeight: 600 }}>Total Annual CTC</td>
                  <td style={{ padding: '6px 10px', fontWeight: 600, color: 'var(--cds-primary)' }}>{compensation}</td>
                </tr>
                <tr>
                  <td style={{ padding: '6px 10px' }}>Date of Commencement</td>
                  <td style={{ padding: '6px 10px' }}>{joiningDate}</td>
                </tr>
                <tr style={{ background: '#F4F4F4' }}>
                  <td style={{ padding: '6px 10px' }}>Location</td>
                  <td style={{ padding: '6px 10px' }}>{location}</td>
                </tr>
                <tr>
                  <td style={{ padding: '6px 10px' }}>Reporting Manager</td>
                  <td style={{ padding: '6px 10px' }}>{reportingManager}</td>
                </tr>
              </tbody>
            </table>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '24px', fontSize: '12px' }}>
              <div>
                <strong>Authorized Signatory</strong><br />
                <span style={{ color: '#525252' }}>My Pain Clinic Global (Bandra Clinic)</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <strong>Candidate Acceptance</strong><br />
                <span style={{ color: '#525252' }}>Signature & Date</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--cds-hairline)' }}>
          <button
            onClick={() => window.print()}
            className="btn btn-secondary"
          >
            <Printer size={16} />
            <span>Print letter</span>
          </button>

          <div style={{ display: 'flex', gap: '12px' }}>
            {status !== 'Approved' && status !== 'Sent' && (
              <button
                onClick={handleApprove}
                className="btn btn-secondary"
              >
                <ShieldCheck size={16} />
                <span>Authorize & approve offer</span>
              </button>
            )}

            <button
              onClick={handleSendViaWhatsApp}
              className="btn btn-primary"
            >
              <MessageSquare size={16} />
              <span>Send secure link via WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
