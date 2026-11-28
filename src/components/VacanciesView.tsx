import React, { useState, useMemo } from 'react';
import { Vacancy, Language } from '../types';
import { translations } from '../i18n';
import { api } from '../api/client';
import { 
  Briefcase, 
  Plus, 
  MapPin, 
  IndianRupee, 
  Award, 
  X, 
  Check, 
  AlertCircle,
  Sliders,
  Calendar,
  Layers,
  Sparkles,
  RefreshCw,
  FileText,
  Copy,
  Search,
  Power
} from 'lucide-react';

interface VacanciesViewProps {
  vacancies: Vacancy[];
  language: Language;
  onCreateVacancy?: (vacancy: Partial<Vacancy>) => Promise<void> | void;
  onUpdateVacancy?: (id: string, updates: Partial<Vacancy>) => Promise<void> | void;
}

export const VacanciesView: React.FC<VacanciesViewProps> = ({
  vacancies,
  language,
  onCreateVacancy,
  onUpdateVacancy
}) => {
  const t = translations[language];

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Closed'>('All');

  const uniqueDepartments = useMemo(() => {
    const depts = new Set<string>();
    vacancies.forEach(v => { if (v.department) depts.add(v.department); });
    return Array.from(depts);
  }, [vacancies]);

  const filteredVacancies = useMemo(() => {
    return vacancies.filter(v => {
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (departmentFilter !== 'All' && v.department !== departmentFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = v.title?.toLowerCase().includes(q);
        const matchId = v.id?.toLowerCase().includes(q);
        const matchDept = v.department?.toLowerCase().includes(q);
        const matchSkills = (v.requiredSkills || []).some(s => s.toLowerCase().includes(q));
        if (!matchTitle && !matchId && !matchDept && !matchSkills) return false;
      }
      return true;
    });
  }, [vacancies, searchQuery, departmentFilter, statusFilter]);

  const handleToggleStatus = async (vacancy: Vacancy) => {
    if (!onUpdateVacancy) return;
    const nextStatus: Vacancy['status'] = vacancy.status === 'Active' ? 'Closed' : 'Active';
    await onUpdateVacancy(vacancy.id, { status: nextStatus });
  };

  // Modal States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedVacancyForRubric, setSelectedVacancyForRubric] = useState<Vacancy | null>(null);

  // Create Vacancy Form State
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Physiotherapy & Rehabilitation');
  const [location, setLocation] = useState('MPC Bandra Clinic, Mumbai');
  const [jobType, setJobType] = useState<'Full-time' | 'Remote' | 'Hybrid'>('Full-time');
  const [minExp, setMinExp] = useState<number>(2);
  const [salaryRange, setSalaryRange] = useState('');
  const [openPositions, setOpenPositions] = useState<number>(1);
  const [requiredSkillsStr, setRequiredSkillsStr] = useState('');
  const [preferredSkillsStr, setPreferredSkillsStr] = useState('');
  const [closingDate, setClosingDate] = useState('2026-12-31');
  const [jobDescription, setJobDescription] = useState('');
  const [isGeneratingJd, setIsGeneratingJd] = useState(false);
  const [jdEngineNotice, setJdEngineNotice] = useState<string | null>(null);
  const [viewingJdVacancy, setViewingJdVacancy] = useState<Vacancy | null>(null);
  const [copiedJd, setCopiedJd] = useState(false);
  const [createError, setCreateError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGenerateJd = async () => {
    if (!title.trim()) {
      setCreateError('Please enter a Job Title first so AI can write a tailored Job Description.');
      return;
    }
    setCreateError('');
    setIsGeneratingJd(true);
    setJdEngineNotice(null);
    try {
      const res = await api.generateJobDescription({
        title: title.trim(),
        department,
        location,
        type: jobType,
        minExperienceYears: minExp,
        salaryRange
      });
      if (res.jobDescription) {
        setJobDescription(res.jobDescription);
      }
      if (res.requiredSkills && res.requiredSkills.length > 0) {
        setRequiredSkillsStr(res.requiredSkills.join(', '));
      }
      if (res.preferredSkills && res.preferredSkills.length > 0) {
        setPreferredSkillsStr(res.preferredSkills.join(', '));
      }
      setJdEngineNotice(`Generated with ${res.engine}`);
    } catch (err: any) {
      setCreateError(err?.message || 'Failed to generate Job Description with AI');
    } finally {
      setIsGeneratingJd(false);
    }
  };

  // Rubric Edit State
  const [rubricResume, setRubricResume] = useState(30);
  const [rubricTechnical, setRubricTechnical] = useState(30);
  const [rubricProblem, setRubricProblem] = useState(20);
  const [rubricCommunication, setRubricCommunication] = useState(10);
  const [rubricCultural, setRubricCultural] = useState(10);
  const [rubricError, setRubricError] = useState('');
  const [isSavingRubric, setIsSavingRubric] = useState(false);

  const openRubricModal = (v: Vacancy) => {
    setSelectedVacancyForRubric(v);
    const w = v.weights || {
      resumeMatch: 0.3,
      technicalKnowledge: 0.3,
      problemSolving: 0.2,
      communication: 0.1,
      culturalFit: 0.1
    };
    // Normalize weights to percentage integer (0-100)
    setRubricResume(w.resumeMatch > 1 ? Math.round(w.resumeMatch) : Math.round(w.resumeMatch * 100));
    setRubricTechnical(w.technicalKnowledge > 1 ? Math.round(w.technicalKnowledge) : Math.round(w.technicalKnowledge * 100));
    setRubricProblem(w.problemSolving > 1 ? Math.round(w.problemSolving) : Math.round(w.problemSolving * 100));
    setRubricCommunication(w.communication > 1 ? Math.round(w.communication) : Math.round(w.communication * 100));
    setRubricCultural(w.culturalFit > 1 ? Math.round(w.culturalFit) : Math.round(w.culturalFit * 100));
    setRubricError('');
  };

  const rubricTotal = rubricResume + rubricTechnical + rubricProblem + rubricCommunication + rubricCultural;

  const handleSaveRubric = async () => {
    if (!selectedVacancyForRubric) return;
    if (rubricTotal !== 100) {
      setRubricError(`Weights must sum to exactly 100%. Current total: ${rubricTotal}%`);
      return;
    }
    setIsSavingRubric(true);
    try {
      const updatedWeights = {
        resumeMatch: rubricResume / 100,
        technicalKnowledge: rubricTechnical / 100,
        problemSolving: rubricProblem / 100,
        communication: rubricCommunication / 100,
        culturalFit: rubricCultural / 100
      };
      if (onUpdateVacancy) {
        await onUpdateVacancy(selectedVacancyForRubric.id, { weights: updatedWeights });
      }
      setSelectedVacancyForRubric(null);
    } catch (err: any) {
      setRubricError(err?.message || 'Failed to update rubric weights');
    } finally {
      setIsSavingRubric(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !salaryRange.trim()) {
      setCreateError('Please fill in all required fields.');
      return;
    }
    setIsSubmitting(true);
    setCreateError('');

    try {
      const newId = `MPC-JOB-${String(vacancies.length + 1).padStart(2, '0')}`;
      const reqSkills = requiredSkillsStr.split(',').map(s => s.trim()).filter(Boolean);
      const prefSkills = preferredSkillsStr.split(',').map(s => s.trim()).filter(Boolean);

      const newVacancy: Partial<Vacancy> = {
        id: newId,
        title: title.trim(),
        titleHi: title.trim(),
        department,
        departmentHi: department,
        location,
        type: jobType,
        minExperienceYears: Number(minExp) || 0,
        salaryRange,
        requiredSkills: reqSkills.length > 0 ? reqSkills : ['Clinical Assessment'],
        preferredSkills: prefSkills,
        openPositions: Number(openPositions) || 1,
        status: 'Active',
        jobDescription: jobDescription.trim() || undefined,
        createdDate: new Date().toISOString().split('T')[0],
        closingDate: closingDate || '2026-12-31',
        weights: {
          resumeMatch: 0.3,
          technicalKnowledge: 0.3,
          problemSolving: 0.2,
          communication: 0.1,
          culturalFit: 0.1
        }
      };

      if (onCreateVacancy) {
        await onCreateVacancy(newVacancy);
      }
      setIsCreateModalOpen(false);
      // Reset form
      setTitle('');
      setJobDescription('');
      setJdEngineNotice(null);
      setRequiredSkillsStr('Clinical Assessment, Patient Care');
    } catch (err: any) {
      setCreateError(err?.message || 'Failed to create vacancy');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Page Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        borderBottom: '1px solid var(--colors-hairline)',
        paddingBottom: '20px'
      }}>
        <div>
          <div style={{ fontSize: '13px', color: 'var(--colors-accent)', fontWeight: 600, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Job Positions & Requisitions
          </div>
          <h1 style={{ fontSize: '32px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0, letterSpacing: '-0.02em' }}>
            {t.nav.vacancies}
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--colors-text-muted)', marginTop: '6px', maxWidth: '700px' }}>
            Manage active and closed clinic vacancies, salary bands in INR, job descriptions, and candidate scoring weightage.
          </p>
        </div>

        <button 
          onClick={() => setIsCreateModalOpen(true)}
          style={{
            backgroundColor: 'var(--colors-accent)',
            color: '#ffffff',
            border: 'none',
            borderRadius: 'var(--rounded-full)',
            height: '42px',
            padding: '0 24px',
            fontSize: '14px',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            cursor: 'pointer',
            transition: 'opacity 0.15s ease'
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '0.9')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
        >
          <Plus size={16} />
          <span>Create vacancy</span>
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      {vacancies.length > 0 && (
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
          backgroundColor: 'var(--colors-canvas)',
          border: '1px solid var(--colors-hairline)',
          borderRadius: 'var(--rounded-md)',
          padding: '14px 18px'
        }}>
          <div style={{ flex: '1 1 280px', position: 'relative', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={15} color="var(--colors-text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search vacancies by job title, ID, department, or skill..."
                style={{
                  width: '100%',
                  height: '38px',
                  paddingLeft: '36px',
                  paddingRight: '12px',
                  borderRadius: '10px',
                  border: '1px solid var(--colors-hairline)',
                  backgroundColor: 'var(--colors-field)',
                  fontSize: '13px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery(searchQuery.trim())}
              style={{
                height: '38px',
                padding: '0 16px',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: 'var(--colors-accent)',
                color: '#FFFFFF',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Search size={14} />
              <span>Search</span>
            </button>
          </div>

          <select
            value={departmentFilter}
            onChange={e => setDepartmentFilter(e.target.value)}
            style={{
              height: '38px',
              padding: '0 12px',
              borderRadius: '10px',
              border: '1px solid var(--colors-hairline)',
              backgroundColor: 'var(--colors-field)',
              fontSize: '13px',
              outline: 'none'
            }}
          >
            <option value="All">All Departments</option>
            {uniqueDepartments.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            style={{
              height: '38px',
              padding: '0 12px',
              borderRadius: '10px',
              border: '1px solid var(--colors-hairline)',
              backgroundColor: 'var(--colors-field)',
              fontSize: '13px',
              outline: 'none'
            }}
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active Only</option>
            <option value="Closed">Deactivated / Closed</option>
          </select>
        </div>
      )}

      {/* Vacancies Grid */}
      {filteredVacancies.length === 0 ? (
        <div style={{
          backgroundColor: 'var(--colors-canvas)',
          border: '1px solid var(--colors-hairline)',
          borderRadius: 'var(--rounded-md)',
          padding: '64px 32px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '14px'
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
            <Briefcase size={28} />
          </div>
          <h3 style={{ fontSize: '20px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0 }}>
            {vacancies.length > 0 ? 'No Matching Vacancies' : 'No Active Job Vacancies'}
          </h3>
          <p style={{ fontSize: '14px', color: 'var(--colors-text-muted)', margin: 0, maxWidth: '460px', lineHeight: 1.5 }}>
            {vacancies.length > 0
              ? 'No vacancies matched your current search or filter criteria.'
              : 'The database is clean and ready for real use. Publish your clinic\'s open requisitions to begin accepting candidate applications and AI screening.'}
          </p>
          <button
            onClick={() => {
              if (vacancies.length > 0) {
                setSearchQuery('');
                setDepartmentFilter('All');
                setStatusFilter('All');
              } else {
                setIsCreateModalOpen(true);
              }
            }}
            style={{
              marginTop: '12px',
              backgroundColor: 'var(--colors-accent)',
              color: '#ffffff',
              border: 'none',
              borderRadius: 'var(--rounded-full)',
              height: '42px',
              padding: '0 28px',
              fontSize: '13px',
              fontWeight: 650,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            {vacancies.length > 0 ? (
              <span>Reset Search & Filters</span>
            ) : (
              <>
                <Plus size={16} />
                <span>Create First Vacancy</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(420px, 1fr))', gap: '24px' }}>
          {filteredVacancies.map((vacancy) => {
            const w = vacancy.weights || { resumeMatch: 0.3, technicalKnowledge: 0.3, problemSolving: 0.2 };
            const pResume = Math.round((w.resumeMatch > 1 ? w.resumeMatch : w.resumeMatch * 100));
            const pTech = Math.round((w.technicalKnowledge > 1 ? w.technicalKnowledge : w.technicalKnowledge * 100));
            const pProblem = Math.round((w.problemSolving > 1 ? w.problemSolving : w.problemSolving * 100));

            return (
              <div 
                key={vacancy.id} 
                style={{
                  backgroundColor: 'var(--colors-canvas)',
                  border: '1px solid var(--colors-hairline)',
                  borderRadius: 'var(--rounded-md)',
                  padding: '28px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  opacity: vacancy.status === 'Closed' ? 0.75 : 1,
                  transition: 'border-color 0.15s ease, opacity 0.15s ease'
                }}
              >
                <div>
                  {/* Card Top Pill & Status */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'var(--colors-text-muted)',
                      backgroundColor: 'var(--colors-canvas-soft)',
                      padding: '4px 10px',
                      borderRadius: 'var(--rounded-full)',
                      letterSpacing: '0.04em'
                    }}>
                      {vacancy.id}
                    </span>
                    <span style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      color: vacancy.status === 'Active' ? '#198038' : '#DA1E28',
                      backgroundColor: vacancy.status === 'Active' ? '#DEFBE6' : '#FFF1F1',
                      padding: '3px 10px',
                      borderRadius: 'var(--rounded-full)'
                    }}>
                      {vacancy.status === 'Closed' ? 'Deactivated' : vacancy.status}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '22px', fontWeight: 650, color: 'var(--colors-ink)', margin: '0 0 10px', lineHeight: 1.25 }}>
                    {language === 'hi' ? vacancy.titleHi : vacancy.title}
                  </h3>

                  <div style={{ fontSize: '13px', color: 'var(--colors-text-muted)', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Briefcase size={15} color="var(--colors-text-muted)" />
                      <span>{language === 'hi' ? vacancy.departmentHi : vacancy.department} · {vacancy.type}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <MapPin size={15} color="var(--colors-text-muted)" />
                      <span>{vacancy.location}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <IndianRupee size={15} color="var(--colors-accent)" />
                      <span style={{ color: 'var(--colors-ink)', fontWeight: 600 }}>
                        {vacancy.salaryRange?.trim().startsWith('₹')
                          ? vacancy.salaryRange
                          : `₹${vacancy.salaryRange}`}
                      </span>
                    </div>
                  </div>

                  {/* Skills */}
                  <div style={{ marginBottom: '20px' }}>
                    <div style={{ fontSize: '12px', color: 'var(--colors-text-muted)', fontWeight: 500, marginBottom: '8px' }}>
                      Required skills:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {vacancy.requiredSkills.map((s, idx) => (
                        <span 
                          key={idx} 
                          style={{
                            fontSize: '12px',
                            color: '#0043CE',
                            backgroundColor: '#EDF5FF',
                            padding: '4px 12px',
                            borderRadius: 'var(--rounded-full)',
                            fontWeight: 500
                          }}
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Configured Rubric Weights Box */}
                  <div style={{
                    backgroundColor: 'var(--colors-canvas-soft)',
                    padding: '14px 16px',
                    borderRadius: '16px',
                    border: '1px solid var(--colors-hairline-soft)',
                    fontSize: '12px',
                    marginBottom: '20px'
                  }}>
                    <div style={{ fontWeight: 650, color: 'var(--colors-ink)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Award size={14} color="var(--colors-accent)" />
                      <span>Scoring Weightage</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--colors-text-muted)', fontSize: '12px' }}>
                      <span>Resume: <strong style={{ color: 'var(--colors-ink)' }}>{pResume}%</strong></span>
                      <span>Technical: <strong style={{ color: 'var(--colors-ink)' }}>{pTech}%</strong></span>
                      <span>Problem solving: <strong style={{ color: 'var(--colors-ink)' }}>{pProblem}%</strong></span>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '16px',
                  borderTop: '1px solid var(--colors-hairline)',
                  fontSize: '13px',
                  color: 'var(--colors-text-muted)'
                }}>
                  <span>Closing: {vacancy.closingDate}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {vacancy.jobDescription && (
                      <button
                        onClick={() => setViewingJdVacancy(vacancy)}
                        style={{
                          backgroundColor: '#EDF5FF',
                          border: '1px solid #D0E2FF',
                          color: '#0043CE',
                          borderRadius: 'var(--rounded-full)',
                          padding: '6px 12px',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <FileText size={13} />
                        <span>View JD</span>
                      </button>
                    )}
                    <button 
                      onClick={() => openRubricModal(vacancy)}
                      style={{
                        backgroundColor: 'transparent',
                        border: '1px solid var(--colors-hairline)',
                        color: 'var(--colors-ink)',
                        borderRadius: 'var(--rounded-full)',
                        padding: '6px 14px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                      onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'var(--colors-canvas-soft)'; }}
                      onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                    >
                      <Sliders size={13} />
                      <span>Scoring Criteria</span>
                    </button>
                    <button
                      onClick={() => handleToggleStatus(vacancy)}
                      style={{
                        backgroundColor: vacancy.status === 'Active' ? '#FFF1F1' : '#DEFBE6',
                        border: vacancy.status === 'Active' ? '1px solid #FFD7D9' : '1px solid #A7F0BA',
                        color: vacancy.status === 'Active' ? '#DA1E28' : '#198038',
                        borderRadius: 'var(--rounded-full)',
                        padding: '6px 12px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <Power size={13} />
                      <span>{vacancy.status === 'Active' ? 'Deactivate' : 'Activate'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 1. Modal: Create Vacancy */}
      {isCreateModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          backdropFilter: 'blur(3px)',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: 'var(--colors-canvas)',
            width: '100%',
            maxWidth: '680px',
            borderRadius: '24px',
            border: '1px solid var(--colors-hairline)',
            boxShadow: '0 24px 48px rgba(0, 0, 0, 0.12)',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '90vh',
            overflow: 'hidden'
          }}>
            {/* Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '24px 28px',
              borderBottom: '1px solid var(--colors-hairline)'
            }}>
              <div>
                <div style={{ fontSize: '12px', color: 'var(--colors-accent)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Recruitment Master
                </div>
                <h2 style={{ fontSize: '20px', fontWeight: 650, color: 'var(--colors-ink)', margin: '4px 0 0' }}>
                  Create New Job Vacancy
                </h2>
              </div>
              <button 
                onClick={() => setIsCreateModalOpen(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--colors-text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleCreateSubmit} style={{ padding: '28px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {createError && (
                <div style={{ padding: '12px 16px', backgroundColor: '#FFF1F1', color: '#DA1E28', borderRadius: '12px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={16} />
                  <span>{createError}</span>
                </div>
              )}

              {/* Title & Department */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '6px' }}>
                    Job Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Consulting Doctor (Pain Care)"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    style={{
                      width: '100%',
                      height: '42px',
                      padding: '0 14px',
                      borderRadius: '12px',
                      border: '1px solid var(--colors-hairline)',
                      backgroundColor: 'var(--colors-field)',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '6px' }}>
                    Department *
                  </label>
                  <select
                    value={department}
                    onChange={e => setDepartment(e.target.value)}
                    style={{
                      width: '100%',
                      height: '42px',
                      padding: '0 14px',
                      borderRadius: '12px',
                      border: '1px solid var(--colors-hairline)',
                      backgroundColor: 'var(--colors-field)',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="Physiotherapy & Rehabilitation">Physiotherapy & Rehabilitation</option>
                    <option value="Clinical Consultations">Clinical Consultations</option>
                    <option value="Operations & Front Desk">Operations & Front Desk</option>
                    <option value="Nursing & Patient Support">Nursing & Patient Support</option>
                    <option value="Diagnostics & Imaging">Diagnostics & Imaging</option>
                  </select>
                </div>
              </div>

              {/* Location & Type */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '6px' }}>
                    Location
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    style={{
                      width: '100%',
                      height: '42px',
                      padding: '0 14px',
                      borderRadius: '12px',
                      border: '1px solid var(--colors-hairline)',
                      backgroundColor: 'var(--colors-field)',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '6px' }}>
                    Job Type
                  </label>
                  <select
                    value={jobType}
                    onChange={e => setJobType(e.target.value as any)}
                    style={{
                      width: '100%',
                      height: '42px',
                      padding: '0 14px',
                      borderRadius: '12px',
                      border: '1px solid var(--colors-hairline)',
                      backgroundColor: 'var(--colors-field)',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote</option>
                  </select>
                </div>
              </div>

              {/* Salary & Open Positions */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '6px' }}>
                    Salary Range *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ₹50,000 - ₹80,000 / month"
                    value={salaryRange}
                    onChange={e => setSalaryRange(e.target.value)}
                    style={{
                      width: '100%',
                      height: '42px',
                      padding: '0 14px',
                      borderRadius: '12px',
                      border: '1px solid var(--colors-hairline)',
                      backgroundColor: 'var(--colors-field)',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '6px' }}>
                    Open Positions & Min Exp (Years)
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="number"
                      min="1"
                      value={openPositions}
                      onChange={e => setOpenPositions(parseInt(e.target.value, 10) || 1)}
                      title="Open Positions"
                      placeholder="Seats"
                      style={{
                        width: '50%',
                        height: '42px',
                        padding: '0 14px',
                        borderRadius: '12px',
                        border: '1px solid var(--colors-hairline)',
                        backgroundColor: 'var(--colors-field)',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                    <input
                      type="number"
                      min="0"
                      value={minExp}
                      onChange={e => setMinExp(parseInt(e.target.value, 10) || 0)}
                      title="Min Experience (Years)"
                      placeholder="Min Exp (Yrs)"
                      style={{
                        width: '50%',
                        height: '42px',
                        padding: '0 14px',
                        borderRadius: '12px',
                        border: '1px solid var(--colors-hairline)',
                        backgroundColor: 'var(--colors-field)',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Skills */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '6px' }}>
                  Required Competencies & Skills (comma-separated) *
                </label>
                <input
                  type="text"
                  required
                  value={requiredSkillsStr}
                  onChange={e => setRequiredSkillsStr(e.target.value)}
                  placeholder="e.g. Spine Mobilization, Differential Diagnosis, Patient Counselling"
                  style={{
                    width: '100%',
                    height: '42px',
                    padding: '0 14px',
                    borderRadius: '12px',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: 'var(--colors-field)',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* AI Job Description (JD) Generator */}
              <div style={{
                backgroundColor: '#F8FBFF',
                border: '1px solid #D0E2FF',
                borderRadius: '14px',
                padding: '14px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '10px', flexWrap: 'wrap' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)' }}>
                      Job Description (JD)
                    </label>
                    {jdEngineNotice && (
                      <span style={{ fontSize: '11px', color: '#198038', fontWeight: 500 }}>{jdEngineNotice}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateJd}
                    disabled={isGeneratingJd}
                    style={{
                      backgroundColor: '#0F62FE',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: 'var(--rounded-full)',
                      padding: '6px 14px',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: isGeneratingJd ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    {isGeneratingJd ? (
                      <>
                        <RefreshCw size={13} className="spin-animate" />
                        <span>Writing JD...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} />
                        <span>Write JD with AI</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={jobDescription}
                  onChange={e => setJobDescription(e.target.value)}
                  placeholder="Enter Job Title above and click 'Write JD with AI' to automatically generate a full job description & required skills, or type manually..."
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: '#FFFFFF',
                    fontSize: '13px',
                    lineHeight: 1.5,
                    outline: 'none',
                    boxSizing: 'border-box',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)', marginBottom: '6px' }}>
                  Application Closing Date
                </label>
                <input
                  type="date"
                  value={closingDate}
                  onChange={e => setClosingDate(e.target.value)}
                  style={{
                    width: '100%',
                    height: '42px',
                    padding: '0 14px',
                    borderRadius: '12px',
                    border: '1px solid var(--colors-hairline)',
                    backgroundColor: 'var(--colors-field)',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Footer Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px', paddingTop: '16px', borderTop: '1px solid var(--colors-hairline)' }}>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  style={{
                    backgroundColor: 'transparent',
                    border: '1px solid var(--colors-hairline)',
                    color: 'var(--colors-ink)',
                    borderRadius: 'var(--rounded-full)',
                    height: '40px',
                    padding: '0 20px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{
                    backgroundColor: 'var(--colors-accent)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 'var(--rounded-full)',
                    height: '40px',
                    padding: '0 24px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: isSubmitting ? 'not-allowed' : 'pointer'
                  }}
                >
                  {isSubmitting ? 'Saving to Database...' : 'Save & Publish Vacancy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal: Configure Rubric */}
      {selectedVacancyForRubric && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 100,
          backdropFilter: 'blur(3px)',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: 'var(--colors-canvas)',
            width: '100%',
            maxWidth: '560px',
            borderRadius: '24px',
            border: '1px solid var(--colors-hairline)',
            boxShadow: '0 24px 48px rgba(0, 0, 0, 0.12)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}>
            {/* Header */}
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '24px 28px',
              borderBottom: '1px solid var(--colors-hairline)'
            }}>
              <div>
                <div style={{ fontSize: '12px', color: 'var(--colors-accent)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {selectedVacancyForRubric.id} Scoring Weightage
                </div>
                <h2 style={{ fontSize: '20px', fontWeight: 650, color: 'var(--colors-ink)', margin: '4px 0 0' }}>
                  {selectedVacancyForRubric.title}
                </h2>
              </div>
              <button 
                onClick={() => setSelectedVacancyForRubric(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--colors-text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Rubric Sliders / Inputs */}
            <div style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <p style={{ fontSize: '13px', color: 'var(--colors-text-muted)', margin: 0 }}>
                Adjust the scoring weights applied during AI screening and interview assessments. The total allocation must equal exactly 100%.
              </p>

              {rubricError && (
                <div style={{ padding: '12px 16px', backgroundColor: '#FFF1F1', color: '#DA1E28', borderRadius: '12px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={16} />
                  <span>{rubricError}</span>
                </div>
              )}

              {/* Progress Distribution Bar */}
              <div style={{ height: '10px', borderRadius: '5px', overflow: 'hidden', display: 'flex', backgroundColor: '#eee' }}>
                <div style={{ width: `${rubricResume}%`, backgroundColor: '#0066ff' }} title={`Resume Match: ${rubricResume}%`} />
                <div style={{ width: `${rubricTechnical}%`, backgroundColor: '#0043ce' }} title={`Technical: ${rubricTechnical}%`} />
                <div style={{ width: `${rubricProblem}%`, backgroundColor: '#198038' }} title={`Problem Solving: ${rubricProblem}%`} />
                <div style={{ width: `${rubricCommunication}%`, backgroundColor: '#f1c21b' }} title={`Communication: ${rubricCommunication}%`} />
                <div style={{ width: `${rubricCultural}%`, backgroundColor: '#a56eff' }} title={`Cultural Fit: ${rubricCultural}%`} />
              </div>

              {/* Weight Items */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)' }}>Resume Match</div>
                    <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)' }}>Keyword extraction & years of relevant experience</div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={rubricResume}
                    onChange={e => setRubricResume(parseInt(e.target.value, 10) || 0)}
                    style={{ width: '70px', height: '36px', textAlign: 'center', borderRadius: '8px', border: '1px solid var(--colors-hairline)', fontWeight: 600 }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)' }}>Technical / Clinical Knowledge</div>
                    <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)' }}>Role-specific clinical competencies & skills</div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={rubricTechnical}
                    onChange={e => setRubricTechnical(parseInt(e.target.value, 10) || 0)}
                    style={{ width: '70px', height: '36px', textAlign: 'center', borderRadius: '8px', border: '1px solid var(--colors-hairline)', fontWeight: 600 }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)' }}>Problem Solving & Patient Care</div>
                    <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)' }}>Handling complex clinical presentations & escalations</div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={rubricProblem}
                    onChange={e => setRubricProblem(parseInt(e.target.value, 10) || 0)}
                    style={{ width: '70px', height: '36px', textAlign: 'center', borderRadius: '8px', border: '1px solid var(--colors-hairline)', fontWeight: 600 }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)' }}>Communication & Empathy</div>
                    <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)' }}>Patient interaction & bilingual delivery</div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={rubricCommunication}
                    onChange={e => setRubricCommunication(parseInt(e.target.value, 10) || 0)}
                    style={{ width: '70px', height: '36px', textAlign: 'center', borderRadius: '8px', border: '1px solid var(--colors-hairline)', fontWeight: 600 }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--colors-ink)' }}>Cultural Fit & Teamwork</div>
                    <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)' }}>Alignment with clinic ethics and SOP compliance</div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={rubricCultural}
                    onChange={e => setRubricCultural(parseInt(e.target.value, 10) || 0)}
                    style={{ width: '70px', height: '36px', textAlign: 'center', borderRadius: '8px', border: '1px solid var(--colors-hairline)', fontWeight: 600 }}
                  />
                </div>
              </div>

              {/* Total Summary */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 16px',
                backgroundColor: rubricTotal === 100 ? '#DEFBE6' : '#FFF1F1',
                borderRadius: '12px',
                fontSize: '13px',
                fontWeight: 650,
                color: rubricTotal === 100 ? '#198038' : '#DA1E28'
              }}>
                <span>Total Weight Allocation:</span>
                <span>{rubricTotal}% {rubricTotal === 100 ? '✓ (Valid)' : '✗ (Must equal 100%)'}</span>
              </div>

              {/* Footer Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '16px', borderTop: '1px solid var(--colors-hairline)' }}>
                <button
                  onClick={() => setSelectedVacancyForRubric(null)}
                  style={{
                    backgroundColor: 'transparent',
                    border: '1px solid var(--colors-hairline)',
                    color: 'var(--colors-ink)',
                    borderRadius: 'var(--rounded-full)',
                    height: '40px',
                    padding: '0 20px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveRubric}
                  disabled={isSavingRubric || rubricTotal !== 100}
                  style={{
                    backgroundColor: rubricTotal === 100 ? 'var(--colors-accent)' : '#adadad',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 'var(--rounded-full)',
                    height: '40px',
                    padding: '0 24px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: (isSavingRubric || rubricTotal !== 100) ? 'not-allowed' : 'pointer'
                  }}
                >
                  {isSavingRubric ? 'Saving to Database...' : 'Save Scoring Weights'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* 3. Modal: View & Copy Job Description */}
      {viewingJdVacancy && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.45)',
          backdropFilter: 'blur(4px)',
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px'
        }}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            maxWidth: '680px',
            width: '100%',
            maxHeight: '85vh',
            overflowY: 'auto',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.16)',
            padding: '28px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--colors-hairline)', paddingBottom: '14px', marginBottom: '18px' }}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--colors-accent)', textTransform: 'uppercase' }}>
                  {viewingJdVacancy.department} · {viewingJdVacancy.location}
                </div>
                <h2 style={{ fontSize: '22px', fontWeight: 700, color: 'var(--colors-ink)', margin: '4px 0 0' }}>
                  {viewingJdVacancy.title}
                </h2>
              </div>
              <button
                onClick={() => {
                  setViewingJdVacancy(null);
                  setCopiedJd(false);
                }}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--colors-text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{
              whiteSpace: 'pre-wrap',
              fontSize: '14px',
              lineHeight: 1.65,
              color: 'var(--colors-ink)',
              backgroundColor: '#F8F9FA',
              border: '1px solid var(--colors-hairline)',
              borderRadius: '12px',
              padding: '18px',
              marginBottom: '18px'
            }}>
              {viewingJdVacancy.jobDescription}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(viewingJdVacancy.jobDescription || '');
                  setCopiedJd(true);
                  setTimeout(() => setCopiedJd(false), 2000);
                }}
                style={{
                  backgroundColor: '#EDF5FF',
                  border: '1px solid #D0E2FF',
                  color: '#0043CE',
                  borderRadius: 'var(--rounded-full)',
                  height: '38px',
                  padding: '0 16px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                {copiedJd ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedJd ? 'Copied JD!' : 'Copy Job Description'}</span>
              </button>
              <button
                onClick={() => {
                  setViewingJdVacancy(null);
                  setCopiedJd(false);
                }}
                style={{
                  backgroundColor: 'var(--colors-accent)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 'var(--rounded-full)',
                  height: '38px',
                  padding: '0 20px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
