import React, { useState } from 'react';
import { Candidate, ResumeParsingResult, InterviewSession, OfferLetter, Language, UserRole } from '../types';
import { translations } from '../i18n';
import { 
  X, 
  FileText, 
  Video, 
  Award, 
  ShieldCheck, 
  Mail, 
  Phone, 
  Briefcase 
} from 'lucide-react';

interface CandidateProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: Candidate;
  parsingResult?: ResumeParsingResult;
  interviewSession?: InterviewSession;
  offer?: OfferLetter;
  language: Language;
  currentRole: UserRole;
  onOpenLiveInterview: (candidate: Candidate) => void;
  onOpenResumeScreening: (candidate: Candidate) => void;
  onOpenOfferLetter: (candidate: Candidate) => void;
}

export const CandidateProfileModal: React.FC<CandidateProfileModalProps> = ({
  isOpen,
  onClose,
  candidate,
  parsingResult,
  interviewSession,
  offer,
  language,
  currentRole,
  onOpenLiveInterview,
  onOpenResumeScreening,
  onOpenOfferLetter
}) => {
  const t = translations[language];
  const [activeTab, setActiveTab] = useState<'overview' | 'resume' | 'interview' | 'offers' | 'consents'>('overview');

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '880px', maxHeight: '88vh', padding: '32px', display: 'flex', flexDirection: 'column' }}>
        {/* Profile Top Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingBottom: '20px', borderBottom: '1px solid var(--cds-hairline)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <img
              src={candidate.photoUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80"}
              alt={candidate.name}
              style={{ width: '64px', height: '64px', objectFit: 'cover', border: '1px solid var(--cds-hairline)' }}
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h2 style={{ fontSize: '28px', fontWeight: 300, color: 'var(--cds-ink)' }}>
                  {candidate.name}
                </h2>
                <span className="badge badge-gray">{candidate.id}</span>
                <span className="badge badge-blue">{t.status[candidate.status] || candidate.status}</span>
              </div>
              <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginTop: '4px', display: 'flex', gap: '16px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Mail size={14} /> {candidate.email}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Phone size={14} /> {candidate.phone}
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Briefcase size={14} /> {candidate.positionApplied}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--cds-ink-muted)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Scores & Actions Strip */}
        <div style={{
          backgroundColor: 'var(--cds-surface-1)',
          padding: '16px 20px',
          border: '1px solid var(--cds-hairline)',
          margin: '20px 0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', gap: '24px' }}>
            <div>
              <div style={{ fontSize: '11px', color: 'var(--cds-ink-subtle)', textTransform: 'uppercase' }}>Resume match (30%)</div>
              <div style={{ fontSize: '20px', fontWeight: 600, color: 'var(--cds-primary)', fontFamily: 'var(--font-mono)' }}>
                {candidate.resumeScore ? `${candidate.resumeScore.toFixed(1)}/100` : 'Pending'}
              </div>
            </div>
            <div style={{ width: '1px', height: '36px', backgroundColor: 'var(--cds-hairline)' }} />
            <div>
              <div style={{ fontSize: '11px', color: 'var(--cds-ink-subtle)', textTransform: 'uppercase' }}>Interview score (70%)</div>
              <div style={{ fontSize: '20px', fontWeight: 600, color: 'var(--cds-semantic-success)', fontFamily: 'var(--font-mono)' }}>
                {candidate.interviewScore ? `${candidate.interviewScore.toFixed(1)}/100` : 'Pending'}
              </div>
            </div>
            <div style={{ width: '1px', height: '36px', backgroundColor: 'var(--cds-hairline)' }} />
            <div>
              <div style={{ fontSize: '11px', color: 'var(--cds-ink-subtle)', textTransform: 'uppercase' }}>Overall rubric score</div>
              <div style={{ fontSize: '20px', fontWeight: 600, color: 'var(--cds-ink)', fontFamily: 'var(--font-mono)' }}>
                {candidate.overallScore ? `${candidate.overallScore.toFixed(1)}/100` : 'Incomplete'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => onOpenResumeScreening(candidate)}
              className="btn btn-tertiary"
              style={{ height: '36px', padding: '0 12px', fontSize: '13px' }}
            >
              <FileText size={14} />
              <span>Resume AI</span>
            </button>
            <button
              onClick={() => onOpenLiveInterview(candidate)}
              className="btn btn-tertiary"
              style={{ height: '36px', padding: '0 12px', fontSize: '13px' }}
            >
              <Video size={14} />
              <span>Interview room</span>
            </button>
            <button
              onClick={() => onOpenOfferLetter(candidate)}
              className="btn btn-primary"
              style={{ height: '36px', padding: '0 12px', fontSize: '13px' }}
            >
              <Award size={14} />
              <span>Offer letter</span>
            </button>
          </div>
        </div>

        {/* Carbon Tab Strip */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--cds-hairline)', marginBottom: '20px' }}>
          {(['overview', 'resume', 'interview', 'offers', 'consents'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`carbon-tab-item ${activeTab === tab ? 'carbon-tab-item-active' : ''}`}
            >
              {tab === 'consents' ? 'DPDP Consents & Audit' : tab}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {activeTab === 'overview' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '20px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="carbon-card carbon-card-surface" style={{ padding: '20px' }}>
                  <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '12px' }}>
                    Education & employment profile
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '14px' }}>
                    <div>
                      <strong style={{ color: 'var(--cds-ink-muted)' }}>Education:</strong> {candidate.education}
                    </div>
                    {candidate.license && (
                      <div>
                        <strong style={{ color: 'var(--cds-ink-muted)' }}>Credential / Registration:</strong> {candidate.license}
                      </div>
                    )}
                    {candidate.employer && (
                      <div>
                        <strong style={{ color: 'var(--cds-ink-muted)' }}>Current / Last Employer:</strong> {candidate.employer}
                      </div>
                    )}
                    <div>
                      <strong style={{ color: 'var(--cds-ink-muted)' }}>Relevant experience:</strong> {candidate.experienceYears} Years
                    </div>
                    <div>
                      <strong style={{ color: 'var(--cds-ink-muted)' }}>Expected compensation:</strong> {candidate.expectedSalary}
                    </div>
                    <div>
                      <strong style={{ color: 'var(--cds-ink-muted)' }}>Notice period:</strong> {candidate.noticePeriodDays} Days
                    </div>
                  </div>
                </div>

                <div className="carbon-card carbon-card-surface" style={{ padding: '20px' }}>
                  <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '12px' }}>
                    Competencies demonstrated
                  </h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {candidate.skills.map((s, i) => (
                      <span key={i} className="badge badge-blue">{s}</span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recruitment Timeline */}
              <div className="carbon-card carbon-card-surface" style={{ padding: '20px' }}>
                <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '12px' }}>
                  Recruitment timeline
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
                  <div style={{ borderLeft: '2px solid var(--cds-semantic-success)', paddingLeft: '10px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--cds-ink)' }}>Registered</div>
                    <div style={{ color: 'var(--cds-ink-muted)' }}>{candidate.registeredAt}</div>
                  </div>
                  <div style={{ borderLeft: '2px solid var(--cds-primary)', paddingLeft: '10px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--cds-ink)' }}>Resume AI screened</div>
                    <div style={{ color: 'var(--cds-ink-muted)' }}>Match score: {candidate.resumeScore || 0}%</div>
                  </div>
                  <div style={{ borderLeft: '2px solid var(--cds-ink-subtle)', paddingLeft: '10px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--cds-ink)' }}>Interview scheduled</div>
                    <div style={{ color: 'var(--cds-ink-muted)' }}>Panel: Dr. Sameer Patel (Clinical Director)</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'resume' && (
            <div className="carbon-card carbon-card-surface" style={{ padding: '20px' }}>
              <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '8px' }}>
                Attached resume: {candidate.resumeFileName} ({candidate.resumeFileSize})
              </h4>
              <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '14px' }}>
                Extracted via OCR and document parser with evidence linkage.
              </p>
              <button onClick={() => onOpenResumeScreening(candidate)} className="btn btn-secondary">
                View explainable breakdown
              </button>
            </div>
          )}

          {activeTab === 'interview' && (
            <div className="carbon-card carbon-card-surface" style={{ padding: '20px' }}>
              <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '8px' }}>
                Interview session record
              </h4>
              {interviewSession ? (
                <div>
                  <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '16px' }}>
                    Status: <strong>{interviewSession.status}</strong> · Duration: {interviewSession.recordingDurationSeconds ? `${Math.floor(interviewSession.recordingDurationSeconds / 60)} mins` : 'N/A'}
                  </div>
                  <button onClick={() => onOpenLiveInterview(candidate)} className="btn btn-primary">
                    Open interview studio
                  </button>
                </div>
              ) : (
                <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>
                  No interview scheduled yet.
                </p>
              )}
            </div>
          )}

          {activeTab === 'offers' && (
            <div className="carbon-card carbon-card-surface" style={{ padding: '20px' }}>
              <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '8px' }}>
                Offer letter documentation
              </h4>
              {offer ? (
                <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div>Status: <span className="badge badge-green">{offer.status}</span></div>
                  <div>Compensation: <strong style={{ color: 'var(--cds-semantic-success)' }}>{offer.annualCompensation}</strong></div>
                  <div>Joining date: {offer.joiningDate}</div>
                  <div style={{ marginTop: '12px' }}>
                    <button onClick={() => onOpenOfferLetter(candidate)} className="btn btn-primary">
                      Open offer letter
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '12px' }}>
                    No offer letter prepared yet.
                  </p>
                  <button onClick={() => onOpenOfferLetter(candidate)} className="btn btn-primary">
                    Create offer letter
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'consents' && (
            <div className="carbon-card carbon-card-surface" style={{ padding: '20px' }}>
              <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={18} color="var(--cds-primary)" />
                <span>DPDP Act 2023 Explicit consent audit logs</span>
              </h4>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {candidate.consents.map((c, i) => (
                  <div key={i} style={{
                    backgroundColor: 'var(--cds-canvas)',
                    border: '1px solid var(--cds-hairline)',
                    padding: '12px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '13px'
                  }}>
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--cds-ink)', textTransform: 'capitalize' }}>
                        {c.purpose.replace(/_/g, ' ')}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--cds-ink-subtle)' }}>
                        Timestamp: {c.timestamp} · Notice version: {c.noticeVersion}
                      </div>
                    </div>
                    <span className={`badge ${c.granted ? 'badge-green' : 'badge-rose'}`}>
                      {c.granted ? 'Granted' : 'Refused'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
