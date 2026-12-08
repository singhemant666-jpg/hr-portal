import React, { useState, useMemo } from 'react';
import { Candidate, Language, MPCRole } from '../types';
import { mpcRoles } from '../mockData';
import { LiveCameraModal } from './LiveCameraModal';
import { api } from '../api/client';
import { getRoleFormConfig } from '../utils/roleFormConfig';
import { QualificationInput, SkillsAutocomplete } from './SuggestionInputs';
import { 
  X, 
  Camera, 
  Upload, 
  FileCheck, 
  ShieldCheck, 
  AlertCircle,
  Save,
  Sparkles,
  Loader2,
  CheckCircle2
} from 'lucide-react';

interface CandidateRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  onRegister: (newCandidate: Candidate) => void;
  vacancies?: any[];
}

export const CandidateRegistrationModal: React.FC<CandidateRegistrationModalProps> = ({
  isOpen,
  onClose,
  language,
  onRegister,
  vacancies
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState<MPCRole | string>('Treating Physiotherapist');
  const [customPosition, setCustomPosition] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [source, setSource] = useState('Direct Application');

  const [qualification, setQualification] = useState('');
  const [license, setLicense] = useState('');
  const [experience, setExperience] = useState<number | string>('');
  const [employer, setEmployer] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [earliestJoining, setEarliestJoining] = useState('');

  const [currentSalary, setCurrentSalary] = useState<number | string>('');
  const [expectedSalary, setExpectedSalary] = useState<number | string>('');
  const [notes, setNotes] = useState('');

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [resumeFileSize, setResumeFileSize] = useState<string | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeUrl, setResumeUrl] = useState<string | undefined>(undefined);
  const [isParsingResume, setIsParsingResume] = useState(false);
  const [autoFillMsg, setAutoFillMsg] = useState<string | null>(null);

  const [declaration, setDeclaration] = useState(true);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Dynamic role configuration
  const effectiveRole = role === 'Other' ? (customPosition.trim() || 'Other') : role;
  const roleConfig = useMemo(() => getRoleFormConfig(effectiveRole), [effectiveRole]);

  const toggleSkill = (skill: string) => {
    setSelectedSkills(prev => 
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]
    );
  };

  if (!isOpen) return null;

  const handleResumeSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.match(/\.(pdf|doc|docx)$/i)) {
      setErrorMsg('Please upload your CV in PDF format (or DOC/DOCX).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('CV must be 8 MB or smaller.');
      return;
    }
    setResumeFile(file);
    setResumeFileName(file.name);
    setResumeFileSize(`${(file.size / (1024 * 1024)).toFixed(2)} MB`);
    setErrorMsg('');
    setAutoFillMsg('Extracting candidate details from resume with AI...');
    setIsParsingResume(true);

    try {
      const res = await api.parseResumeForAutoFill(file);
      if (res.fileUrl) setResumeUrl(res.fileUrl);
      const ex = res.extracted;
      if (ex) {
        let count = 0;
        if (ex.name) { setName(ex.name); count++; }
        if (ex.email) { setEmail(ex.email); count++; }
        if (ex.phone) { setPhone(ex.phone); count++; }
        if (ex.dob) { setDob(ex.dob); count++; }
        if (ex.city) { setCity(ex.city); count++; }
        if (ex.address) { setAddress(ex.address); count++; }
        if (ex.qualification) { setQualification(ex.qualification); count++; }
        if (ex.license) { setLicense(ex.license); count++; }
        if (ex.experienceYears !== '' && ex.experienceYears !== null && ex.experienceYears !== undefined) {
          setExperience(ex.experienceYears);
          count++;
        }
        if (ex.employer) { setEmployer(ex.employer); count++; }
        if (ex.noticePeriod) { setNoticePeriod(ex.noticePeriod); count++; }
        if (ex.currentSalary !== '' && ex.currentSalary !== null && ex.currentSalary !== undefined) {
          setCurrentSalary(ex.currentSalary);
          count++;
        }
        if (ex.expectedSalary !== '' && ex.expectedSalary !== null && ex.expectedSalary !== undefined) {
          setExpectedSalary(ex.expectedSalary);
          count++;
        }
        if (ex.notes) { setNotes(ex.notes); count++; }
        if (Array.isArray(ex.skills) && ex.skills.length > 0) {
          setSelectedSkills(prev => Array.from(new Set([...prev, ...ex.skills])));
          count++;
        }
        if (ex.positionApplied) {
          const posLower = ex.positionApplied.toLowerCase();
          const activeVac = vacancies?.find((v: any) =>
            v.status === 'Active' && (v.title.toLowerCase() === posLower || v.title.toLowerCase().includes(posLower) || posLower.includes(v.title.toLowerCase()))
          );
          const catalogRole = mpcRoles.find(r => r.toLowerCase() === posLower || r.toLowerCase().includes(posLower));
          if (activeVac) {
            setRole(activeVac.title);
            setCustomPosition('');
          } else if (catalogRole) {
            setRole(catalogRole);
            setCustomPosition('');
          } else {
            setRole('Other');
            setCustomPosition(ex.positionApplied);
          }
          count++;
        }
        setAutoFillMsg(`AI auto-filled ${count} field(s) from resume (${res.engine}).`);
      }
    } catch {
      setAutoFillMsg('Resume uploaded. Please review and complete the fields below.');
    } finally {
      setIsParsingResume(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !expectedSalary) {
      setErrorMsg('Please complete all required fields (*).');
      return;
    }

    if (!declaration) {
      setErrorMsg('You must confirm the accuracy declaration and consent.');
      return;
    }

    const finalRole = role === 'Other' ? customPosition.trim() : role;
    if (role === 'Other' && !customPosition.trim()) {
      setErrorMsg('Please specify the custom position title.');
      return;
    }

    const candidateId = `MPC-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;

    const matchedVacancy = vacancies?.find(v => 
      v.title.toLowerCase().includes(finalRole.toLowerCase()) || 
      finalRole.toLowerCase().includes(v.title.toLowerCase())
    );
    const assignedJobId = matchedVacancy?.id || vacancies?.[0]?.id || 'MPC-JOB-01';

    let uploadedResumeUrl: string | undefined = resumeUrl;
    if (resumeFile && !uploadedResumeUrl) {
      const uploadRes = await api.uploadResume(resumeFile).catch((err: any) => {
        console.warn('[Intake] Async resume upload warning:', err);
        return null;
      });
      if (uploadRes?.fileUrl) {
        uploadedResumeUrl = uploadRes.fileUrl;
      }
    }

    const newCandidate: Candidate = {
      id: candidateId,
      name: name.trim(),
      email: email.trim() || `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
      phone: phone.trim(),
      positionApplied: finalRole,
      jobId: assignedJobId,
      experienceYears: Number(experience) || 0,
      currentSalary,
      expectedSalary,
      noticePeriodDays: noticePeriod,
      earliestJoining,
      education: qualification.trim() || 'Degree / Qualification',
      license: license.trim(),
      employer: employer.trim(),
      city: city.trim(),
      address: address.trim(),
      source,
      dob,
      notes,
      skills: [finalRole, ...(selectedSkills.length > 0 ? selectedSkills : ['Domain Knowledge', 'Patient & Team Communication'])],
      photoUrl: photoDataUrl || 'https://images.unsplash.com/photo-1594824813576-4654030d9501?auto=format&fit=crop&w=400&q=80',
      resumeFileName: resumeFileName || 'Candidate_Resume.pdf',
      resumeFileSize: resumeFileSize || '1.1 MB',
      resumeUrl: uploadedResumeUrl,
      registeredAt: new Date().toISOString().slice(0, 10),
      status: 'Registered',
      consents: [
        { purpose: 'data_processing', granted: true, timestamp: new Date().toISOString(), noticeVersion: 'v1.0' },
        { purpose: 'interview_recording', granted: true, timestamp: new Date().toISOString(), noticeVersion: 'v1.0' },
        { purpose: 'ai_transcription', granted: true, timestamp: new Date().toISOString(), noticeVersion: 'v1.0' }
      ],
      updated: new Date().toISOString().slice(0, 10)
    };

    onRegister(newCandidate);
    onClose();
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '820px', maxHeight: '90vh', padding: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '16px', marginBottom: '16px' }}>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--cds-primary)' }}>My Pain Clinic Global · Bandra</div>
            <h2 style={{ fontSize: '24px', fontWeight: 300, color: 'var(--cds-ink)' }}>
              Candidate Registration (Stage 1 of 4)
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--cds-ink-muted)', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Quick Public Link Helper */}
        <div style={{
          backgroundColor: '#F4F7FB',
          border: '1px solid var(--cds-hairline)',
          borderRadius: '8px',
          padding: '10px 14px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px'
        }}>
          <div style={{ fontSize: '12px', color: 'var(--cds-ink)' }}>
            <strong>Need candidate to self-register?</strong> Share public link: <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--cds-primary)' }}>{typeof window !== 'undefined' ? `${window.location.origin}/register` : '/register'}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                navigator.clipboard.writeText(`${window.location.origin}/register`);
                alert('Copied candidate self-registration link to clipboard!');
              }
            }}
            className="btn btn-secondary"
            style={{ height: '28px', fontSize: '11px', padding: '0 10px', whiteSpace: 'nowrap' }}
          >
            Copy Link
          </button>
        </div>

        {errorMsg && (
          <div style={{
            backgroundColor: 'var(--cds-semantic-error-light)',
            borderLeft: '4px solid var(--cds-semantic-error)',
            padding: '12px 16px',
            fontSize: '13px',
            color: 'var(--cds-semantic-error)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '20px'
          }}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Section 0: Resume Upload at Top (AI Auto-Fill) */}
          <div style={{ backgroundColor: '#F4F8FF', border: '1px solid #B3D4FF', borderRadius: '10px', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={16} color="var(--cds-primary)" />
                <h4 style={{ fontSize: '14px', fontWeight: 650, color: 'var(--cds-ink)', margin: 0 }}>
                  Upload CV / Resume First (AI Auto-Fill)
                </h4>
              </div>
              <span className="badge badge-blue" style={{ fontSize: '11px' }}>Auto-fills form fields</span>
            </div>
            <div style={{ backgroundColor: '#FFFFFF', border: '1.5px dashed #78A9FF', borderRadius: '8px', padding: '14px', textAlign: 'center' }}>
              {isParsingResume ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: 'var(--cds-primary)' }}>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Analyzing {resumeFileName} with AI...</span>
                </div>
              ) : resumeFileName ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <FileCheck size={22} color="#198038" />
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)' }}>{resumeFileName} ({resumeFileSize})</span>
                  <label style={{ fontSize: '12px', color: 'var(--cds-primary)', cursor: 'pointer', fontWeight: 600 }}>
                    Replace CV
                    <input type="file" accept=".pdf,.doc,.docx,application/pdf" onChange={handleResumeSelect} style={{ display: 'none' }} />
                  </label>
                </div>
              ) : (
                <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                  <Upload size={22} color="var(--cds-primary)" />
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)' }}>Upload CV / Resume (PDF, DOC, DOCX) *</span>
                  <span style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>AI will automatically extract candidate details into the form below · Max 8 MB</span>
                  <input type="file" accept=".pdf,.doc,.docx,application/pdf" onChange={handleResumeSelect} style={{ display: 'none' }} />
                </label>
              )}
            </div>
            {autoFillMsg && (
              <div style={{ marginTop: '8px', fontSize: '12px', color: '#0E6027', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}>
                <CheckCircle2 size={14} />
                <span>{autoFillMsg}</span>
              </div>
            )}
          </div>

          {/* Section: Personal Information */}
          <div>
            <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '12px' }}>
              Personal Information
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={roleConfig.namePlaceholder}
                  className="form-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Position / Designation *
                </label>
                <select
                  value={role}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRole(val as any);
                    if (val !== 'Other') {
                      setCustomPosition('');
                    }
                  }}
                  className="form-select"
                  required
                >
                  {mpcRoles.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>

                {role === 'Other' && (
                  <div style={{ marginTop: '10px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--cds-primary)', display: 'block', marginBottom: '4px', fontWeight: 600 }}>
                      Enter Custom Position / Designation *
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={customPosition}
                      onChange={(e) => setCustomPosition(e.target.value)}
                      placeholder="e.g. Senior Spine Care Specialist / Clinic Administrator"
                      className="form-input"
                    />
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Mobile Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91..."
                  className="form-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={roleConfig.emailPlaceholder}
                  className="form-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="form-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Recruitment Source
                </label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="form-select"
                >
                  <option>Direct Application</option>
                  <option>Referral</option>
                  <option>Job Portal</option>
                  <option>LinkedIn</option>
                  <option>Instagram / Facebook</option>
                  <option>Recruitment Agency</option>
                  <option>Walk-in</option>
                  <option>Other</option>
                </select>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Current Residential Address
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Current residential address"
                  className="form-textarea"
                />
              </div>
            </div>
          </div>

          {/* Section: Education & Experience */}
          <div style={{ borderTop: '1px solid var(--cds-hairline)', paddingTop: '16px' }}>
            <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '12px' }}>
              Education & Experience
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
              {/* Dynamic Highest Qualification with Type-Ahead Suggestions */}
              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  {roleConfig.qualificationLabel}
                </label>
                <QualificationInput
                  required
                  value={qualification}
                  onChange={setQualification}
                  suggestions={roleConfig.qualificationOptions}
                  placeholder={roleConfig.qualificationPlaceholder}
                />
              </div>

              {/* Dynamic Professional Licence / Credential */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', margin: 0 }}>
                    {roleConfig.credentialLabel}
                  </label>
                  {!roleConfig.credentialRequired && (
                    <span style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>Optional</span>
                  )}
                </div>
                <input
                  type="text"
                  required={roleConfig.credentialRequired}
                  value={license}
                  onChange={(e) => setLicense(e.target.value)}
                  placeholder={roleConfig.credentialPlaceholder}
                  className="form-input"
                />
              </div>

              {/* Dynamic Years of Experience */}
              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  {roleConfig.experienceLabel}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder={roleConfig.experiencePlaceholder}
                  className="form-input"
                />
              </div>

              {/* Dynamic Current / Last Employer */}
              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  {roleConfig.employerLabel}
                </label>
                <input
                  type="text"
                  value={employer}
                  onChange={(e) => setEmployer(e.target.value)}
                  placeholder={roleConfig.employerPlaceholder}
                  className="form-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Notice Period
                </label>
                <input
                  type="text"
                  value={noticePeriod}
                  onChange={(e) => setNoticePeriod(e.target.value)}
                  placeholder="e.g. 30 days / Immediate"
                  className="form-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Earliest Joining Date
                </label>
                <input
                  type="date"
                  value={earliestJoining}
                  onChange={(e) => setEarliestJoining(e.target.value)}
                  className="form-input"
                />
              </div>

              {/* Dynamic Skills Input with Type-Ahead Suggestions */}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  {roleConfig.skillsSectionLabel}
                </label>
                <SkillsAutocomplete
                  selectedSkills={selectedSkills}
                  onChange={setSelectedSkills}
                  suggestions={roleConfig.suggestedSkills}
                  placeholder={`Type to search ${effectiveRole} skills (e.g. ${roleConfig.suggestedSkills.slice(0, 2).join(', ')})...`}
                />
              </div>

              {/* Dynamic Role Highlights & Notes */}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  {roleConfig.notesLabel}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={roleConfig.notesPlaceholder}
                  className="form-textarea"
                />
              </div>
            </div>
          </div>

          {/* Section: Salary Expectations */}
          <div style={{ borderTop: '1px solid var(--cds-hairline)', paddingTop: '16px' }}>
            <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '12px' }}>
              Salary Expectations (Monthly in ₹)
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Current Monthly Salary (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={currentSalary}
                  onChange={(e) => setCurrentSalary(e.target.value)}
                  placeholder="₹ Current monthly"
                  className="form-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
                  Expected Monthly Salary (₹) *
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={expectedSalary}
                  onChange={(e) => setExpectedSalary(e.target.value)}
                  placeholder={roleConfig.expectedSalaryPlaceholder}
                  className="form-input"
                />
              </div>
            </div>
          </div>

          {/* Section: Photo Verification */}
          <div style={{ borderTop: '1px solid var(--cds-hairline)', paddingTop: '16px' }}>
            <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)', marginBottom: '12px' }}>
              Candidate Verification Photo
            </h4>
            <div style={{ backgroundColor: 'var(--cds-surface-1)', border: '1px solid var(--cds-hairline)', padding: '16px', textAlign: 'center' }}>
              {photoDataUrl ? (
                <div>
                  <img
                    src={photoDataUrl}
                    alt="Candidate snapshot"
                    style={{ width: '56px', height: '56px', objectFit: 'cover', margin: '0 auto 6px', border: '1px solid var(--cds-hairline)' }}
                  />
                  <div style={{ fontSize: '12px', color: 'var(--cds-semantic-success)', fontWeight: 600 }}>Photo attached</div>
                  <button
                    type="button"
                    onClick={() => setIsCameraOpen(true)}
                    className="btn btn-secondary"
                    style={{ height: '28px', padding: '0 8px', fontSize: '11px', marginTop: '4px' }}
                  >
                    Retake
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                  <Camera size={24} color="var(--cds-primary)" />
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)' }}>Candidate Photo</span>
                  <button
                    type="button"
                    onClick={() => setIsCameraOpen(true)}
                    className="btn btn-primary"
                    style={{ height: '32px', fontSize: '12px' }}
                  >
                    Live webcam capture
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Section: Declaration & Consent */}
          <div style={{
            backgroundColor: 'var(--cds-surface-1)',
            border: '1px solid var(--cds-hairline)',
            padding: '16px'
          }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '12px', color: 'var(--cds-ink)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={declaration}
                onChange={(e) => setDeclaration(e.target.checked)}
                style={{ marginTop: '2px' }}
                required
              />
              <span>
                <strong>Declaration & Consent:</strong> I confirm that the information I have provided is accurate to the best of my knowledge. I consent to MPC using these details for recruitment and contacting me regarding this application. I understand that submitting this form does not guarantee employment.
              </span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--cds-hairline)', paddingTop: '16px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ padding: '0 24px' }}>
              <Save size={16} />
              <span>Save Candidate</span>
            </button>
          </div>
        </form>

        <LiveCameraModal
          isOpen={isCameraOpen}
          onClose={() => setIsCameraOpen(false)}
          onCapture={(imgUrl) => {
            setPhotoDataUrl(imgUrl);
            setIsCameraOpen(false);
          }}
        />
      </div>
    </div>
  );
};
