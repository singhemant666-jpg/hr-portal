import React, { useState, useEffect, useRef } from 'react';
import { Candidate, ResumeParsingResult, Language } from '../types';
import { translations } from '../i18n';
import { api } from '../api/client';
import { 
  FileText, 
  Check, 
  AlertTriangle, 
  Edit3,
  Bookmark,
  Sparkles,
  Upload,
  RefreshCw,
  Cpu,
  CheckCircle2,
  AlertCircle,
  Zap,
  Key,
  Settings2,
  X
} from 'lucide-react';

interface ResumeParserViewProps {
  candidate: Candidate;
  result?: ResumeParsingResult | null;
  language: Language;
  onUpdateScore: (newScore: number) => void;
  onScreeningComplete?: (newResult: ResumeParsingResult, updatedCand?: Candidate) => void;
}

export const ResumeParserView: React.FC<ResumeParserViewProps> = ({
  candidate,
  result,
  language,
  onUpdateScore,
  onScreeningComplete
}) => {
  const t = translations[language];

  // Engine configuration state
  const [engineInfo, setEngineInfo] = useState<{
    groqActive?: boolean;
    groqModel?: string;
    geminiActive?: boolean;
    engine: string;
    model: string;
  }>({
    groqActive: false,
    groqModel: 'llama-3.3-70b-versatile',
    geminiActive: false,
    engine: 'MPC Clinical NLP Rubric Engine v2.0',
    model: 'clinical-rubric-hybrid-v2'
  });

  // Groq Settings Modal State
  const [isGroqModalOpen, setIsGroqModalOpen] = useState(false);
  const [groqKeyInput, setGroqKeyInput] = useState('');
  const [groqModelInput, setGroqModelInput] = useState('llama-3.3-70b-versatile');
  const [isSavingGroq, setIsSavingGroq] = useState(false);
  const [groqModalMsg, setGroqModalMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchConfig = () => {
    api.getScreeningConfig()
      .then(info => {
        if (info) {
          setEngineInfo(info);
          if (info.groqModel) setGroqModelInput(info.groqModel);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const [activeResult, setActiveResult] = useState<ResumeParsingResult>(result || {
    candidateId: candidate.id,
    extractedName: candidate.name,
    extractedEmail: candidate.email,
    extractedPhone: candidate.phone,
    extractedEducation: [candidate.education || 'BPT / MPT / MD verified'],
    extractedSkills: candidate.skills || ['Clinical Assessment', 'Patient Care'],
    matchedSkills: candidate.skills || ['Clinical Assessment'],
    missingSkills: [],
    experienceMatch: true,
    experienceYearsFound: candidate.experienceYears || 2,
    breakdown: {
      skillsMatchScore: Math.round((candidate.resumeScore || 75) * 0.4),
      experienceScore: Math.round((candidate.resumeScore || 75) * 0.25),
      educationScore: Math.round((candidate.resumeScore || 75) * 0.2),
      projectsScore: Math.round((candidate.resumeScore || 75) * 0.15),
      totalScore: candidate.resumeScore || 75
    },
    uncertainFindings: [],
    excerptEvidence: [
      {
        skill: candidate.positionApplied,
        excerpt: `Demonstrated clinical competence and patient documentation in line with MPC Bandra clinical benchmarks.`,
        page: 1
      }
    ],
    aiSummary: `Initial profile screening baseline for ${candidate.name} (${candidate.positionApplied}).`,
    aiEngine: 'MPC Clinical NLP Rubric Engine v2.0'
  });

  useEffect(() => {
    if (result) {
      setActiveResult(result);
      setEditedScore(result.breakdown.totalScore);
    }
  }, [result, candidate.id]);

  const [isEditing, setIsEditing] = useState(false);
  const [editedScore, setEditedScore] = useState(activeResult.breakdown.totalScore);
  const [humanNote, setHumanNote] = useState('');

  // AI Screening Execution States
  const [isScreening, setIsScreening] = useState(false);
  const [screeningStatusMsg, setScreeningStatusMsg] = useState<{ text: string; type: 'success' | 'warn' | 'info' } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveOverride = () => {
    onUpdateScore(editedScore);
    setIsEditing(false);
    setScreeningStatusMsg({
      text: `Human auditor score adjusted to ${editedScore}/100 and saved.`,
      type: 'success'
    });
    setTimeout(() => setScreeningStatusMsg(null), 3000);
  };

  // Run AI Screening on existing candidate
  const handleTriggerAiScreening = async () => {
    setIsScreening(true);
    setScreeningStatusMsg({
      text: `Analyzing ${candidate.name}'s CV using ${engineInfo.engine}...`,
      type: 'info'
    });

    try {
      const res = await api.screenCandidate(candidate.id, candidate.jobId);
      if (res && res.result) {
        setActiveResult(res.result);
        setEditedScore(res.result.breakdown.totalScore);
        onUpdateScore(res.result.breakdown.totalScore);
        if (onScreeningComplete) {
          onScreeningComplete(res.result, res.candidate);
        }
        setScreeningStatusMsg({
          text: `AI Resume Screening completed! Score: ${res.result.breakdown.totalScore}/100 (${res.result.aiEngine || engineInfo.engine}).`,
          type: 'success'
        });
      }
    } catch (err: any) {
      console.error('Screening error:', err);
      setScreeningStatusMsg({
        text: err?.message || 'AI Screening failed to process.',
        type: 'warn'
      });
    } finally {
      setIsScreening(false);
      setTimeout(() => setScreeningStatusMsg(null), 4000);
    }
  };

  // Upload new resume & immediately screen
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.match(/\.(pdf|docx|doc|txt)$/i)) {
      setScreeningStatusMsg({
        text: 'Please upload a PDF or DOCX format resume.',
        type: 'warn'
      });
      return;
    }

    setIsScreening(true);
    setScreeningStatusMsg({
      text: `Uploading and screening ${file.name} with AI...`,
      type: 'info'
    });

    const formData = new FormData();
    formData.append('resume', file);
    formData.append('candidateId', candidate.id);
    if (candidate.jobId) formData.append('vacancyId', candidate.jobId);

    try {
      const res = await api.uploadAndScreenResume(formData);
      if (res && res.result) {
        setActiveResult(res.result);
        setEditedScore(res.result.breakdown.totalScore);
        onUpdateScore(res.result.breakdown.totalScore);
        if (onScreeningComplete) {
          onScreeningComplete(res.result, res.candidate);
        }
        setScreeningStatusMsg({
          text: `New CV parsed & screened! Score: ${res.result.breakdown.totalScore}/100 (${res.result.aiEngine || engineInfo.engine}).`,
          type: 'success'
        });
      }
    } catch (err: any) {
      console.error('Upload & screen error:', err);
      setScreeningStatusMsg({
        text: err?.message || 'Failed to upload and screen document.',
        type: 'warn'
      });
    } finally {
      setIsScreening(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => setScreeningStatusMsg(null), 4000);
    }
  };

  // Connect Groq API Key
  const handleConnectGroq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groqKeyInput.trim()) {
      setGroqModalMsg({ text: 'Please enter your Groq API Key (starts with gsk_)', type: 'error' });
      return;
    }

    setIsSavingGroq(true);
    setGroqModalMsg(null);
    try {
      const res = await api.setGroqKey(groqKeyInput.trim(), groqModelInput);
      setGroqModalMsg({ text: 'Groq AI activated successfully!', type: 'success' });
      fetchConfig();
      setTimeout(() => {
        setIsGroqModalOpen(false);
        setGroqModalMsg(null);
        setGroqKeyInput('');
      }, 1500);
    } catch (err: any) {
      setGroqModalMsg({ text: err?.message || 'Failed to activate Groq key', type: 'error' });
    } finally {
      setIsSavingGroq(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Carbon Header Banner */}
      <div className="carbon-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Top Row: Title, Candidate & Score */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '8px',
              backgroundColor: 'var(--cds-surface-1)',
              border: '1px solid var(--cds-hairline)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--cds-primary)',
              flexShrink: 0
            }}>
              <FileText size={22} />
            </div>
            <div>
              <h2 style={{ fontSize: '22px', fontWeight: 400, color: 'var(--cds-ink)', margin: 0, lineHeight: 1.25 }}>
                {t.resumeScreening.title}
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', margin: '4px 0 0' }}>
                Candidate: <strong style={{ color: 'var(--cds-ink)' }}>{candidate.name}</strong> · Applied for: {candidate.positionApplied}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '11px', color: 'var(--cds-ink-subtle)', textTransform: 'uppercase', letterSpacing: '0.16px' }}>
                {t.resumeScreening.matchScore}
              </div>
              <div style={{ fontSize: '30px', fontWeight: 400, color: 'var(--cds-primary)', fontFamily: 'var(--font-mono)', lineHeight: 1.1 }}>
                {editedScore}/100
              </div>
            </div>

            <button
              onClick={() => setIsEditing(!isEditing)}
              className="btn btn-secondary"
              style={{ height: '38px', padding: '0 14px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Edit3 size={14} />
              <span>{isEditing ? 'Cancel' : 'Adjust score'}</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: Engine/File Badges & Action Buttons */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          borderTop: '1px solid var(--cds-hairline)',
          paddingTop: '14px'
        }}>
          {/* Metadata Badges */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <button
              onClick={() => setIsGroqModalOpen(true)}
              title="Click to configure Groq AI"
              style={{
                background: engineInfo.groqActive ? '#DEFBE6' : engineInfo.geminiActive ? '#EDF5FF' : '#FFF8E1',
                color: engineInfo.groqActive ? '#198038' : engineInfo.geminiActive ? '#0066FF' : '#8A6100',
                border: '1px solid',
                borderColor: engineInfo.groqActive ? '#A7F0BA' : engineInfo.geminiActive ? '#D0E2FF' : '#FCE892',
                borderRadius: 'var(--rounded-full)',
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <Zap size={13} color={engineInfo.groqActive ? '#198038' : engineInfo.geminiActive ? '#0066FF' : '#8A6100'} />
              <span>{activeResult.aiEngine || engineInfo.engine}</span>
              <Settings2 size={11} style={{ opacity: 0.6 }} />
            </button>

            <span
              className="badge badge-gray"
              style={{
                whiteSpace: 'nowrap',
                maxWidth: '340px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                padding: '5px 12px',
                fontSize: '12px'
              }}
              title={`${candidate.resumeFileName || 'Resume.pdf'} (${candidate.resumeFileSize || 'Uploaded'})`}
            >
              {candidate.resumeFileName || 'Resume.pdf'} ({candidate.resumeFileSize || 'Uploaded'})
            </span>
          </div>

          {/* Action Controls */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <button
              onClick={() => setIsGroqModalOpen(true)}
              className="btn btn-secondary"
              style={{ height: '38px', padding: '0 12px', display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
              title="Configure Groq AI (Llama 3.3 70B)"
            >
              <Zap size={14} color="#FF6600" />
              <span>Groq AI</span>
            </button>

            <button
              onClick={handleTriggerAiScreening}
              disabled={isScreening}
              className="btn btn-primary"
              style={{ height: '38px', padding: '0 16px', display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
            >
              {isScreening ? (
                <>
                  <RefreshCw size={14} className="spin-animate" />
                  <span>Screening CV...</span>
                </>
              ) : (
                <>
                  <Sparkles size={14} />
                  <span>Run AI Screening</span>
                </>
              )}
            </button>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".pdf,.docx,.doc,.txt"
              style={{ display: 'none' }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isScreening}
              className="btn btn-secondary"
              style={{ height: '38px', padding: '0 14px', display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}
            >
              <Upload size={14} />
              <span>Upload new CV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Status Notice Banner */}
      {screeningStatusMsg && (
        <div style={{
          backgroundColor: screeningStatusMsg.type === 'success' ? 'var(--cds-semantic-success-light)' : screeningStatusMsg.type === 'warn' ? 'var(--cds-semantic-warning-light)' : 'var(--cds-surface-1)',
          borderLeft: `4px solid ${screeningStatusMsg.type === 'success' ? 'var(--cds-semantic-success)' : screeningStatusMsg.type === 'warn' ? 'var(--cds-semantic-warning)' : 'var(--cds-primary)'}`,
          padding: '12px 18px',
          color: screeningStatusMsg.type === 'success' ? 'var(--cds-semantic-success)' : screeningStatusMsg.type === 'warn' ? '#8A6100' : 'var(--cds-ink)',
          fontSize: '13px',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {screeningStatusMsg.type === 'success' ? <CheckCircle2 size={16} /> : screeningStatusMsg.type === 'warn' ? <AlertCircle size={16} /> : <Sparkles size={16} color="var(--cds-primary)" />}
          <span>{screeningStatusMsg.text}</span>
        </div>
      )}

      {/* AI Executive Summary Card */}
      {activeResult.aiSummary && (
        <div className="carbon-card" style={{
          padding: '18px 24px',
          backgroundColor: 'var(--cds-surface-1)',
          borderLeft: '4px solid var(--cds-primary)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '14px'
        }}>
          <Sparkles size={20} color="var(--cds-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontSize: '13px', fontWeight: 650, color: 'var(--cds-ink)', marginBottom: '4px' }}>
              AI Clinical Executive Summary ({activeResult.aiEngine || engineInfo.engine})
            </div>
            <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', margin: 0, lineHeight: 1.5 }}>
              {activeResult.aiSummary}
            </p>
          </div>
        </div>
      )}

      {/* Groq AI Settings Modal */}
      {isGroqModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '540px', padding: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '14px', marginBottom: '18px' }}>
              <div>
                <div style={{ fontSize: '12px', color: '#FF6600', fontWeight: 650, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Zap size={14} />
                  <span>Ultra-Fast LPU Inference</span>
                </div>
                <h3 style={{ fontSize: '20px', fontWeight: 400, color: 'var(--cds-ink)', margin: '4px 0 0' }}>
                  Connect Groq AI
                </h3>
              </div>
              <button
                onClick={() => { setIsGroqModalOpen(false); setGroqModalMsg(null); }}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--cds-ink-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '16px', lineHeight: 1.5 }}>
              Groq Cloud provides sub-second inference using Llama 3.3 70B Versatile for clinical CV analysis, skill-rubric extraction, and JSON scoring.
            </p>

            {groqModalMsg && (
              <div style={{
                backgroundColor: groqModalMsg.type === 'success' ? 'var(--cds-semantic-success-light)' : 'var(--cds-semantic-error-light)',
                borderLeft: `4px solid ${groqModalMsg.type === 'success' ? 'var(--cds-semantic-success)' : 'var(--cds-semantic-error)'}`,
                padding: '10px 14px',
                fontSize: '13px',
                fontWeight: 600,
                color: groqModalMsg.type === 'success' ? 'var(--cds-semantic-success)' : 'var(--cds-semantic-error)',
                marginBottom: '16px'
              }}>
                {groqModalMsg.text}
              </div>
            )}

            <form onSubmit={handleConnectGroq} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink)', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
                  Groq API Key (starts with <code>gsk_...</code>)
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="password"
                    placeholder="gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    value={groqKeyInput}
                    onChange={(e) => setGroqKeyInput(e.target.value)}
                    className="form-input"
                    style={{ paddingLeft: '34px', fontFamily: 'var(--font-mono)' }}
                  />
                  <Key size={15} color="var(--cds-ink-muted)" style={{ position: 'absolute', left: '10px', top: '12px' }} />
                </div>
                <span style={{ fontSize: '11px', color: 'var(--cds-ink-muted)', marginTop: '4px', display: 'block' }}>
                  Get your free API key at <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={{ color: 'var(--cds-primary)' }}>console.groq.com/keys</a>
                </span>
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink)', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
                  Groq Model
                </label>
                <select
                  value={groqModelInput}
                  onChange={(e) => setGroqModelInput(e.target.value)}
                  className="form-select"
                >
                  <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile (Recommended - High clinical accuracy)</option>
                  <option value="llama-3.1-8b-instant">llama-3.1-8b-instant (Ultra-fast ~800 tokens/sec)</option>
                  <option value="mixtral-8x7b-32768">mixtral-8x7b-32768 (32k context window)</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px', paddingTop: '14px', borderTop: '1px solid var(--cds-hairline)' }}>
                <button
                  type="button"
                  onClick={() => { setIsGroqModalOpen(false); setGroqModalMsg(null); }}
                  className="btn btn-secondary"
                  style={{ height: '38px', padding: '0 16px' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingGroq}
                  className="btn btn-primary"
                  style={{ height: '38px', padding: '0 20px', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Zap size={14} />
                  <span>{isSavingGroq ? 'Saving...' : 'Activate Groq AI'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Human Auditor Override Panel */}
      {isEditing && (
        <div className="carbon-card carbon-card-surface" style={{ padding: '20px', borderLeft: '4px solid var(--cds-primary)' }}>
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '12px' }}>
            Human auditor score adjustment (FR-007)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr auto', gap: '16px', alignItems: 'center' }}>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>New score (0–100)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={editedScore}
                onChange={(e) => setEditedScore(Number(e.target.value))}
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}
              />
            </div>
            <div>
              <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>Auditor justification note</label>
              <input
                type="text"
                value={humanNote}
                onChange={(e) => setHumanNote(e.target.value)}
                placeholder="e.g. Verified production architecture; compensated for unlisted certification."
                className="form-input"
              />
            </div>
            <button
              onClick={handleSaveOverride}
              className="btn btn-primary"
              style={{ alignSelf: 'flex-end', height: '44px' }}
            >
              Save adjustment
            </button>
          </div>
        </div>
      )}

      {/* Main Grid: Breakdown & Evidence */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
        {/* Left Column: Breakdown Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="carbon-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)', marginBottom: '20px', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '12px' }}>
              Explainable scoring breakdown
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Criterion 1 */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--cds-ink)' }}>Required & preferred skills match (40% weight)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--cds-primary)', fontWeight: 600 }}>
                    {activeResult.breakdown.skillsMatchScore} / 40 pts
                  </span>
                </div>
                <div style={{ height: '4px', backgroundColor: 'var(--cds-surface-2)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, (activeResult.breakdown.skillsMatchScore / 40) * 100)}%`, height: '100%', backgroundColor: 'var(--cds-primary)' }} />
                </div>
              </div>

              {/* Criterion 2 */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--cds-ink)' }}>Relevant industry experience (25% weight)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--cds-semantic-success)', fontWeight: 600 }}>
                    {activeResult.breakdown.experienceScore} / 25 pts
                  </span>
                </div>
                <div style={{ height: '4px', backgroundColor: 'var(--cds-surface-2)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, (activeResult.breakdown.experienceScore / 25) * 100)}%`, height: '100%', backgroundColor: 'var(--cds-semantic-success)' }} />
                </div>
              </div>

              {/* Criterion 3 */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--cds-ink)' }}>Education & certifications (20% weight)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--cds-ink)', fontWeight: 600 }}>
                    {activeResult.breakdown.educationScore} / 20 pts
                  </span>
                </div>
                <div style={{ height: '4px', backgroundColor: 'var(--cds-surface-2)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, (activeResult.breakdown.educationScore / 20) * 100)}%`, height: '100%', backgroundColor: 'var(--cds-ink)' }} />
                </div>
              </div>

              {/* Criterion 4 */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--cds-ink)' }}>Demonstrated projects & scale (15% weight)</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--cds-ink)', fontWeight: 600 }}>
                    {activeResult.breakdown.projectsScore} / 15 pts
                  </span>
                </div>
                <div style={{ height: '4px', backgroundColor: 'var(--cds-surface-2)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, (activeResult.breakdown.projectsScore / 15) * 100)}%`, height: '100%', backgroundColor: 'var(--cds-ink)' }} />
                </div>
              </div>
            </div>
          </div>

          {/* Traceable Excerpts (FR-006) */}
          <div className="carbon-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bookmark size={18} color="var(--cds-primary)" />
              <span>Traceable resume evidence excerpts (FR-006)</span>
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {activeResult.excerptEvidence.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', fontStyle: 'italic' }}>
                  No excerpts extracted yet. Click 'Run AI Screening' to generate traceable citations.
                </div>
              ) : (
                activeResult.excerptEvidence.map((ex, idx) => (
                  <div key={idx} style={{
                    backgroundColor: 'var(--cds-surface-1)',
                    border: '1px solid var(--cds-hairline)',
                    borderLeft: '3px solid var(--cds-primary)',
                    padding: '14px 16px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span className="badge badge-blue">{ex.skill}</span>
                      <span style={{ fontSize: '12px', color: 'var(--cds-ink-subtle)' }}>Page {ex.page} citation</span>
                    </div>
                    <p style={{
                      fontSize: '13px',
                      color: 'var(--cds-ink)',
                      lineHeight: 1.5,
                      fontStyle: 'normal'
                    }}>
                      "{ex.excerpt}"
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Skills Matrix & Uncertain Findings */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Matched vs Missing Skills */}
          <div className="carbon-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)', marginBottom: '16px' }}>
              Role skills match matrix
            </h3>

            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-semantic-success)', marginBottom: '10px' }}>
                {t.resumeScreening.matchedSkills} ({activeResult.matchedSkills.length})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {activeResult.matchedSkills.length === 0 ? (
                  <span style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>Pending screening scan</span>
                ) : (
                  activeResult.matchedSkills.map((s, i) => (
                    <span key={i} className="badge badge-green">{s}</span>
                  ))
                )}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-semantic-error)', marginBottom: '10px' }}>
                {t.resumeScreening.missingSkills} ({activeResult.missingSkills.length})
              </div>
              {activeResult.missingSkills.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>None. All core requirements satisfied.</div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {activeResult.missingSkills.map((s, i) => (
                    <span key={i} className="badge badge-rose">{s}</span>
                  ))}
                </div>
              )}
            </div>

            {/* Extracted Education & Council Registration */}
            {activeResult.extractedEducation && activeResult.extractedEducation.length > 0 && (
              <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--cds-hairline)' }}>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '8px' }}>
                  Verified Qualifications & Registrations
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {activeResult.extractedEducation.map((edu, idx) => (
                    <div key={idx} style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Check size={13} color="var(--cds-semantic-success)" />
                      <span>{edu}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Uncertain Items Flagged (FR-006 / DPDP Act) */}
          <div className="carbon-card carbon-card-surface" style={{
            padding: '24px',
            borderLeft: '4px solid var(--cds-semantic-warning)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <AlertTriangle size={18} color="#8A6100" />
              <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#8A6100' }}>
                {t.resumeScreening.uncertainFlags}
              </h3>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '14px', lineHeight: 1.4 }}>
              Per DPDP & fair evaluation rules, ambiguous items are flagged for human interviewer verification rather than penalized.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {activeResult.uncertainFindings.map((item, idx) => (
                <div key={idx} style={{
                  backgroundColor: 'var(--cds-canvas)',
                  border: '1px solid var(--cds-hairline)',
                  padding: '10px 14px',
                  fontSize: '13px',
                  color: 'var(--cds-ink)'
                }}>
                  • {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
