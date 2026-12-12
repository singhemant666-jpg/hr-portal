import React, { useState, useEffect, useMemo } from 'react';
import { Candidate, Vacancy, Language, MPCRole } from '../types';
import { mpcRoles } from '../mockData';
import { api } from '../api/client';
import { getRoleFormConfig } from '../utils/roleFormConfig';
import { QualificationInput, SkillsAutocomplete } from './SuggestionInputs';
import { LiveCameraModal } from './LiveCameraModal';
import { 
  Building2, 
  ShieldCheck, 
  Upload, 
  FileCheck, 
  Camera, 
  CheckCircle2, 
  Copy, 
  Share2, 
  ExternalLink, 
  Check, 
  AlertCircle, 
  User, 
  Phone, 
  Mail, 
  Briefcase, 
  Calendar, 
  DollarSign, 
  ArrowLeft,
  FileText,
  Sparkles,
  Loader2
} from 'lucide-react';

interface CandidateSelfRegistrationPageProps {
  vacancies?: Vacancy[];
  onCandidateRegistered?: (newCandidate: Candidate) => void;
  language?: Language;
  isStandalone?: boolean;
  onBackToPortal?: () => void;
}

export const CandidateSelfRegistrationPage: React.FC<CandidateSelfRegistrationPageProps> = ({
  vacancies = [],
  onCandidateRegistered,
  language = 'en',
  isStandalone = false,
  onBackToPortal
}) => {
  // Public URL calculation
  const publicUrl = typeof window !== 'undefined' 
    ? `${window.location.origin}/register` 
    : 'http://localhost:4000/register';

  // Form State
  const [name, setName] = useState('');
  const [role, setRole] = useState<MPCRole | string>('Physiotherapist');
  const [designation, setDesignation] = useState<string>('Junior Treating Physiotherapist Doctor');
  const [customPosition, setCustomPosition] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [source, setSource] = useState('Candidate Self-Registration');

  const [qualification, setQualification] = useState('');
  const [license, setLicense] = useState('');
  const [experience, setExperience] = useState<number | string>('');
  const [employer, setEmployer] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [earliestJoining, setEarliestJoining] = useState('');

  const [currentSalary, setCurrentSalary] = useState<number | string>('');
  const [notes, setNotes] = useState('');

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [resumeFileSize, setResumeFileSize] = useState<string | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeUrl, setResumeUrl] = useState<string | undefined>(undefined);
  const [isParsingResume, setIsParsingResume] = useState(false);
  const [autoFillBanner, setAutoFillBanner] = useState<{ text: string; type: 'success' | 'info' } | null>(null);

  const [consentData, setConsentData] = useState(true);
  const [consentAi, setConsentAi] = useState(true);
  const [declaration, setDeclaration] = useState(true);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedCandidate, setSubmittedCandidate] = useState<Candidate | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Dynamic role configuration
  const effectiveRole = role === 'Other' ? (customPosition.trim() || 'Other') : role;
  const isPhysioRole = /physio/i.test(effectiveRole);
  const roleConfig = useMemo(() => getRoleFormConfig(isPhysioRole ? 'Treating Physiotherapist' : effectiveRole), [effectiveRole, isPhysioRole]);

  // Experience-based designation options for Physiotherapist
  const numericExperience = experience === '' || experience === null || experience === undefined ? 0 : Math.max(0, Number(experience) || 0);
  const designationOptions = useMemo(() => {
    if (numericExperience >= 5) {
      return [
        'Junior Treating Physiotherapist Doctor',
        'Senior Treating Physiotherapist Doctor',
        'Consulting Doctor'
      ];
    }
    if (numericExperience >= 3) {
      return [
        'Junior Treating Physiotherapist Doctor',
        'Senior Treating Physiotherapist Doctor'
      ];
    }
    return ['Junior Treating Physiotherapist Doctor'];
  }, [numericExperience]);

  useEffect(() => {
    if (!designationOptions.includes(designation)) {
      setDesignation(designationOptions[designationOptions.length - 1]);
    }
  }, [designationOptions, designation]);

  // Filtered Standard Clinic Roles: hide Senior/Consulting Doctor & replace Treating Physiotherapist with "Physiotherapist"
  const filteredClinicRoles = useMemo(() => {
    const blocked = new Set([
      'Treating Physiotherapist',
      'Senior Treating Physiotherapist',
      'Consulting Doctor',
      'Senior Consulting Doctor'
    ]);
    return ['Physiotherapist', ...mpcRoles.filter(r => !blocked.has(r))];
  }, []);

  const filteredActiveVacancies = useMemo(() => {
    if (!vacancies) return [];
    return vacancies.filter(v =>
      v.status === 'Active' &&
      !/senior\s+treating|consulting\s+doctor|senior\s+consulting/i.test(v.title)
    );
  }, [vacancies]);

  const toggleSkill = (skill: string) => {
    setSelectedSkills(prev => 
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]
    );
  };

  // Auto-detect role from URL if provided (e.g. ?role=Consulting%20Doctor)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roleParam = params.get('role') || params.get('position');
      if (roleParam) {
        if (mpcRoles.includes(roleParam as any)) {
          setRole(roleParam);
        } else {
          setRole('Other');
          setCustomPosition(roleParam);
        }
      }
    }
  }, []);

  // Handle Resume File Selection + AI Auto-Fill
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
    setAutoFillBanner({ text: 'Reading your resume and auto-filling candidate details with AI...', type: 'info' });
    setIsParsingResume(true);

    try {
      const res = await api.parseResumeForAutoFill(file);
      if (res.fileUrl) setResumeUrl(res.fileUrl);
      const ex = res.extracted;
      if (ex) {
        let filledCount = 0;
        if (ex.name) { setName(ex.name); filledCount++; }
        if (ex.email) { setEmail(ex.email); filledCount++; }
        if (ex.phone) { setPhone(ex.phone); filledCount++; }
        if (ex.dob) { setDob(ex.dob); filledCount++; }
        if (ex.city) { setCity(ex.city); filledCount++; }
        if (ex.address) { setAddress(ex.address); filledCount++; }
        if (ex.qualification) { setQualification(ex.qualification); filledCount++; }
        if (ex.license) { setLicense(ex.license); filledCount++; }
        if (ex.experienceYears !== '' && ex.experienceYears !== null && ex.experienceYears !== undefined) {
          setExperience(ex.experienceYears);
          filledCount++;
        }
        if (ex.employer) { setEmployer(ex.employer); filledCount++; }
        if (ex.noticePeriod) { setNoticePeriod(ex.noticePeriod); filledCount++; }
        if (ex.currentSalary !== '' && ex.currentSalary !== null && ex.currentSalary !== undefined) {
          setCurrentSalary(ex.currentSalary);
          filledCount++;
        }
        if (ex.notes) { setNotes(ex.notes); filledCount++; }
        if (Array.isArray(ex.skills) && ex.skills.length > 0) {
          setSelectedSkills(prev => Array.from(new Set([...prev, ...ex.skills])));
          filledCount++;
        }
        if (ex.positionApplied) {
          const posLower = ex.positionApplied.toLowerCase();
          if (/physio|consulting\s*doctor/i.test(posLower)) {
            setRole('Physiotherapist');
            setCustomPosition('');
          } else {
            const activeVac = filteredActiveVacancies.find(v =>
              v.title.toLowerCase() === posLower || v.title.toLowerCase().includes(posLower) || posLower.includes(v.title.toLowerCase())
            );
            const catalogRole = filteredClinicRoles.find(r => r.toLowerCase() === posLower || r.toLowerCase().includes(posLower));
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
          }
          filledCount++;
        }

        setAutoFillBanner({
          text: filledCount > 0
            ? `AI auto-filled ${filledCount} field(s) from your resume via ${res.engine}. Review and complete any remaining details below.`
            : `Resume uploaded via ${res.engine}. No structured fields could be auto-detected — please fill in your details below.`,
          type: 'success'
        });
      }
    } catch (err: any) {
      console.warn('[AutoFill] Resume parse notice:', err);
      setAutoFillBanner({
        text: 'Resume selected. AI auto-fill could not extract fields — please fill in your details manually.',
        type: 'info'
      });
    } finally {
      setIsParsingResume(false);
    }
  };

  // Handle Mobile Photo Capture / File Selection
  const handleMobilePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoDataUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Form Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim()) {
      setErrorMsg('Please enter your full name as per official records.');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('Please provide a valid contact phone number.');
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Please provide your active email address.');
      return;
    }
    if (!qualification.trim()) {
      setErrorMsg('Please state your highest qualification (e.g. BPT, MPT, MBBS).');
      return;
    }

    const baseRole = role === 'Other' ? (customPosition.trim() || 'Other') : role;
    const finalRole = isPhysioRole ? designation : baseRole;
    if (role === 'Other' && !customPosition.trim()) {
      setErrorMsg('Please specify the position / designation you are applying for.');
      return;
    }

    if (!declaration) {
      setErrorMsg('Please accept the declaration to submit your application.');
      return;
    }

    setIsSubmitting(true);

    try {
      const candidateId = `MPC-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;

      // Match linked vacancy if one exists
      const matchedVacancy = vacancies?.find(v => 
        v.title.toLowerCase().includes(finalRole.toLowerCase()) || 
        finalRole.toLowerCase().includes(v.title.toLowerCase())
      );
      const assignedJobId = matchedVacancy?.id || vacancies?.[0]?.id || 'MPC-JOB-01';

      // Reuse already-uploaded resume URL from AI auto-fill if available, otherwise upload now
      let uploadedResumeUrl: string | undefined = resumeUrl;
      if (resumeFile && !uploadedResumeUrl) {
        const uploadRes = await api.uploadResume(resumeFile).catch(err => {
          console.warn('[Self-Reg] Resume async upload notice:', err);
          return null;
        });
        if (uploadRes?.fileUrl) {
          uploadedResumeUrl = uploadRes.fileUrl;
        }
      }

      const newCandidate: Candidate = {
        id: candidateId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        positionApplied: finalRole,
        jobId: assignedJobId,
        experienceYears: Number(experience) || 0,
        currentSalary: currentSalary || undefined,
        expectedSalary: '',
        noticePeriodDays: noticePeriod,
        earliestJoining: earliestJoining || new Date().toISOString().slice(0, 10),
        education: qualification.trim(),
        license: license.trim(),
        employer: employer.trim(),
        city: city.trim(),
        address: address.trim(),
        source: 'Candidate Self-Registration',
        dob,
        notes,
        skills: [finalRole, ...(selectedSkills.length > 0 ? selectedSkills : ['Domain Knowledge', 'Patient & Team Communication'])],
        photoUrl: photoDataUrl || undefined,
        resumeFileName: resumeFileName || 'Candidate_Resume.pdf',
        resumeFileSize: resumeFileSize || '1.1 MB',
        resumeUrl: uploadedResumeUrl,
        registeredAt: new Date().toISOString().slice(0, 10),
        status: 'Registered',
        consents: [
          { purpose: 'data_processing', granted: consentData, timestamp: new Date().toISOString(), noticeVersion: 'v1.0-DPDP-2023' },
          { purpose: 'interview_recording', granted: true, timestamp: new Date().toISOString(), noticeVersion: 'v1.0-DPDP-2023' },
          { purpose: 'ai_transcription', granted: consentAi, timestamp: new Date().toISOString(), noticeVersion: 'v1.0-DPDP-2023' }
        ],
        updated: new Date().toISOString().slice(0, 10)
      };

      // Register candidate via API
      const registered = await api.registerCandidate(newCandidate);
      
      if (onCandidateRegistered) {
        onCandidateRegistered(registered || newCandidate);
      }

      setSubmittedCandidate(registered || newCandidate);
    } catch (err: any) {
      setErrorMsg(err.message || 'An error occurred during submission. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Copy Public Link to Clipboard
  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Share via WhatsApp
  const handleShareWhatsApp = () => {
    const text = `Hello! Here is the official Candidate Registration Portal for My Pain Clinic Global (Bandra Clinic, Mumbai):\n${publicUrl}\n\nPlease open this link on your mobile phone or laptop to submit your profile and CV directly to our clinical hiring panel.`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // SUCCESS CONFIRMATION VIEW
  if (submittedCandidate) {
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#F8F9FA',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px'
      }}>
        <div style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid var(--cds-hairline)',
          borderRadius: '16px',
          padding: '40px 32px',
          maxWidth: '560px',
          width: '100%',
          textAlign: 'center',
          boxShadow: '0 4px 24px rgba(0,0,0,0.06)'
        }}>
          <div style={{
            width: '64px',
            height: '64px',
            backgroundColor: '#DEFBE6',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
            color: '#198038'
          }}>
            <CheckCircle2 size={36} />
          </div>

          <div style={{ fontSize: '13px', color: 'var(--cds-primary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
            Application Successfully Submitted
          </div>
          <h2 style={{ fontSize: '26px', fontWeight: 300, color: 'var(--cds-ink)', margin: '8px 0 16px' }}>
            Welcome, {submittedCandidate.name}!
          </h2>

          <div style={{
            backgroundColor: '#F4F7FB',
            border: '1px solid var(--cds-hairline)',
            borderRadius: '12px',
            padding: '20px',
            marginBottom: '24px',
            textAlign: 'left'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '8px', marginBottom: '8px' }}>
              <span style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>Application Reference ID:</span>
              <strong style={{ fontSize: '14px', color: 'var(--cds-primary)', fontFamily: 'var(--font-mono)' }}>
                {submittedCandidate.id}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '8px', marginBottom: '8px' }}>
              <span style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>Position Applied For:</span>
              <strong style={{ fontSize: '13px', color: 'var(--cds-ink)' }}>
                {submittedCandidate.positionApplied}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '8px', marginBottom: '8px' }}>
              <span style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>Contact Mobile:</span>
              <strong style={{ fontSize: '13px', color: 'var(--cds-ink)' }}>
                {submittedCandidate.phone}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>Clinic Location:</span>
              <strong style={{ fontSize: '13px', color: 'var(--cds-ink)' }}>
                Bandra Clinic, Mumbai
              </strong>
            </div>
          </div>

          <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', lineHeight: 1.6, margin: '0 0 24px' }}>
            Your application profile and CV have been submitted successfully. Our clinical hiring team will evaluate your credentials and reach out to you via WhatsApp / Phone to schedule your interview round.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              onClick={() => {
                setSubmittedCandidate(null);
                setName('');
                setPhone('');
                setEmail('');
                setQualification('');
                setPhotoDataUrl(null);
                setResumeFile(null);
                setResumeFileName(null);
                setResumeFileSize(null);
                setResumeUrl(undefined);
                setAutoFillBanner(null);
              }}
              className="btn btn-secondary"
              style={{ width: '100%', height: '42px', fontSize: '14px' }}
            >
              Submit Another Application
            </button>

            {onBackToPortal && (
              <button
                onClick={onBackToPortal}
                className="btn btn-primary"
                style={{ width: '100%', height: '42px', fontSize: '14px' }}
              >
                Return to HR Management Portal
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#F8F9FA',
      padding: isStandalone ? '32px 16px' : '0',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center'
    }}>
      {/* 1. Recruiter Shareable Link Banner (Displayed when in Portal mode) */}
      {!isStandalone && (
        <div style={{
          width: '100%',
          maxWidth: '860px',
          backgroundColor: '#FFFFFF',
          border: '1px solid var(--cds-hairline)',
          borderRadius: '12px',
          padding: '16px 20px',
          marginBottom: '20px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
        }}>
          <div>
            <div style={{ fontSize: '11px', color: 'var(--cds-primary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Candidate Self-Registration URL (Share with Applicants)
            </div>
            <div style={{ fontSize: '13px', color: 'var(--cds-ink)', fontFamily: 'var(--font-mono)', marginTop: '2px', wordBreak: 'break-all' }}>
              {publicUrl}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handleCopyLink}
              className="btn btn-secondary"
              style={{ height: '34px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              {copiedLink ? <Check size={14} color="var(--cds-semantic-success)" /> : <Copy size={14} />}
              <span>{copiedLink ? 'Copied URL!' : 'Copy Link'}</span>
            </button>

            <button
              onClick={handleShareWhatsApp}
              className="btn"
              style={{
                height: '34px',
                fontSize: '12px',
                backgroundColor: '#DEFBE6',
                color: '#198038',
                border: '1px solid #A7F0BA',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Share2 size={14} />
              <span>Share on WhatsApp</span>
            </button>

            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              style={{ height: '34px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}
              title="Open standalone page"
            >
              <ExternalLink size={14} />
              <span>Preview</span>
            </a>
          </div>
        </div>
      )}

      {/* 2. Main Candidate Registration Form Container */}
      <div style={{
        width: '100%',
        maxWidth: '860px',
        backgroundColor: '#FFFFFF',
        border: '1px solid var(--cds-hairline)',
        borderRadius: '16px',
        padding: '36px 32px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
        boxSizing: 'border-box'
      }}>
        {/* Brand Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          borderBottom: '1px solid var(--cds-hairline)',
          paddingBottom: '24px',
          marginBottom: '28px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <img
                src="/mpc-logo.jpg"
                alt="My Pain Clinic Global"
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '8px',
                  objectFit: 'cover'
                }}
              />
              <div>
                <div style={{ fontSize: '14px', fontWeight: 650, color: 'var(--cds-ink)' }}>
                  My Pain Clinic Global
                </div>
                <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)' }}>
                  Bandra Clinic · Mumbai
                </div>
              </div>
            </div>

            <h1 style={{ fontSize: '28px', fontWeight: 300, color: 'var(--cds-ink)', margin: '12px 0 6px', letterSpacing: '-0.02em' }}>
              Candidate Application & Intake
            </h1>
            <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', margin: 0, lineHeight: 1.5 }}>
              Please provide your professional background and upload your CV.
            </p>
          </div>
        </div>

        {/* Error Notice */}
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
            marginBottom: '24px'
          }}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* The Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>

          {/* SECTION 1: Upload Resume / CV First (AI Auto-Fill) */}
          <div style={{
            backgroundColor: '#F4F8FF',
            border: '1px solid #B3D4FF',
            borderRadius: '14px',
            padding: '20px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={18} color="var(--cds-primary)" />
                <h3 style={{ fontSize: '16px', fontWeight: 650, color: 'var(--cds-ink)', margin: 0 }}>
                  1. Upload Resume / CV (AI Auto-Fill)
                </h3>
              </div>
              <span className="badge badge-blue" style={{ fontSize: '11px' }}>
                Auto-fills your details from resume
              </span>
            </div>

            <div style={{
              backgroundColor: '#FFFFFF',
              border: '1.5px dashed #78A9FF',
              borderRadius: '12px',
              padding: '22px 16px',
              textAlign: 'center'
            }}>
              {isParsingResume ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '8px 0' }}>
                  <Loader2 size={28} color="var(--cds-primary)" className="animate-spin" />
                  <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                    Analyzing {resumeFileName} with AI...
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)' }}>
                    Extracting candidate details to auto-fill the form below
                  </div>
                </div>
              ) : resumeFileName ? (
                <div>
                  <FileCheck size={32} color="#198038" style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--cds-ink)' }}>{resumeFileName}</div>
                  <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '2px' }}>{resumeFileSize}</div>
                  <label style={{
                    display: 'inline-block',
                    marginTop: '12px',
                    fontSize: '12px',
                    color: 'var(--cds-primary)',
                    cursor: 'pointer',
                    fontWeight: 600
                  }}>
                    Replace CV & Re-Extract
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf"
                      onChange={handleResumeSelect}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
              ) : (
                <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                  <Upload size={28} color="var(--cds-primary)" />
                  <span style={{ fontSize: '14px', fontWeight: 650, color: 'var(--cds-ink)' }}>
                    Upload CV / Resume (PDF, DOC, DOCX) *
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--cds-ink-muted)' }}>
                    AI will automatically extract & fill your name, email, phone, education, experience, and skills below · Max 8 MB
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf"
                    onChange={handleResumeSelect}
                    style={{ display: 'none' }}
                  />
                </label>
              )}
            </div>

            {autoFillBanner && (
              <div style={{
                marginTop: '12px',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: autoFillBanner.type === 'success' ? '#DEFBE6' : '#EDF5FF',
                border: autoFillBanner.type === 'success' ? '1px solid #A7F0BA' : '1px solid #B3D4FF',
                color: autoFillBanner.type === 'success' ? '#0E6027' : '#0043CE'
              }}>
                {autoFillBanner.type === 'success' ? <CheckCircle2 size={16} /> : <Sparkles size={16} />}
                <span>{autoFillBanner.text}</span>
              </div>
            )}
          </div>
          
          {/* SECTION 2: Personal Details */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <User size={16} color="var(--cds-primary)" />
              <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--cds-ink)', margin: 0 }}>
                2. Personal Details
              </h3>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '16px'
            }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Full Name (as per official documents) *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={roleConfig.namePlaceholder}
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Position / Role Applied For *
                </label>
                <select
                  value={role}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRole(val);
                    if (val !== 'Other') setCustomPosition('');
                  }}
                  className="form-select"
                  style={{ height: '42px', fontSize: '14px' }}
                >
                  {/* Vacancies from database first (Active only, excluding Senior/Consulting Doctor) */}
                  {filteredActiveVacancies.length > 0 && (
                    <optgroup label="Active Clinic Openings">
                      {filteredActiveVacancies.map(v => (
                        <option key={v.id} value={v.title}>{v.title} ({v.department})</option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Standard Clinic Roles">
                    {filteredClinicRoles.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </optgroup>
                </select>

                {role === 'Other' && (
                  <div style={{ marginTop: '8px' }}>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={customPosition}
                      onChange={(e) => setCustomPosition(e.target.value)}
                      placeholder="Enter custom position / specialty"
                      className="form-input"
                      style={{ height: '42px', fontSize: '14px' }}
                    />
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Mobile Phone Number (WhatsApp preferred) *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98200 12345"
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={roleConfig.emailPlaceholder}
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Current City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Mumbai / Navi Mumbai / Pune"
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Residential Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Flat/House No., Street, Area, Pin code"
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: Qualifications & Experience */}
          <div style={{ borderTop: '1px solid var(--cds-hairline)', paddingTop: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <Briefcase size={16} color="var(--cds-primary)" />
              <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--cds-ink)', margin: 0 }}>
                3. Qualifications & Experience
              </h3>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '16px'
            }}>
              {/* Dynamic Highest Qualification with Type-Ahead Suggestions */}
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  {roleConfig.qualificationLabel}
                </label>
                <QualificationInput
                  required
                  value={qualification}
                  onChange={setQualification}
                  suggestions={roleConfig.qualificationOptions}
                  placeholder={roleConfig.qualificationPlaceholder}
                  inputStyle={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              {/* Dynamic Registration / Professional Credential */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', margin: 0 }}>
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
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              {/* Dynamic Experience Label */}
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  {roleConfig.experienceLabel}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder={roleConfig.experiencePlaceholder}
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              {/* Experience-Based Designation Dropdown (Physiotherapist only) */}
              {isPhysioRole && (
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                    Physiotherapist Designation *
                  </label>
                  <select
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="form-select"
                    style={{ height: '42px', fontSize: '14px' }}
                  >
                    {designationOptions.map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                  <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
                    {numericExperience >= 5
                      ? '5+ yrs experience: all 3 designations available.'
                      : numericExperience >= 3
                        ? '3–5 yrs experience: Junior & Senior designations available.'
                        : '0–3 yrs experience: Junior Treating Physiotherapist Doctor.'}
                  </div>
                </div>
              )}

              {/* Dynamic Employer Label */}
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  {roleConfig.employerLabel}
                </label>
                <input
                  type="text"
                  value={employer}
                  onChange={(e) => setEmployer(e.target.value)}
                  placeholder={roleConfig.employerPlaceholder}
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              {/* Dynamic Skills Input with Type-Ahead Suggestions */}
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  {roleConfig.skillsSectionLabel}
                </label>
                <SkillsAutocomplete
                  selectedSkills={selectedSkills}
                  onChange={setSelectedSkills}
                  suggestions={roleConfig.suggestedSkills}
                  placeholder={`Type to search ${effectiveRole} skills (e.g. ${roleConfig.suggestedSkills.slice(0, 2).join(', ')})...`}
                  inputStyle={{ height: '42px', fontSize: '14px' }}
                />
              </div>
            </div>
          </div>

          {/* SECTION 4: Availability & Current Salary */}
          <div style={{ borderTop: '1px solid var(--cds-hairline)', paddingTop: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <Calendar size={16} color="var(--cds-primary)" />
              <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--cds-ink)', margin: 0 }}>
                4. Availability & Current Salary
              </h3>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '16px'
            }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Notice Period
                </label>
                <input
                  type="text"
                  value={noticePeriod}
                  onChange={(e) => setNoticePeriod(e.target.value)}
                  placeholder="e.g. Immediate / 15 days / 30 days"
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Earliest Available Joining Date
                </label>
                <input
                  type="date"
                  value={earliestJoining}
                  onChange={(e) => setEarliestJoining(e.target.value)}
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Current Monthly Salary (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={currentSalary}
                  onChange={(e) => setCurrentSalary(e.target.value)}
                  placeholder="₹ Current monthly (if applicable)"
                  className="form-input"
                  style={{ height: '42px', fontSize: '14px' }}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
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

          {/* SECTION 5: Candidate Verification Photo */}
          <div style={{ borderTop: '1px solid var(--cds-hairline)', paddingTop: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <Camera size={16} color="var(--cds-primary)" />
              <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--cds-ink)', margin: 0 }}>
                5. Candidate Verification Photo
              </h3>
            </div>

            <div style={{
              backgroundColor: '#F8F9FA',
              border: '1.5px dashed var(--cds-hairline)',
              borderRadius: '12px',
              padding: '24px 16px',
              textAlign: 'center'
            }}>
              {photoDataUrl ? (
                <div>
                  <img
                    src={photoDataUrl}
                    alt="Candidate snapshot"
                    style={{
                      width: '72px',
                      height: '72px',
                      objectFit: 'cover',
                      borderRadius: '50%',
                      margin: '0 auto 8px',
                      border: '2px solid var(--cds-primary)'
                    }}
                  />
                  <div style={{ fontSize: '12px', color: 'var(--cds-semantic-success)', fontWeight: 600 }}>
                    Photo Attached
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setIsCameraOpen(true)}
                      className="btn btn-secondary"
                      style={{ height: '30px', padding: '0 10px', fontSize: '11px' }}
                    >
                      Webcam
                    </button>
                    <label className="btn btn-secondary" style={{ height: '30px', padding: '0 10px', fontSize: '11px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                      Gallery
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleMobilePhotoSelect}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                  <Camera size={28} color="var(--cds-primary)" />
                  <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                    Candidate Verification Photo
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', marginTop: '4px' }}>
                    <button
                      type="button"
                      onClick={() => setIsCameraOpen(true)}
                      className="btn btn-primary"
                      style={{ height: '34px', fontSize: '12px' }}
                    >
                      Take Selfie / Webcam
                    </button>

                    <label className="btn btn-secondary" style={{ height: '34px', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                      Browse Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleMobilePhotoSelect}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 5: Declaration */}
          <div style={{
            backgroundColor: '#F8F9FA',
            border: '1px solid var(--cds-hairline)',
            borderRadius: '12px',
            padding: '16px 20px'
          }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '13px', color: 'var(--cds-ink)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={declaration}
                onChange={(e) => setDeclaration(e.target.checked)}
                style={{ marginTop: '3px' }}
                required
              />
              <span>
                <strong>Declaration:</strong> I confirm that the credentials, experience, and information submitted in this application are genuine and accurate to the best of my knowledge.
              </span>
            </label>
          </div>

          {/* SUBMIT BUTTON */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--cds-hairline)', paddingTop: '20px' }}>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-primary"
              style={{
                width: '100%',
                maxWidth: '320px',
                height: '46px',
                fontSize: '15px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <Sparkles size={18} />
              <span>{isSubmitting ? 'Submitting Application...' : 'Submit Application (Stage 1)'}</span>
            </button>
          </div>
        </form>

        {/* Live Camera Modal */}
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
