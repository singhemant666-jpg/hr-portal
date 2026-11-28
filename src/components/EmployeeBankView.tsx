import React, { useState, useMemo, useRef } from 'react';
import { EmployeeBankRecord, Language, UserRole } from '../types';
import { mpcRoles } from '../mockData';
import { api } from '../api/client';
import { 
  Users, 
  Search, 
  Filter, 
  MessageSquare, 
  Phone, 
  Mail, 
  Star, 
  CheckCircle2, 
  Clock, 
  Plus, 
  RotateCcw, 
  Download, 
  UserCheck, 
  Building2, 
  X, 
  AlertCircle,
  FileSpreadsheet,
  Send,
  Calendar,
  Briefcase,
  UploadCloud,
  FileText,
  Trash2
} from 'lucide-react';

interface EmployeeBankViewProps {
  records: EmployeeBankRecord[];
  onRefresh: () => void;
  language: Language;
  currentRole: UserRole;
  onSelectCandidate?: (candidateId: string) => void;
}

export const EmployeeBankView: React.FC<EmployeeBankViewProps> = ({
  records,
  onRefresh,
  language,
  currentRole
}) => {
  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [positionFilter, setPositionFilter] = useState('All');
  const [rehireFilter, setRehireFilter] = useState('All');
  const [recordTypeFilter, setRecordTypeFilter] = useState('All');
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [reachOutRecord, setReachOutRecord] = useState<EmployeeBankRecord | null>(null);
  const [reachOutChannel, setReachOutChannel] = useState<'whatsapp' | 'email' | 'phone'>('whatsapp');
  const [reachOutTemplate, setReachOutTemplate] = useState('opening');
  const [reachOutCustomNote, setReachOutCustomNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  // Add Form state
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPosition, setFormPosition] = useState('Treating Physiotherapist');
  const [formCustomPosition, setFormCustomPosition] = useState('');
  const [formDepartment, setFormDepartment] = useState('Physiotherapy & Rehabilitation');
  const [formRecordType, setFormRecordType] = useState<string>('Old Employee');
  const [formPreviousCompany, setFormPreviousCompany] = useState('');
  const [formDateOfJoining, setFormDateOfJoining] = useState('');
  const [formLastWorkingDay, setFormLastWorkingDay] = useState('');
  const [formExperience, setFormExperience] = useState<number | string>(2.5);
  const [formLastSalary, setFormLastSalary] = useState('');
  const [formReason, setFormReason] = useState('Better Career Opportunity');
  const [formRating, setFormRating] = useState<number>(5);
  const [formRehire, setFormRehire] = useState<EmployeeBankRecord['rehireEligible']>('Eligible');
  const [formSkills, setFormSkills] = useState('Spine Rehab, Manual Therapy, Patient Communication');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Resume upload state
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeFileName, setResumeFileName] = useState('');
  const [resumeFileSize, setResumeFileSize] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Extract unique departments & positions from records + defaults
  const departments = useMemo(() => {
    const set = new Set<string>([
      'Physiotherapy & Rehabilitation',
      'Clinical Medicine & Pain Management',
      'Clinic Operations & Administration',
      'Front Desk & Patient Relations',
      'Diagnostics & Imaging'
    ]);
    records.forEach(r => { if (r.department) set.add(r.department); });
    return Array.from(set);
  }, [records]);

  const positions = useMemo(() => {
    const set = new Set<string>(mpcRoles);
    records.forEach(r => { if (r.position) set.add(r.position); });
    return Array.from(set);
  }, [records]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      // Search
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchesName = r.name.toLowerCase().includes(q);
        const matchesPos = r.position.toLowerCase().includes(q);
        const matchesPhone = r.phone?.toLowerCase().includes(q);
        const matchesEmail = r.email?.toLowerCase().includes(q);
        const matchesSkills = r.skills?.some(s => s.toLowerCase().includes(q));
        const matchesCompany = r.previousCompany?.toLowerCase().includes(q);
        const matchesNotes = r.notes?.toLowerCase().includes(q);
        if (!matchesName && !matchesPos && !matchesPhone && !matchesEmail && !matchesSkills && !matchesCompany && !matchesNotes) {
          return false;
        }
      }

      // Department
      if (departmentFilter !== 'All' && r.department !== departmentFilter) {
        return false;
      }

      // Position
      if (positionFilter !== 'All' && r.position !== positionFilter) {
        return false;
      }

      // Rehire
      if (rehireFilter !== 'All' && r.rehireEligible !== rehireFilter) {
        return false;
      }

      // Record type
      if (recordTypeFilter !== 'All' && r.recordType !== recordTypeFilter) {
        return false;
      }

      // Min rating
      if (minRatingFilter > 0 && (r.performanceRating || 0) < minRatingFilter) {
        return false;
      }

      return true;
    });
  }, [records, searchTerm, departmentFilter, positionFilter, rehireFilter, recordTypeFilter, minRatingFilter]);

  // Metrics
  const totalTalent = records.length;
  const rehireEligibleCount = records.filter(r => r.rehireEligible === 'Eligible' || r.rehireEligible === 'Recommended').length;
  const clinicalStaffCount = records.filter(r => 
    r.department?.includes('Physio') || 
    r.department?.includes('Clinical') || 
    r.position?.toLowerCase().includes('physio') || 
    r.position?.toLowerCase().includes('doctor')
  ).length;
  const totalContacted = records.reduce((acc, curr) => acc + (curr.contactCount || 0), 0);

  // File selection handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setResumeFile(file);
      setResumeFileName(file.name);
      setResumeFileSize((file.size / 1024 / 1024).toFixed(2) + ' MB');
    }
  };

  const handleRemoveResume = () => {
    setResumeFile(null);
    setResumeFileName('');
    setResumeFileSize('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Handle Add Record Submit
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const finalPos = formPosition === 'Other' ? formCustomPosition.trim() : formPosition;
    if (!formName.trim() || !finalPos) {
      setFormError('Name and Position are required fields.');
      return;
    }

    try {
      setIsSubmitting(true);

      let uploadedResumeUrl: string | undefined = undefined;
      let finalResumeFileName = resumeFileName;
      let finalResumeFileSize = resumeFileSize;

      if (resumeFile) {
        try {
          const uploadRes = await api.uploadResume(resumeFile);
          if (uploadRes && uploadRes.fileUrl) {
            uploadedResumeUrl = uploadRes.fileUrl;
            if (uploadRes.filename) finalResumeFileName = uploadRes.filename;
          }
        } catch (uploadErr: any) {
          console.warn('[EmployeeBank] Resume upload warning:', uploadErr);
        }
      }

      await api.createEmployeeBankRecord({
        name: formName.trim(),
        phone: formPhone.trim(),
        email: formEmail.trim(),
        position: finalPos,
        department: formDepartment,
        recordType: formRecordType,
        previousCompany: formPreviousCompany.trim() || undefined,
        dateOfJoining: formDateOfJoining || undefined,
        lastWorkingDay: formLastWorkingDay || undefined,
        yearsOfExperience: Number(formExperience) || 0,
        lastDrawnSalary: formLastSalary || undefined,
        reasonForLeaving: formReason || undefined,
        performanceRating: formRating,
        rehireEligible: formRehire,
        skills: formSkills.split(',').map(s => s.trim()).filter(Boolean),
        notes: formNotes || undefined,
        resumeFileName: finalResumeFileName || undefined,
        resumeUrl: uploadedResumeUrl || (finalResumeFileName ? `/uploads/${finalResumeFileName}` : undefined),
        resumeFileSize: finalResumeFileSize || undefined
      });

      setIsAddModalOpen(false);
      // Reset form
      setFormName('');
      setFormPhone('');
      setFormEmail('');
      setFormCustomPosition('');
      setFormPreviousCompany('');
      setFormNotes('');
      setResumeFile(null);
      setResumeFileName('');
      setResumeFileSize('');
      if (fileInputRef.current) fileInputRef.current.value = '';

      onRefresh();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save employee record');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Compose WhatsApp Message
  const getOutreachText = (rec: EmployeeBankRecord, template: string) => {
    const cleanPhone = (rec.phone || '').replace(/[^0-9]/g, '');
    const isIndia = cleanPhone.startsWith('91') || cleanPhone.length === 10;
    const finalPhone = isIndia && !cleanPhone.startsWith('91') ? `91${cleanPhone}` : cleanPhone;

    let text = '';
    if (template === 'opening') {
      text = `Hello ${rec.name}, Greetings from My Pain Clinic Global (Bandra Clinic, Mumbai). We have an active opening for a ${rec.position} role. Remembering your excellent experience, we would love to know if you'd be open to exploring this opportunity. Could we schedule a brief 10-minute catch-up? Regards, HR Team.`;
    } else if (template === 'senior') {
      text = `Dear ${rec.name}, Hope you are doing well! My Pain Clinic Global is expanding its clinical team at Bandra. Given your strong background as ${rec.position}, we are looking for experienced practitioners for an advanced role. Let us know when convenient to speak. Best, Sunita Rao (HR Director).`;
    } else {
      text = `Hi ${rec.name}, Just checking in from MPC Global (Bandra Clinic). We are updating our talent network for upcoming clinic projects in Mumbai. Hope all is well with you! Regards.`;
    }

    return { text, phone: finalPhone };
  };

  // Execute reach out
  const handleExecuteReachOut = async () => {
    if (!reachOutRecord) return;
    const { text, phone } = getOutreachText(reachOutRecord, reachOutTemplate);

    try {
      await api.reachOutEmployeeBank(
        reachOutRecord.id, 
        reachOutChannel, 
        `Outreach via ${reachOutChannel.toUpperCase()}: ${reachOutTemplate}. ${reachOutCustomNote ? 'Note: ' + reachOutCustomNote : ''}`
      );
      
      if (reachOutChannel === 'whatsapp') {
        const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
      } else if (reachOutChannel === 'email') {
        const mailUrl = `mailto:${reachOutRecord.email}?subject=${encodeURIComponent(`Career Opportunity at My Pain Clinic Global - ${reachOutRecord.position}`)}&body=${encodeURIComponent(text)}`;
        window.location.href = mailUrl;
      } else if (reachOutChannel === 'phone') {
        window.location.href = `tel:${reachOutRecord.phone}`;
      }

      setReachOutRecord(null);
      setReachOutCustomNote('');
      onRefresh();
    } catch (err: any) {
      alert('Error recording reach-out: ' + err.message);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (filteredRecords.length === 0) {
      alert('No records available to export.');
      return;
    }

    const headers = [
      'ID',
      'Name',
      'Position',
      'Department',
      'Record Type',
      'Previous Company',
      'Phone',
      'Email',
      'Rehire Status',
      'Rating',
      'Experience (Yrs)',
      'Reason For Leaving',
      'Skills',
      'Resume File',
      'Times Contacted',
      'Last Contacted'
    ];

    const rows = filteredRecords.map(r => [
      `"${r.id}"`,
      `"${r.name}"`,
      `"${r.position}"`,
      `"${r.department}"`,
      `"${r.recordType}"`,
      `"${r.previousCompany || ''}"`,
      `"${r.phone}"`,
      `"${r.email}"`,
      `"${r.rehireEligible}"`,
      r.performanceRating || '',
      r.yearsOfExperience || '',
      `"${(r.reasonForLeaving || '').replace(/"/g, '""')}"`,
      `"${(r.skills || []).join('; ')}"`,
      `"${r.resumeFileName || ''}"`,
      r.contactCount || 0,
      `"${r.lastContactedDate || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `MPC_Global_Employee_Bank_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* 1. Header & Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '13px', color: 'var(--cds-primary)', letterSpacing: '0.16px', marginBottom: '6px' }}>
            Employee Database & Talent Bank · My Pain Clinic Global
          </div>
          <h1 style={{ fontSize: '36px', fontWeight: 300, color: 'var(--cds-ink)', margin: 0, letterSpacing: '-0.02em' }}>
            Old Employee Data Bank
          </h1>
          <p style={{ fontSize: '15px', color: 'var(--cds-ink-muted)', marginTop: '8px', maxWidth: '800px', lineHeight: 1.5 }}>
            Central repository of past employee records, external talent profiles, and archived CVs. Search by department, skills, or experience, review attached resumes, and instantly connect via WhatsApp, Email, or Phone.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={handleExportCSV}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '40px', padding: '0 16px' }}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '40px', padding: '0 18px' }}
          >
            <Plus size={16} />
            <span>+ Add Employee Record</span>
          </button>
        </div>
      </div>

      {/* 2. Top Metric KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' }}>
        <div className="carbon-card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '8px' }}>
            Total Employee Records
          </div>
          <div style={{ fontSize: '36px', fontWeight: 300, color: 'var(--cds-ink)', lineHeight: 1 }}>
            {totalTalent}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '12px' }}>
            Saved employees & talent bank records
          </div>
        </div>

        <div className="carbon-card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '8px' }}>
            Rehire & Reach-Out Ready
          </div>
          <div style={{ fontSize: '36px', fontWeight: 300, color: 'var(--cds-semantic-success)', lineHeight: 1 }}>
            {rehireEligibleCount}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--cds-semantic-success)', marginTop: '12px' }}>
            Verified clean exit clearance & handover
          </div>
        </div>

        <div className="carbon-card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '8px' }}>
            Clinical & Physio Practitioners
          </div>
          <div style={{ fontSize: '36px', fontWeight: 300, color: 'var(--cds-primary)', lineHeight: 1 }}>
            {clinicalStaffCount}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '12px' }}>
            Ready for fast-track clinic deployment
          </div>
        </div>

        <div className="carbon-card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '8px' }}>
            Outreach Sessions Conducted
          </div>
          <div style={{ fontSize: '36px', fontWeight: 300, color: 'var(--cds-ink)', lineHeight: 1 }}>
            {totalContacted}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '12px' }}>
            WhatsApp / Email re-engagement calls
          </div>
        </div>
      </div>

      {/* 3. Comprehensive Filter Toolbar */}
      <div className="carbon-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Search Bar */}
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--cds-ink-muted)' }} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search employee bank by Name, Position, Skills (e.g. Spine, Manual Therapy), Company, Phone..."
              className="form-input"
              style={{ paddingLeft: '40px', height: '42px', fontSize: '14px' }}
            />
          </div>

          {(searchTerm || departmentFilter !== 'All' || positionFilter !== 'All' || rehireFilter !== 'All' || recordTypeFilter !== 'All' || minRatingFilter > 0) && (
            <button
              onClick={() => {
                setSearchTerm('');
                setDepartmentFilter('All');
                setPositionFilter('All');
                setRehireFilter('All');
                setRecordTypeFilter('All');
                setMinRatingFilter(0);
              }}
              style={{
                backgroundColor: 'transparent',
                border: '1px solid var(--cds-hairline)',
                borderRadius: 'var(--rounded-md)',
                padding: '0 14px',
                height: '42px',
                fontSize: '13px',
                color: 'var(--cds-ink-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <RotateCcw size={14} />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Filter Dropdowns Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px' }}>
          {/* Department Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              DEPARTMENT
            </label>
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">All Departments</option>
              {departments.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Position Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              DESIGNATION / ROLE
            </label>
            <select
              value={positionFilter}
              onChange={(e) => setPositionFilter(e.target.value)}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">All Roles</option>
              {positions.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* Rehire Eligibility Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              REHIRE ELIGIBILITY
            </label>
            <select
              value={rehireFilter}
              onChange={(e) => setRehireFilter(e.target.value)}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">All Rehire Statuses</option>
              <option value="Eligible">Eligible for Rehire</option>
              <option value="Recommended">Recommended (Top Tier)</option>
              <option value="Under Review">Under Review</option>
              <option value="Do Not Rehire">Do Not Rehire</option>
            </select>
          </div>

          {/* Record Type Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              RECORD TYPE
            </label>
            <select
              value={recordTypeFilter}
              onChange={(e) => setRecordTypeFilter(e.target.value)}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">All Types</option>
              <option value="Old Employee">Old Employee (Previous Staff)</option>
              <option value="External Database">External Employee Database</option>
              <option value="Past Candidate">Past Candidate / Talent Bank</option>
              <option value="Contractual">Contractual / Specialist</option>
            </select>
          </div>

          {/* Minimum Rating */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              MINIMUM PERFORMANCE
            </label>
            <select
              value={minRatingFilter}
              onChange={(e) => setMinRatingFilter(Number(e.target.value))}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value={0}>Any Performance</option>
              <option value={5}>★★★★★ (5 Stars Only)</option>
              <option value={4}>★★★★☆ (4+ Stars)</option>
              <option value={3}>★★★☆☆ (3+ Stars)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Results List / Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '14px', color: 'var(--cds-ink-muted)' }}>
            Showing <strong>{filteredRecords.length}</strong> of <strong>{records.length}</strong> employee records
          </div>
          {syncStatus && (
            <span style={{ fontSize: '12px', color: 'var(--cds-semantic-success)' }}>
              {syncStatus}
            </span>
          )}
        </div>

        {filteredRecords.length === 0 ? (
          <div className="carbon-card" style={{ padding: '60px 24px', textAlign: 'center' }}>
            <Users size={48} color="var(--cds-ink-muted)" style={{ margin: '0 auto 16px', opacity: 0.4 }} />
            <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)', marginBottom: '8px' }}>
              No Employee Records Match Current Filters
            </h3>
            <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', maxWidth: '480px', margin: '0 auto 20px' }}>
              {records.length === 0 
                ? 'Your employee data bank is currently empty. Add an old employee record with their details and resume to populate this bank.'
                : 'Try adjusting your search query, department, or rehire status filters.'}
            </p>
            {records.length === 0 && (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="btn btn-primary"
                style={{ margin: '0 auto' }}
              >
                <Plus size={16} />
                <span>+ Add First Employee Record</span>
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '16px' }}>
            {filteredRecords.map((r) => {
              const isEligible = r.rehireEligible === 'Eligible' || r.rehireEligible === 'Recommended';
              const resumeHref = r.resumeUrl || (r.resumeFileName ? `/uploads/${r.resumeFileName}` : null);

              return (
                <div 
                  key={r.id} 
                  className="carbon-card" 
                  style={{ 
                    padding: '24px', 
                    display: 'flex', 
                    flexDirection: 'column', 
                    justifyContent: 'space-between',
                    borderLeft: isEligible ? '4px solid var(--cds-semantic-success)' : '4px solid var(--cds-hairline)'
                  }}
                >
                  <div>
                    {/* Header: Name, Position, Rehire pill */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <h3 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--cds-ink)', margin: 0 }}>
                            {r.name}
                          </h3>
                          <span style={{ fontSize: '11px', color: 'var(--cds-ink-muted)', backgroundColor: 'var(--cds-hairline-soft)', padding: '2px 6px', borderRadius: '4px' }}>
                            {r.id}
                          </span>
                        </div>
                        <div style={{ fontSize: '14px', color: 'var(--cds-primary)', fontWeight: 500, marginTop: '2px' }}>
                          {r.position}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>{r.department}</span>
                          {r.previousCompany && (
                            <>
                              <span>•</span>
                              <span style={{ color: 'var(--cds-ink)', fontWeight: 500 }}>{r.previousCompany}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Rehire Badge */}
                      <span className={`badge ${
                        r.rehireEligible === 'Recommended' ? 'badge-blue' :
                        r.rehireEligible === 'Eligible' ? 'badge-green' :
                        r.rehireEligible === 'Under Review' ? 'badge-amber' : 'badge-red'
                      }`} style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                        {r.rehireEligible}
                      </span>
                    </div>

                    {/* Performance Rating Stars & Tenure */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', margin: '12px 0', padding: '10px 14px', backgroundColor: 'var(--cds-hairline-soft)', borderRadius: 'var(--rounded-md)', fontSize: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ color: 'var(--cds-ink-muted)' }}>Rating:</span>
                        <div style={{ display: 'flex', color: '#F1C21B' }}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star 
                              key={star} 
                              size={13} 
                              fill={(r.performanceRating || 4) >= star ? '#F1C21B' : 'transparent'} 
                              stroke={(r.performanceRating || 4) >= star ? '#F1C21B' : 'var(--cds-ink-muted)'} 
                            />
                          ))}
                        </div>
                      </div>

                      {r.yearsOfExperience !== undefined && (
                        <div>
                          <span style={{ color: 'var(--cds-ink-muted)' }}>Experience: </span>
                          <strong style={{ color: 'var(--cds-ink)' }}>{r.yearsOfExperience} yrs</strong>
                        </div>
                      )}

                      <div>
                        <span style={{ color: 'var(--cds-ink-muted)' }}>Type: </span>
                        <strong style={{ color: 'var(--cds-ink)' }}>{r.recordType}</strong>
                      </div>
                    </div>

                    {/* Contact Details */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', margin: '12px 0' }}>
                      {r.phone && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--cds-ink)' }}>
                          <Phone size={13} color="var(--cds-ink-muted)" />
                          <span>{r.phone}</span>
                        </div>
                      )}
                      {r.email && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--cds-ink)' }}>
                          <Mail size={13} color="var(--cds-ink-muted)" />
                          <span style={{ wordBreak: 'break-all' }}>{r.email}</span>
                        </div>
                      )}
                    </div>

                    {/* Resume Download / View Button if available */}
                    {resumeHref && (
                      <div style={{ margin: '10px 0' }}>
                        <a 
                          href={resumeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: 'var(--cds-primary)',
                            backgroundColor: '#EDF5FF',
                            border: '1px solid #D0E2FF',
                            padding: '6px 12px',
                            borderRadius: 'var(--rounded-md)',
                            textDecoration: 'none'
                          }}
                        >
                          <FileText size={14} />
                          <span>View / Download Resume {r.resumeFileSize ? `(${r.resumeFileSize})` : ''}</span>
                        </a>
                      </div>
                    )}

                    {/* Reason for Leaving & Handover */}
                    {r.reasonForLeaving && (
                      <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginBottom: '10px', lineHeight: 1.4, backgroundColor: '#FFFFFF', padding: '8px 12px', border: '1px solid var(--cds-hairline)', borderRadius: 'var(--rounded-sm)' }}>
                        <strong style={{ color: 'var(--cds-ink)' }}>Record Notes: </strong>
                        {r.reasonForLeaving}
                      </div>
                    )}

                    {/* Skills Tags */}
                    {r.skills && r.skills.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '16px' }}>
                        {r.skills.map((s, idx) => (
                          <span 
                            key={idx} 
                            onClick={() => setSearchTerm(s)}
                            style={{ 
                              fontSize: '11px', 
                              backgroundColor: '#EDF5FF', 
                              color: 'var(--cds-primary)', 
                              padding: '2px 8px', 
                              borderRadius: '4px',
                              cursor: 'pointer'
                            }}
                            title="Click to filter by skill"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Notes & Last Contact Info */}
                    {r.lastContactedDate && (
                      <div style={{ fontSize: '11px', color: 'var(--cds-semantic-success)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={13} />
                        <span>Last reached out: {r.lastContactedDate} (Contacted {r.contactCount}x)</span>
                      </div>
                    )}
                  </div>

                  {/* Reach Out Action Buttons */}
                  <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid var(--cds-hairline)', paddingTop: '16px', marginTop: '12px' }}>
                    <button
                      onClick={() => {
                        setReachOutRecord(r);
                        setReachOutChannel('whatsapp');
                      }}
                      className="btn"
                      style={{ 
                        flex: 1, 
                        height: '36px', 
                        fontSize: '12px', 
                        backgroundColor: '#DEFBE6', 
                        color: '#198038', 
                        border: '1px solid #A7F0BA',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        cursor: 'pointer'
                      }}
                    >
                      <MessageSquare size={14} />
                      <span>WhatsApp Reach Out</span>
                    </button>

                    <button
                      onClick={() => {
                        setReachOutRecord(r);
                        setReachOutChannel('email');
                      }}
                      className="btn btn-secondary"
                      style={{ 
                        height: '36px', 
                        padding: '0 12px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        gap: '4px',
                        fontSize: '12px'
                      }}
                      title="Send Email"
                    >
                      <Mail size={14} />
                    </button>

                    <button
                      onClick={() => {
                        setReachOutRecord(r);
                        setReachOutChannel('phone');
                      }}
                      className="btn btn-secondary"
                      style={{ 
                        height: '36px', 
                        padding: '0 12px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        gap: '4px',
                        fontSize: '12px'
                      }}
                      title="Direct Phone Call"
                    >
                      <Phone size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Modal: Add Employee Record */}
      {isAddModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '800px', maxHeight: '92vh', overflowY: 'auto', padding: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '16px', marginBottom: '20px' }}>
              <div>
                <div style={{ fontSize: '13px', color: 'var(--cds-primary)' }}>Employee Database · MPC Global</div>
                <h2 style={{ fontSize: '22px', fontWeight: 300, color: 'var(--cds-ink)', margin: 0 }}>
                  Add Old Employee Record to Database
                </h2>
              </div>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--cds-ink-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            {formError && (
              <div style={{ backgroundColor: 'var(--cds-semantic-error-light)', borderLeft: '4px solid var(--cds-semantic-error)', padding: '12px', fontSize: '13px', color: 'var(--cds-semantic-error)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Dr. Rajesh Sharma"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Position / Role *
                  </label>
                  <select
                    value={formPosition}
                    onChange={(e) => {
                      setFormPosition(e.target.value);
                      if (e.target.value !== 'Other') setFormCustomPosition('');
                    }}
                    className="form-select"
                  >
                    {mpcRoles.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>

                  {formPosition === 'Other' && (
                    <div style={{ marginTop: '8px' }}>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={formCustomPosition}
                        onChange={(e) => setFormCustomPosition(e.target.value)}
                        placeholder="Specify custom designation"
                        className="form-input"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Mobile Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+91 98200 12345"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Department
                  </label>
                  <select
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    className="form-select"
                  >
                    {departments.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Record Type
                  </label>
                  <select
                    value={formRecordType}
                    onChange={(e) => setFormRecordType(e.target.value)}
                    className="form-select"
                  >
                    <option value="Old Employee">Old Employee (Previous Staff)</option>
                    <option value="External Database">External Employee Database</option>
                    <option value="Past Candidate">Past Candidate / Talent Bank</option>
                    <option value="Contractual">Contractual / Visiting Specialist</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Previous Employer / Organization
                  </label>
                  <input
                    type="text"
                    value={formPreviousCompany}
                    onChange={(e) => setFormPreviousCompany(e.target.value)}
                    placeholder="e.g. MPC Global Bandra / Apollo / Fortis"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Total Clinical Experience (Years)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={formExperience}
                    onChange={(e) => setFormExperience(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Date of Joining
                  </label>
                  <input
                    type="date"
                    value={formDateOfJoining}
                    onChange={(e) => setFormDateOfJoining(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Last Working Day (LWD)
                  </label>
                  <input
                    type="date"
                    value={formLastWorkingDay}
                    onChange={(e) => setFormLastWorkingDay(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Last Drawn Salary (₹/month)
                  </label>
                  <input
                    type="text"
                    value={formLastSalary}
                    onChange={(e) => setFormLastSalary(e.target.value)}
                    placeholder="e.g. 55000"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Performance Rating (1-5 Stars)
                  </label>
                  <select
                    value={formRating}
                    onChange={(e) => setFormRating(Number(e.target.value))}
                    className="form-select"
                  >
                    <option value={5}>★★★★★ (5 Stars - Top Performer)</option>
                    <option value={4}>★★★★☆ (4 Stars - Strong Contributor)</option>
                    <option value={3}>★★★☆☆ (3 Stars - Average)</option>
                    <option value={2}>★★☆☆☆ (2 Stars - Needs Improvement)</option>
                    <option value={1}>★☆☆☆☆ (1 Star - Poor)</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                  Rehire Eligibility
                </label>
                <select
                  value={formRehire}
                  onChange={(e) => setFormRehire(e.target.value as any)}
                  className="form-select"
                >
                  <option value="Eligible">Eligible for Rehire (Clean Exit / Positive Record)</option>
                  <option value="Recommended">Recommended (Priority Talent)</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Do Not Rehire">Do Not Rehire</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                  Skills & Specializations (Comma Separated)
                </label>
                <input
                  type="text"
                  value={formSkills}
                  onChange={(e) => setFormSkills(e.target.value)}
                  placeholder="e.g. Spine Mobilization, Chiropractic Decompression, Dry Needling, Sports Rehab"
                  className="form-input"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                  Reason for Leaving & Clinic Handover Notes
                </label>
                <textarea
                  rows={2}
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  placeholder="e.g. Relocated / Career upgrade; good relations and clean handover."
                  className="form-textarea"
                />
              </div>

              {/* Resume / CV Upload Section */}
              <div style={{ backgroundColor: '#F8F9FA', border: '1px dashed var(--cds-hairline-strong, #8D8D8D)', borderRadius: 'var(--rounded-md)', padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--cds-ink)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <UploadCloud size={16} color="var(--cds-primary)" />
                    <span>Upload Resume / CV (PDF, DOCX)</span>
                  </label>
                  {resumeFile && (
                    <button
                      type="button"
                      onClick={handleRemoveResume}
                      style={{ background: 'transparent', border: 'none', color: 'var(--cds-semantic-error)', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                {!resumeFile ? (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleFileChange}
                      style={{ fontSize: '13px', width: '100%' }}
                    />
                    <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
                      Attach candidate CV or previous portfolio to review anytime directly from the talent bank.
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: '#FFFFFF', padding: '10px 14px', borderRadius: 'var(--rounded-sm)', border: '1px solid var(--cds-hairline)' }}>
                    <FileText size={20} color="var(--cds-primary)" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--cds-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {resumeFileName}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>
                        {resumeFileSize} · Ready to save with profile
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <UserCheck size={16} />
                  <span>{isSubmitting ? 'Saving...' : 'Save to Employee Bank'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Modal: Quick Reach-Out Action Drawer */}
      {reachOutRecord && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '580px', padding: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '14px', marginBottom: '20px' }}>
              <div>
                <div style={{ fontSize: '12px', color: 'var(--cds-primary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Instant Talent Reach-Out
                </div>
                <h3 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--cds-ink)', margin: '4px 0 0' }}>
                  Contact {reachOutRecord.name}
                </h3>
                <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginTop: '2px' }}>
                  {reachOutRecord.position} · {reachOutRecord.phone || reachOutRecord.email}
                </div>
              </div>
              <button 
                onClick={() => setReachOutRecord(null)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--cds-ink-muted)' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Channel Selector */}
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                  Reach-Out Channel
                </label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setReachOutChannel('whatsapp')}
                    style={{
                      flex: 1,
                      height: '38px',
                      borderRadius: 'var(--rounded-md)',
                      border: reachOutChannel === 'whatsapp' ? '2px solid #198038' : '1px solid var(--cds-hairline)',
                      backgroundColor: reachOutChannel === 'whatsapp' ? '#DEFBE6' : '#FFFFFF',
                      color: reachOutChannel === 'whatsapp' ? '#198038' : 'var(--cds-ink)',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <MessageSquare size={15} />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReachOutChannel('email')}
                    style={{
                      flex: 1,
                      height: '38px',
                      borderRadius: 'var(--rounded-md)',
                      border: reachOutChannel === 'email' ? '2px solid var(--cds-primary)' : '1px solid var(--cds-hairline)',
                      backgroundColor: reachOutChannel === 'email' ? '#EDF5FF' : '#FFFFFF',
                      color: reachOutChannel === 'email' ? 'var(--cds-primary)' : 'var(--cds-ink)',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <Mail size={15} />
                    <span>Email</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReachOutChannel('phone')}
                    style={{
                      flex: 1,
                      height: '38px',
                      borderRadius: 'var(--rounded-md)',
                      border: reachOutChannel === 'phone' ? '2px solid var(--cds-ink)' : '1px solid var(--cds-hairline)',
                      backgroundColor: reachOutChannel === 'phone' ? 'var(--cds-hairline-soft)' : '#FFFFFF',
                      color: 'var(--cds-ink)',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <Phone size={15} />
                    <span>Direct Call</span>
                  </button>
                </div>
              </div>

              {/* Message Template */}
              {reachOutChannel !== 'phone' && (
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '6px' }}>
                    Select Message Template
                  </label>
                  <select
                    value={reachOutTemplate}
                    onChange={(e) => setReachOutTemplate(e.target.value)}
                    className="form-select"
                  >
                    <option value="opening">Direct Rehire Opening for {reachOutRecord.position}</option>
                    <option value="senior">Senior Clinical Position Upgrade / Expansion</option>
                    <option value="general">General Career Check-in & Inquiries</option>
                  </select>
                </div>
              )}

              {/* Live Preview of Message */}
              {reachOutChannel !== 'phone' && (
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '6px' }}>
                    Message Preview
                  </label>
                  <div style={{
                    backgroundColor: reachOutChannel === 'whatsapp' ? '#F6FFF8' : '#F4F7FB',
                    border: reachOutChannel === 'whatsapp' ? '1px solid #A7F0BA' : '1px solid var(--cds-hairline)',
                    borderRadius: 'var(--rounded-md)',
                    padding: '14px',
                    fontSize: '13px',
                    lineHeight: 1.6,
                    color: 'var(--cds-ink)',
                    whiteSpace: 'pre-wrap'
                  }}>
                    {getOutreachText(reachOutRecord, reachOutTemplate).text}
                  </div>
                </div>
              )}

              {/* Internal HR Audit Note */}
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                  Internal Reach-Out Note (Saved to Audit & Profile)
                </label>
                <input
                  type="text"
                  value={reachOutCustomNote}
                  onChange={(e) => setReachOutCustomNote(e.target.value)}
                  placeholder="e.g. Sent invite for Bandra Senior Physio vacancy; awaiting reply."
                  className="form-input"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setReachOutRecord(null)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteReachOut}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <Send size={15} />
                  <span>
                    {reachOutChannel === 'whatsapp' ? 'Open WhatsApp & Log' :
                     reachOutChannel === 'email' ? 'Compose Email & Log' : 'Initiate Call & Log'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
