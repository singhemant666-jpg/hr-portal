import React, { useState, useMemo, useRef } from 'react';
import { EmployeeBankRecord, Language, UserRole } from '../types';
import { mpcRoles } from '../mockData';
import { api } from '../api/client';
import { getRoleFormConfig } from '../utils/roleFormConfig';
import { SkillsAutocomplete } from './SuggestionInputs';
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
  Trash2,
  Sparkles,
  Loader2,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  Award,
  Camera,
  Smartphone,
  Copy,
  Check,
  Pencil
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
  const [expRangeFilter, setExpRangeFilter] = useState<string>('All');
  const [minExpCustom, setMinExpCustom] = useState<string>('');
  const [maxExpCustom, setMaxExpCustom] = useState<string>('');
  const [hasResumeFilter, setHasResumeFilter] = useState<'All' | 'yes' | 'no'>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'exp_desc' | 'exp_asc' | 'rating_desc' | 'name_asc'>('newest');

  // Pagination & View Mode for 2,000+ records
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // AI Position Match & Short Summary state
  const [aiTargetPosition, setAiTargetPosition] = useState<string>('All');
  const [aiQuery, setAiQuery] = useState<string>('');
  const [isAiMatching, setIsAiMatching] = useState<boolean>(false);
  const [aiMatchResult, setAiMatchResult] = useState<{
    engine: string;
    summary: string;
    matchesMap: Record<string, { fitScore: number; shortSummary: string; matchReason: string; rank: number }>;
  } | null>(null);

  // Bulk Import CSV & Multi-Resume state
  const [isBulkCsvOpen, setIsBulkCsvOpen] = useState(false);
  const [csvPreviewRows, setCsvPreviewRows] = useState<Partial<EmployeeBankRecord>[]>([]);
  const [csvFileName, setCsvFileName] = useState('');
  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [isBulkResumesUploading, setIsBulkResumesUploading] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{
    total: number;
    processed: number;
    imported: number;
    skipped: number;
    currentFile: string;
  } | null>(null);
  const bulkResumeInputRef = useRef<HTMLInputElement | null>(null);
  const phoneCameraInputRef = useRef<HTMLInputElement | null>(null);
  const phoneGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const [isPhoneUploadOpen, setIsPhoneUploadOpen] = useState(false);
  const [phoneUploadMode, setPhoneUploadMode] = useState<'single_multipage' | 'multiple_people'>('single_multipage');
  const [queuedPageFiles, setQueuedPageFiles] = useState<File[]>([]);
  const [mobileLanUrl, setMobileLanUrl] = useState<string>('');
  const [copiedMobileUrl, setCopiedMobileUrl] = useState(false);
  const [formResumeUrl, setFormResumeUrl] = useState<string | undefined>(undefined);
  const [isParsingSingleResume, setIsParsingSingleResume] = useState(false);

  const modalRoleOptions = useMemo(() => {
    const hidden = new Set([
      'Treating Physiotherapist',
      'Senior Treating Physiotherapist',
      'Consulting Doctor',
      'Senior Consulting Doctor',
      'Clinical Director'
    ]);
    return ['Doctor (BPT)', 'Doctor (MPT)', 'Doctor (BPT & MPT)', ...mpcRoles.filter(r => !hidden.has(r))];
  }, []);

  const getDepartmentForRole = (roleName: string): string => {
    const r = (roleName || '').toLowerCase();
    if (r.includes('physio') || r.includes('pilates') || r.includes('wellness') || r.includes('bpt') || r.includes('mpt') || r.includes('doctor')) return 'Physiotherapy & Rehabilitation';
    if (r.includes('front desk') || r.includes('reception')) return 'Front Desk & Patient Relations';
    if (r.includes('account') || r.includes('finance')) return 'Finance & Accounts';
    if (r.includes('sales') || r.includes('marketing')) return 'Sales & Marketing';
    if (r.includes('floor manager') || r.includes('admin')) return 'Clinic Operations & Administration';
    return 'Clinic Operations & Administration';
  };

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EmployeeBankRecord | null>(null);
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
  const [formPosition, setFormPosition] = useState('Doctor (BPT)');
  const [formCustomPosition, setFormCustomPosition] = useState('');
  const [formDepartment, setFormDepartment] = useState('Physiotherapy & Rehabilitation');
  const [formRecordType, setFormRecordType] = useState<string>('External Database');
  const [formBranch, setFormBranch] = useState('Mumbai');
  const [formPreviousCompany, setFormPreviousCompany] = useState('');
  const [formDateOfJoining, setFormDateOfJoining] = useState('');
  const [formLastWorkingDay, setFormLastWorkingDay] = useState('');
  const [formExperience, setFormExperience] = useState<number | string>('');
  const [formLastSalary, setFormLastSalary] = useState('');
  const [formReason, setFormReason] = useState('');
  const [formRating, setFormRating] = useState<number>(5);
  const [formRehire, setFormRehire] = useState<EmployeeBankRecord['rehireEligible']>('Eligible');
  const [formSkills, setFormSkills] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  const effectiveFormRole = formPosition === 'Other' ? (formCustomPosition.trim() || 'Other') : formPosition;
  const formRoleConfig = useMemo(() => getRoleFormConfig(effectiveFormRole), [effectiveFormRole]);
  const formSkillsArray = useMemo(
    () => formSkills.split(',').map(s => s.trim()).filter(Boolean),
    [formSkills]
  );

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
      'Finance & Accounts',
      'Sales & Marketing',
      'Diagnostics & Imaging'
    ]);
    records.forEach(r => { if (r.department) set.add(r.department); });
    return Array.from(set);
  }, [records]);

  const getDoctorDegreeLabel = (r: EmployeeBankRecord): 'BPT' | 'MPT' | 'BPT & MPT' | null => {
    const roleDept = `${r.position || ''} ${r.department || ''}`.toLowerCase();
    const isClinical = /physio|physical\s*therap|doctor|rehab|clinical\s*medicine/.test(roleDept);
    if (!isClinical) return null;

    const hay = `${r.name || ''} ${r.position || ''} ${r.notes || ''} ${(r.skills || []).join(' ')}`.toLowerCase();
    const hasBpt = /\b(?:bpt|bpth|b\.p\.t)\b|bachelor(?:'s|s)?\s*(?:of|in|degree)?/i.test(hay);
    const hasMpt = /\b(?:mpt|mpth|m\.p\.t)\b|master(?:'s|s)?\s*(?:of|in|degree)?|msc\s+in\s+physio|m\.sc\.?.*physio/i.test(hay);

    if (hasBpt && hasMpt) return 'BPT & MPT';
    if (hasMpt) return 'MPT';
    if (hasBpt) return 'BPT';
    return null;
  };

  const getRecentCompanies = (r: EmployeeBankRecord): string[] => {
    const seen = new Set<string>();
    const list: string[] = [];
    const noiseTokens = new Set([
      'mumbai', 'pune', 'thane', 'navi mumbai', 'india', 'maharashtra',
      'andheri', 'bandra', 'panvel', 'kamothe', 'virar', 'nalasopara',
      'aesthetic machines', 'clinical care', 'rehabilitation'
    ]);
    const add = (raw: string) => {
      const cleaned = raw.trim().replace(/^[•\-\s]+|[.,;\s]+$/g, '');
      if (!cleaned || cleaned.length < 3) return;
      const key = cleaned.toLowerCase();
      if (noiseTokens.has(key) || seen.has(key)) return;
      seen.add(key);
      list.push(cleaned);
    };

    if (r.previousCompany) {
      const raw = String(r.previousCompany).trim();
      // Prefer explicit bullet/pipe/semicolon separators so "Hair Plus Minus, Pune" is not split into a city!
      if (/[•;|]/.test(raw)) {
        raw.split(/[•;|]+/).forEach(p => add(p));
      } else {
        add(raw);
      }
    }

    // Also pick up additional hospitals/companies mentioned in profile summary notes for older 1-company records
    if (list.length < 3 && r.notes) {
      const phraseMatch = r.notes.match(/(?:including|worked at|previously at|across|experience at)\s+([^.]+)/i);
      if (phraseMatch && phraseMatch[1]) {
        const candidates = phraseMatch[1].split(/,\s*|\s+and\s+/i);
        for (const c of candidates) {
          const trimmed = c.trim();
          if (trimmed.length >= 3 && trimmed.length <= 60 && !/^(?:multiple|reputed|several|various|other|clinical|hospital|home care)/i.test(trimmed)) {
            add(trimmed);
            if (list.length >= 3) break;
          }
        }
      }
    }

    return list.slice(0, 3);
  };

  const getDisplayRoleLabel = (r: EmployeeBankRecord): string => {
    const deg = getDoctorDegreeLabel(r);
    if (deg) return `Doctor (${deg})`;
    return r.position;
  };

  const positions = useMemo(() => {
    const hiddenRoles = new Set([
      'Treating Physiotherapist',
      'Senior Treating Physiotherapist',
      'Physiotherapist',
      'Consulting Doctor',
      'Senior Consulting Doctor',
      'Clinical Director'
    ]);
    const set = new Set<string>([
      'Doctor (BPT)',
      'Doctor (MPT)',
      'Doctor (BPT & MPT)'
    ]);
    mpcRoles.forEach(r => { if (r && !hiddenRoles.has(r)) set.add(r); });
    records.forEach(r => {
      if (r.position && !hiddenRoles.has(r.position) && !/consulting\s*doctor/i.test(r.position)) {
        set.add(r.position);
      }
    });
    return Array.from(set);
  }, [records]);

  // Filtered & sorted records
  const filteredRecords = useMemo(() => {
    const out = records.filter(r => {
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
        const matchesBranch = r.clinicBranch?.toLowerCase().includes(q);
        if (!matchesName && !matchesPos && !matchesPhone && !matchesEmail && !matchesSkills && !matchesCompany && !matchesNotes && !matchesBranch) {
          return false;
        }
      }

      // Department
      if (departmentFilter !== 'All' && r.department !== departmentFilter) {
        return false;
      }

      // Position / Degree Filter (Doctor BPT, MPT, and BPT & MPT)
      if (positionFilter !== 'All') {
        const deg = getDoctorDegreeLabel(r);
        if (positionFilter === 'Doctor (BPT)') {
          if (deg !== 'BPT' && deg !== 'BPT & MPT') return false;
        } else if (positionFilter === 'Doctor (MPT)') {
          if (deg !== 'MPT' && deg !== 'BPT & MPT') return false;
        } else if (positionFilter === 'Doctor (BPT & MPT)') {
          if (deg !== 'BPT & MPT') return false;
        } else if (r.position !== positionFilter) {
          return false;
        }
      }

      // Experience range
      const exp = r.yearsOfExperience ?? 0;
      if (expRangeFilter === '0-1' && (exp < 0 || exp > 1)) return false;
      if (expRangeFilter === '1-3' && (exp < 1 || exp > 3)) return false;
      if (expRangeFilter === '3-5' && (exp < 3 || exp > 5)) return false;
      if (expRangeFilter === '5-10' && (exp < 5 || exp > 10)) return false;
      if (expRangeFilter === '10+' && exp < 10) return false;
      if (expRangeFilter === 'custom') {
        if (minExpCustom !== '' && exp < Number(minExpCustom)) return false;
        if (maxExpCustom !== '' && exp > Number(maxExpCustom)) return false;
      }

      // Resume attached
      const hasRes = Boolean(r.resumeUrl || r.resumeFileName);
      if (hasResumeFilter === 'yes' && !hasRes) return false;
      if (hasResumeFilter === 'no' && hasRes) return false;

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

    // If AI match is active, ONLY show matched candidates sorted by AI rank
    const visibleOut = aiMatchResult
      ? out.filter(r => Boolean(aiMatchResult.matchesMap[r.id]))
      : out;

    return [...visibleOut].sort((a, b) => {
      if (aiMatchResult) {
        const ra = aiMatchResult.matchesMap[a.id]?.rank ?? 99999;
        const rb = aiMatchResult.matchesMap[b.id]?.rank ?? 99999;
        if (ra !== rb) return ra - rb;
      }
      if (sortBy === 'exp_desc') return (b.yearsOfExperience || 0) - (a.yearsOfExperience || 0);
      if (sortBy === 'exp_asc') return (a.yearsOfExperience || 0) - (b.yearsOfExperience || 0);
      if (sortBy === 'rating_desc') return (b.performanceRating || 0) - (a.performanceRating || 0);
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      return 0;
    });
  }, [records, searchTerm, departmentFilter, positionFilter, expRangeFilter, minExpCustom, maxExpCustom, hasResumeFilter, rehireFilter, recordTypeFilter, minRatingFilter, sortBy, aiMatchResult]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, safePage, pageSize]);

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

  // File selection handler + AI Auto-Fill for Add Employee Modal
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setResumeFile(file);
      setResumeFileName(file.name);
      setResumeFileSize((file.size / 1024 / 1024).toFixed(2) + ' MB');
      setIsParsingSingleResume(true);
      try {
        const res = await api.parseResumeForAutoFill(file);
        if (res.fileUrl) setFormResumeUrl(res.fileUrl);
        const ex = res.extracted;
        if (ex) {
          if (ex.name && !formName) setFormName(ex.name);
          if (ex.phone && !formPhone) setFormPhone(ex.phone);
          if (ex.email && !formEmail) setFormEmail(ex.email);
          if (ex.employer && !formPreviousCompany) setFormPreviousCompany(ex.employer);
          if (ex.experienceYears !== '' && ex.experienceYears !== null && ex.experienceYears !== undefined && !formExperience) {
            setFormExperience(ex.experienceYears);
          }
          if (Array.isArray(ex.skills) && ex.skills.length > 0 && !formSkills) {
            setFormSkills(ex.skills.join(', '));
          }
          if (ex.notes && !formNotes) setFormNotes(ex.notes);
          if (ex.positionApplied) {
            const matched = mpcRoles.find(r => r.toLowerCase() === ex.positionApplied.toLowerCase() || r.toLowerCase().includes(ex.positionApplied.toLowerCase()));
            if (matched) {
              setFormPosition(matched);
              setFormDepartment(getDepartmentForRole(matched));
            } else {
              setFormPosition('Other');
              setFormCustomPosition(ex.positionApplied);
              setFormDepartment(getDepartmentForRole(ex.positionApplied));
            }
          }
        }
      } catch (err) {
        console.warn('[EmployeeBank] Single resume auto-fill notice:', err);
      } finally {
        setIsParsingSingleResume(false);
      }
    }
  };

  const handleRemoveResume = () => {
    setResumeFile(null);
    setResumeFileName('');
    setResumeFileSize('');
    setFormResumeUrl(undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openPhoneUploadModal = async () => {
    setIsPhoneUploadOpen(true);
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      const host = data?.lanIp && data.lanIp !== 'localhost' ? data.lanIp : window.location.hostname;
      const port = window.location.port || data?.port || '4000';
      setMobileLanUrl(`http://${host}:${port}/#employeeBank`);
    } catch {
      setMobileLanUrl(`${window.location.origin}/#employeeBank`);
    }
  };

  // Bulk Multi-Resume Upload (chunked for live X/Total progress bar + zero-cost duplicate skipping)
  const handleBulkResumesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setIsBulkResumesUploading(true);
    let totalImported = 0;
    let totalSkipped = 0;
    const chunkSize = 2;

    setBulkProgress({
      total: files.length,
      processed: 0,
      imported: 0,
      skipped: 0,
      currentFile: files[0]?.name || ''
    });

    try {
      for (let i = 0; i < files.length; i += chunkSize) {
        const chunk = files.slice(i, i + chunkSize);
        setBulkProgress({
          total: files.length,
          processed: i,
          imported: totalImported,
          skipped: totalSkipped,
          currentFile: chunk.map(f => f.name).join(', ')
        });

        const res: any = await api.bulkUploadEmployeeBankResumes(chunk, 'External Database');
        totalImported += Number(res?.importedCount || 0);
        totalSkipped += Number(res?.skippedCount || 0);

        setBulkProgress({
          total: files.length,
          processed: Math.min(files.length, i + chunk.length),
          imported: totalImported,
          skipped: totalSkipped,
          currentFile: chunk[chunk.length - 1]?.name || ''
        });
      }

      setSyncStatus(
        `Bulk upload finished: ${totalImported} resume(s) imported${totalSkipped > 0 ? `, ${totalSkipped} duplicate(s) skipped (saved AI cost)` : ''}.`
      );
      onRefresh();
    } catch (err: any) {
      alert('Bulk resume upload error: ' + (err?.message || 'Failed'));
      if (totalImported > 0) onRefresh();
    } finally {
      setIsBulkResumesUploading(false);
      setTimeout(() => setBulkProgress(null), 1800);
      if (bulkResumeInputRef.current) bulkResumeInputRef.current.value = '';
    }
  };

  // CSV line parser supporting quoted fields
  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleBulkCsvFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
      if (lines.length < 2) {
        alert('CSV file must include a header row and at least 1 employee row.');
        return;
      }
      const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
      const rows: Partial<EmployeeBankRecord>[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const getCol = (...keys: string[]) => {
          const idx = headers.findIndex(h => keys.some(k => h.includes(k)));
          return idx >= 0 ? (cols[idx] || '').trim() : '';
        };
        const name = getCol('name', 'fullname', 'employeename');
        if (!name) continue;
        const pos = getCol('position', 'role', 'designation') || 'Treating Physiotherapist';
        const expStr = getCol('experience', 'yrsexp', 'years');
        const ratingStr = getCol('rating', 'performance');
        rows.push({
          name,
          phone: getCol('phone', 'mobile', 'contact'),
          email: getCol('email', 'mail'),
          position: pos,
          department: getCol('department', 'dept') || 'Physiotherapy & Rehabilitation',
          clinicBranch: getCol('branch', 'city', 'location') || 'Mumbai',
          recordType: (getCol('type', 'recordtype') as any) || 'External Database',
          yearsOfExperience: expStr ? Number(expStr.replace(/[^0-9.]/g, '')) || 0 : 0,
          previousCompany: getCol('company', 'employer', 'clinic') || undefined,
          lastDrawnSalary: getCol('salary', 'ctc') || undefined,
          performanceRating: ratingStr ? Number(ratingStr) || 4 : 4,
          rehireEligible: (getCol('rehire', 'eligibility') as any) || 'Eligible',
          skills: getCol('skills', 'skill', 'specialization').split(/[;|,]/).map(s => s.trim()).filter(Boolean),
          notes: getCol('summary', 'notes', 'profile') || undefined
        });
      }
      setCsvPreviewRows(rows);
    };
    reader.readAsText(file);
  };

  const handleConfirmBulkCsvImport = async () => {
    if (csvPreviewRows.length === 0) return;
    setIsBulkImporting(true);
    try {
      const res = await api.bulkImportEmployeeBank(csvPreviewRows);
      setIsBulkCsvOpen(false);
      setCsvPreviewRows([]);
      setCsvFileName('');
      setSyncStatus(`Bulk imported ${res.importedCount} employee profiles into MySQL Talent Bank.`);
      setCurrentPage(1);
      onRefresh();
    } catch (err: any) {
      alert('Bulk import failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsBulkImporting(false);
    }
  };

  const handleDownloadSampleCsv = () => {
    const sample = [
      'Name,Phone,Email,Position,Department,City,Experience Years,Previous Company,Last Salary,Skills,Rating,Rehire Status,Short Profile Summary',
      '"Dr. Ananya Verma","+91 9820112233","ananya@example.com","Treating Physiotherapist","Physiotherapy & Rehabilitation","Mumbai",4,"Kokilaben Hospital","48000","Manual Therapy; Dry Needling; Spine Rehabilitation",5,"Recommended","MPT Ortho with 4 yrs MSK and post-op spine rehab experience."',
      '"Rahul Nair","+91 9811223344","rahul.nair@example.com","Consulting Doctor","Clinical Medicine & Pain Management","Navi Mumbai",6,"Apollo Clinic","95000","Differential Diagnosis; Joint Injections; Pain Management",4,"Eligible","MD Physician experienced in interventional pain protocols and OPD clinics."'
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'MPC_Employee_Bank_Sample_Import.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetEmployeeForm = () => {
    setEditingRecord(null);
    setFormName('');
    setFormPhone('');
    setFormEmail('');
    setFormPosition('Doctor (BPT)');
    setFormCustomPosition('');
    setFormPreviousCompany('');
    setFormDateOfJoining('');
    setFormLastWorkingDay('');
    setFormExperience('');
    setFormLastSalary('');
    setFormReason('');
    setFormSkills('');
    setFormNotes('');
    setFormError('');
    setResumeFile(null);
    setResumeFileName('');
    setResumeFileSize('');
    setFormResumeUrl(undefined);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleOpenEditModal = (rec: EmployeeBankRecord) => {
    setEditingRecord(rec);
    setFormName(rec.name || '');
    setFormPhone(rec.phone || '');
    setFormEmail(rec.email || '');
    const deg = getDoctorDegreeLabel(rec);
    const isClinicalRec = /physio|physical\s*therap|doctor|rehab|bpt|mpt/i.test(`${rec.position || ''} ${rec.department || ''}`);
    if (deg) {
      setFormPosition(`Doctor (${deg})`);
      setFormCustomPosition('');
    } else if (isClinicalRec) {
      setFormPosition('Doctor (BPT)');
      setFormCustomPosition('');
    } else if (modalRoleOptions.includes(rec.position)) {
      setFormPosition(rec.position);
      setFormCustomPosition('');
    } else {
      setFormPosition('Other');
      setFormCustomPosition(rec.position || '');
    }
    setFormDepartment(rec.department || 'Physiotherapy & Rehabilitation');
    setFormRecordType(rec.recordType || 'External Database');
    setFormBranch(rec.clinicBranch || 'Mumbai');
    setFormPreviousCompany(rec.previousCompany || '');
    setFormDateOfJoining(rec.dateOfJoining || '');
    setFormLastWorkingDay(rec.lastWorkingDay || '');
    setFormExperience(rec.yearsOfExperience !== undefined && rec.yearsOfExperience !== null ? rec.yearsOfExperience : '');
    setFormLastSalary(rec.lastDrawnSalary ? String(rec.lastDrawnSalary) : '');
    setFormReason(rec.reasonForLeaving || '');
    setFormRating(Number(rec.performanceRating) || 4);
    setFormRehire(rec.rehireEligible || 'Eligible');
    setFormSkills(Array.isArray(rec.skills) ? rec.skills.join(', ') : '');
    setFormNotes(rec.notes || '');
    setResumeFile(null);
    setResumeFileName(rec.resumeFileName || '');
    setResumeFileSize(rec.resumeFileSize || '');
    setFormResumeUrl(rec.resumeUrl || undefined);
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleDeleteRecord = async (rec: EmployeeBankRecord) => {
    if (!window.confirm(`Delete ${rec.name} (${rec.id}) from Employee Data Bank?`)) return;
    try {
      await api.deleteEmployeeBankRecord(rec.id);
      setSyncStatus(`Deleted ${rec.name} from Employee Data Bank.`);
      onRefresh();
    } catch (err: any) {
      alert('Delete failed: ' + (err?.message || 'Unknown error'));
    }
  };

  // AI Position Matcher & Short Profile Summary
  const handleRunAiMatch = async () => {
    setIsAiMatching(true);
    try {
      const targetPos = aiTargetPosition !== 'All' ? aiTargetPosition : (positionFilter !== 'All' ? positionFilter : '');
      const candidateIds = filteredRecords.length < records.length
        ? filteredRecords.map(r => r.id)
        : undefined;
      const res = await api.aiMatchEmployeeBank({
        targetPosition: targetPos,
        query: aiQuery,
        candidateIds
      });
      const map: Record<string, any> = {};
      (res.matches || []).forEach((m, idx) => {
        map[m.id] = { ...m, rank: idx + 1 };
      });
      setAiMatchResult({
        engine: res.engine,
        summary: res.summary,
        matchesMap: map
      });
      setCurrentPage(1);
    } catch (err: any) {
      alert('AI match error: ' + (err?.message || 'Failed'));
    } finally {
      setIsAiMatching(false);
    }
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

      let uploadedResumeUrl: string | undefined = formResumeUrl;
      let finalResumeFileName = resumeFileName;
      let finalResumeFileSize = resumeFileSize;

      if (resumeFile && !uploadedResumeUrl) {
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

      const payload = {
        name: formName.trim(),
        phone: formPhone.trim(),
        email: formEmail.trim(),
        position: finalPos,
        department: formDepartment,
        clinicBranch: formBranch.trim() || 'Mumbai',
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
      };

      if (editingRecord) {
        await api.updateEmployeeBankRecord(editingRecord.id, payload);
        setSyncStatus(`Updated ${formName.trim()} (${editingRecord.id}) — AI learned from your edits.`);
      } else {
        await api.createEmployeeBankRecord(payload);
        setSyncStatus(`Added ${formName.trim()} to Employee Data Bank.`);
      }

      setIsAddModalOpen(false);
      resetEmployeeForm();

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
            Employee &amp; Talent Data Bank
          </h1>
          <p style={{ fontSize: '15px', color: 'var(--cds-ink-muted)', marginTop: '8px', maxWidth: '800px', lineHeight: 1.5 }}>
            Central repository to store 2,000+ employee resumes and profiles. Filter by role, experience, or skills, view short profile summaries, and reach out for open positions.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            ref={bulkResumeInputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.txt,image/*,.jpg,.jpeg,.png,.webp"
            onChange={handleBulkResumesUpload}
            style={{ display: 'none' }}
          />

          <button
            type="button"
            onClick={openPhoneUploadModal}
            disabled={isBulkResumesUploading}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '7px', height: '40px', padding: '0 14px', backgroundColor: '#DEFBE6', borderColor: '#A7F0BA', color: '#0E6027' }}
            title="Upload physical resume photos from your phone camera or gallery"
          >
            <Smartphone size={15} />
            <span>Phone Photo Scan</span>
          </button>

          <button
            type="button"
            onClick={() => bulkResumeInputRef.current?.click()}
            disabled={isBulkResumesUploading}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '7px', height: '40px', padding: '0 14px', backgroundColor: '#EDF5FF', borderColor: '#B3D4FF', color: '#0043CE' }}
            title="Select up to 50 PDF/DOCX/Photo resumes at once; AI will auto-extract profiles & short summaries"
          >
            {isBulkResumesUploading ? <Loader2 size={15} className="animate-spin" /> : <UploadCloud size={15} />}
            <span>{isBulkResumesUploading && bulkProgress ? `Extracting ${bulkProgress.processed}/${bulkProgress.total}...` : isBulkResumesUploading ? 'Extracting Resumes...' : 'Bulk Upload Resumes (AI)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBulkCsvOpen(true)}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '7px', height: '40px', padding: '0 14px' }}
          >
            <FileSpreadsheet size={15} />
            <span>Bulk Import CSV (2k+)</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '7px', height: '40px', padding: '0 14px' }}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '7px', height: '40px', padding: '0 16px' }}
          >
            <Plus size={16} />
            <span>Add Employee</span>
          </button>
        </div>
      </div>

      {/* Live Bulk Resume Extraction Progress Bar */}
      {bulkProgress && (
        <div
          className="carbon-card"
          style={{
            padding: '16px 20px',
            backgroundColor: '#F4F8FF',
            border: '1px solid #B3D4FF'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 650, color: '#0043CE' }}>
              <Loader2 size={16} className="animate-spin" />
              <span>
                Extracting Resumes: {bulkProgress.processed} / {bulkProgress.total} ({Math.round((bulkProgress.processed / Math.max(1, bulkProgress.total)) * 100)}%)
              </span>
            </div>
            <div style={{ display: 'flex', gap: '12px', fontSize: '12px', fontWeight: 600 }}>
              <span style={{ color: '#0E6027' }}>Imported: {bulkProgress.imported}</span>
              <span style={{ color: '#9F1853' }}>Duplicates Skipped (₹0 AI Cost): {bulkProgress.skipped}</span>
            </div>
          </div>

          <div style={{ width: '100%', height: '10px', backgroundColor: '#D0E2FF', borderRadius: '999px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.round((bulkProgress.processed / Math.max(1, bulkProgress.total)) * 100)}%`,
                height: '100%',
                backgroundColor: '#0F62FE',
                transition: 'width 0.3s ease'
              }}
            />
          </div>

          {bulkProgress.currentFile && (
            <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '6px' }}>
              Processing: <strong>{bulkProgress.currentFile}</strong>
            </div>
          )}
        </div>
      )}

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
        {/* Search Bar + Sort + View Mode */}
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '260px', position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--cds-ink-muted)' }} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              placeholder="Search 2k+ profiles by Name, Position, Skills (e.g. Spine, Manual Therapy), Company, City, Summary..."
              className="form-input"
              style={{ paddingLeft: '40px', height: '42px', fontSize: '14px' }}
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="form-select"
            style={{ width: '185px', height: '42px', fontSize: '13px' }}
          >
            <option value="newest">Sort: Newest Added</option>
            <option value="exp_desc">Experience: High to Low</option>
            <option value="exp_asc">Experience: Low to High</option>
            <option value="rating_desc">Rating: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>

          <div style={{ display: 'inline-flex', border: '1px solid var(--cds-hairline)', borderRadius: 'var(--rounded-md)', overflow: 'hidden', height: '42px' }}>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              style={{
                padding: '0 12px',
                border: 'none',
                backgroundColor: viewMode === 'cards' ? 'var(--cds-ink)' : '#FFFFFF',
                color: viewMode === 'cards' ? '#FFFFFF' : 'var(--cds-ink-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 600
              }}
            >
              <LayoutGrid size={14} />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              style={{
                padding: '0 12px',
                border: 'none',
                borderLeft: '1px solid var(--cds-hairline)',
                backgroundColor: viewMode === 'table' ? 'var(--cds-ink)' : '#FFFFFF',
                color: viewMode === 'table' ? '#FFFFFF' : 'var(--cds-ink-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '12px',
                fontWeight: 600
              }}
            >
              <List size={14} />
              <span>Table</span>
            </button>
          </div>

          {(searchTerm || departmentFilter !== 'All' || positionFilter !== 'All' || expRangeFilter !== 'All' || hasResumeFilter !== 'All' || rehireFilter !== 'All' || recordTypeFilter !== 'All' || minRatingFilter > 0 || aiMatchResult) && (
            <button
              onClick={() => {
                setSearchTerm('');
                setDepartmentFilter('All');
                setPositionFilter('All');
                setExpRangeFilter('All');
                setMinExpCustom('');
                setMaxExpCustom('');
                setHasResumeFilter('All');
                setRehireFilter('All');
                setRecordTypeFilter('All');
                setMinRatingFilter(0);
                setAiMatchResult(null);
                setCurrentPage(1);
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
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Filter Dropdowns Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '12px' }}>
          {/* Department Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              DEPARTMENT
            </label>
            <select
              value={departmentFilter}
              onChange={(e) => { setDepartmentFilter(e.target.value); setCurrentPage(1); }}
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
              onChange={(e) => { setPositionFilter(e.target.value); setCurrentPage(1); }}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">All Roles</option>
              {positions.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* Experience Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              EXPERIENCE
            </label>
            <select
              value={expRangeFilter}
              onChange={(e) => { setExpRangeFilter(e.target.value); setCurrentPage(1); }}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">Any Experience</option>
              <option value="0-1">0 – 1 Year (Fresher)</option>
              <option value="1-3">1 – 3 Years</option>
              <option value="3-5">3 – 5 Years</option>
              <option value="5-10">5 – 10 Years</option>
              <option value="10+">10+ Years (Senior)</option>
              <option value="custom">Custom Min / Max</option>
            </select>
          </div>

          {/* Resume Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              RESUME / CV
            </label>
            <select
              value={hasResumeFilter}
              onChange={(e) => { setHasResumeFilter(e.target.value as any); setCurrentPage(1); }}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">All Profiles</option>
              <option value="yes">Has Resume Attached</option>
              <option value="no">No Resume Attached</option>
            </select>
          </div>

          {/* Rehire / Availability Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              AVAILABILITY / STATUS
            </label>
            <select
              value={rehireFilter}
              onChange={(e) => { setRehireFilter(e.target.value); setCurrentPage(1); }}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">All Statuses</option>
              <option value="Eligible">Available / Ready to Join</option>
              <option value="Recommended">Priority / Top Talent</option>
              <option value="Under Review">Under Review</option>
              <option value="Do Not Rehire">Not Available</option>
            </select>
          </div>

          {/* Record Type Filter */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              SOURCE / TYPE
            </label>
            <select
              value={recordTypeFilter}
              onChange={(e) => { setRecordTypeFilter(e.target.value); setCurrentPage(1); }}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value="All">All Sources</option>
              <option value="Old Employee">Old Employee</option>
              <option value="External Database">External Resume Bank</option>
              <option value="Past Candidate">Past Candidate</option>
              <option value="Contractual">Contractual / Specialist</option>
            </select>
          </div>

          {/* Minimum Rating */}
          <div>
            <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--cds-ink-muted)', display: 'block', marginBottom: '4px' }}>
              MIN RATING
            </label>
            <select
              value={minRatingFilter}
              onChange={(e) => { setMinRatingFilter(Number(e.target.value)); setCurrentPage(1); }}
              className="form-select"
              style={{ height: '36px', fontSize: '13px' }}
            >
              <option value={0}>Any Rating</option>
              <option value={5}>★★★★★ (5 Stars)</option>
              <option value={4}>★★★★☆ (4+ Stars)</option>
              <option value={3}>★★★☆☆ (3+ Stars)</option>
            </select>
          </div>
        </div>

        {expRangeFilter === 'custom' && (
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', paddingTop: '4px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink-muted)' }}>Custom Experience (Years):</span>
            <input
              type="number"
              min="0"
              step="0.5"
              value={minExpCustom}
              onChange={(e) => { setMinExpCustom(e.target.value); setCurrentPage(1); }}
              placeholder="Min yrs"
              className="form-input"
              style={{ width: '110px', height: '34px', fontSize: '13px' }}
            />
            <span>to</span>
            <input
              type="number"
              min="0"
              step="0.5"
              value={maxExpCustom}
              onChange={(e) => { setMaxExpCustom(e.target.value); setCurrentPage(1); }}
              placeholder="Max yrs"
              className="form-input"
              style={{ width: '110px', height: '34px', fontSize: '13px' }}
            />
          </div>
        )}

        {/* AI Position Match & Short Summary Bar */}
        {records.length > 0 && (
          <div style={{
            backgroundColor: '#F4F8FF',
            border: '1px solid #B3D4FF',
            borderRadius: '10px',
            padding: '14px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#0043CE', fontWeight: 650, fontSize: '13px' }}>
                <Sparkles size={16} />
                <span>AI Find Best Employees for Joining:</span>
              </div>
              <select
                value={aiTargetPosition}
                onChange={(e) => setAiTargetPosition(e.target.value)}
                className="form-select"
                style={{ width: '210px', height: '36px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
              >
                <option value="All">Any Open Position</option>
                {positions.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <input
                type="text"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleRunAiMatch(); }}
                placeholder="Requirements (e.g. 3+ yrs spine rehab, dry needling, ready to join)..."
                className="form-input"
                style={{ flex: 1, minWidth: '220px', height: '36px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
              />
              <button
                type="button"
                onClick={handleRunAiMatch}
                disabled={isAiMatching}
                className="btn btn-primary"
                style={{ height: '36px', padding: '0 14px', fontSize: '12px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                {isAiMatching ? <Loader2 size={14} className="animate-spin" /> : <Award size={14} />}
                <span>{isAiMatching ? 'Matching...' : 'AI Match & Summarize'}</span>
              </button>
            </div>

            {aiMatchResult && (
              <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #D0E2FF', borderRadius: '8px', padding: '10px 14px', fontSize: '13px', color: 'var(--cds-ink)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                  <span className="badge badge-blue" style={{ fontSize: '11px', marginRight: '8px' }}>{aiMatchResult.engine}</span>
                  <span>{aiMatchResult.summary}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAiMatchResult(null)}
                  style={{ border: 'none', background: 'transparent', color: '#DA1E28', fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}
                >
                  Clear AI Ranking
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Results List / Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontSize: '14px', color: 'var(--cds-ink-muted)' }}>
            Showing <strong>{filteredRecords.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredRecords.length)}</strong> of <strong>{filteredRecords.length}</strong> matching ({records.length} total in bank)
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {syncStatus && (
              <span style={{ fontSize: '12px', color: 'var(--cds-semantic-success)', fontWeight: 600 }}>
                {syncStatus}
              </span>
            )}
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
              className="form-select"
              style={{ height: '32px', fontSize: '12px', width: '115px' }}
            >
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
          </div>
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
        ) : viewMode === 'table' ? (
          <div className="carbon-card" style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '920px', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>Employee</th>
                  <th style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>Role & Dept</th>
                  <th style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>Exp & Rating</th>
                  <th style={{ padding: '12px 14px' }}>Short Profile Summary</th>
                  <th style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>Resume</th>
                  <th style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>Status</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>Reach Out</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRecords.map((r) => {
                  const resumeHref = r.resumeUrl || (r.resumeFileName ? `/uploads/${r.resumeFileName}` : null);
                  const aiMatch = aiMatchResult?.matchesMap[r.id];
                  const shortSummary = aiMatch?.shortSummary || r.notes || r.reasonForLeaving || `${r.position} · ${r.yearsOfExperience || 0} yrs exp`;
                  return (
                    <tr key={r.id}>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--cds-ink)' }}>{r.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>{r.phone || r.email || r.id}</div>
                      </td>
                      <td style={{ padding: '12px 14px' }}>
                        <div style={{ fontWeight: 500, color: 'var(--cds-primary)', fontSize: '13px' }}>{getDisplayRoleLabel(r)}</div>
                        <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>{r.department}</div>
                        {getRecentCompanies(r).length > 0 && (
                          <div style={{ fontSize: '11px', color: 'var(--cds-ink)', marginTop: '2px' }}>
                            {getRecentCompanies(r).join(' • ')}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 600, fontSize: '13px' }}>{r.yearsOfExperience || 0} yrs</div>
                        <div style={{ fontSize: '11px', color: '#8E6A00' }}>{'★'.repeat(r.performanceRating || 4)}</div>
                      </td>
                      <td style={{ padding: '12px 14px', maxWidth: '300px', fontSize: '12px', color: 'var(--cds-ink-muted)', lineHeight: 1.4 }}>
                        {aiMatch && (
                          <span className="badge badge-blue" style={{ fontSize: '10px', marginRight: '6px' }}>
                            #{aiMatch.rank} · {aiMatch.fitScore}/100
                          </span>
                        )}
                        {shortSummary}
                      </td>
                      <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          {resumeHref ? (
                            <a href={resumeHref} target="_blank" rel="noopener noreferrer" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-primary)', textDecoration: 'none' }}>
                              View CV
                            </a>
                          ) : (
                            <span style={{ fontSize: '11px', color: 'var(--cds-ink-muted)' }}>—</span>
                          )}
                          <a
                            href={`/api/employee-bank/${r.id}/extracted-pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: '11px', fontWeight: 600, color: '#0E6027', textDecoration: 'none' }}
                          >
                            Full Info PDF
                          </a>
                        </div>
                      </td>
                      <td style={{ padding: '12px 14px', whiteSpace: 'nowrap' }}>
                        <span className={`badge ${r.rehireEligible === 'Recommended' ? 'badge-blue' :
                            r.rehireEligible === 'Eligible' ? 'badge-green' :
                              r.rehireEligible === 'Under Review' ? 'badge-amber' : 'badge-rose'
                          }`} style={{ fontSize: '11px' }}>
                          {r.rehireEligible}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            onClick={() => { setReachOutRecord(r); setReachOutChannel('whatsapp'); }}
                            className="btn"
                            style={{ height: '30px', padding: '0 10px', fontSize: '11px', backgroundColor: '#DEFBE6', color: '#198038', border: '1px solid #A7F0BA' }}
                          >
                            WhatsApp
                          </button>
                          <button
                            onClick={() => { setReachOutRecord(r); setReachOutChannel('email'); }}
                            className="btn btn-secondary"
                            style={{ height: '30px', padding: '0 8px', fontSize: '11px' }}
                            title="Email"
                          >
                            <Mail size={13} />
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(r)}
                            className="btn"
                            style={{ height: '30px', padding: '0 8px', fontSize: '11px', backgroundColor: '#EDF5FF', color: '#0043CE', border: '1px solid #D0E2FF' }}
                            title="Edit Employee Profile"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={() => handleDeleteRecord(r)}
                            className="btn"
                            style={{ height: '30px', padding: '0 8px', fontSize: '11px', backgroundColor: '#FFF1F1', color: '#DA1E28', border: '1px solid #FFD7D9' }}
                            title="Delete Employee Record"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '16px' }}>
            {paginatedRecords.map((r) => {
              const isEligible = r.rehireEligible === 'Eligible' || r.rehireEligible === 'Recommended';
              const resumeHref = r.resumeUrl || (r.resumeFileName ? `/uploads/${r.resumeFileName}` : null);
              const aiMatch = aiMatchResult?.matchesMap[r.id];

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
                          {getDisplayRoleLabel(r)}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', marginTop: '2px' }}>
                          <span>{r.department}</span>
                        </div>
                        {getRecentCompanies(r).length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                            {getRecentCompanies(r).map((comp, idx) => (
                              <span
                                key={`${r.id}-comp-${idx}`}
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 500,
                                  color: 'var(--cds-ink)',
                                  backgroundColor: '#F4F6F9',
                                  border: '1px solid #E2E8F0',
                                  padding: '2px 7px',
                                  borderRadius: '4px'
                                }}
                                title={`Company ${idx + 1}`}
                              >
                                {comp}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Rehire Badge */}
                      <span className={`badge ${r.rehireEligible === 'Recommended' ? 'badge-blue' :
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

                    {/* Resume Download / View & Full Extracted Info PDF */}
                    <div style={{ margin: '10px 0', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                      {resumeHref && (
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
                      )}
                      <a
                        href={`/api/employee-bank/${r.id}/extracted-pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: '#0E6027',
                          backgroundColor: '#DEFBE6',
                          border: '1px solid #A7F0BA',
                          padding: '6px 12px',
                          borderRadius: 'var(--rounded-md)',
                          textDecoration: 'none'
                        }}
                        title="Open structured A4 PDF with every single detail from the resume"
                      >
                        <Download size={14} />
                        <span>Full Info PDF</span>
                      </a>
                    </div>

                    {/* AI Match Banner & Short Profile Summary */}
                    {(aiMatch || r.notes) && (
                      <div style={{
                        fontSize: '12px',
                        color: 'var(--cds-ink)',
                        marginBottom: '10px',
                        lineHeight: 1.45,
                        backgroundColor: aiMatch ? '#F4F8FF' : '#F8FAFC',
                        borderLeft: aiMatch ? '3px solid #0F62FE' : '3px solid #8D8D8D',
                        padding: '8px 12px',
                        borderRadius: '4px'
                      }}>
                        {aiMatch && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                            <span style={{ fontWeight: 700, color: '#0043CE', fontSize: '11px' }}>
                              #{aiMatch.rank} AI Match · {aiMatch.fitScore}/100
                            </span>
                            <span style={{ fontSize: '11px', color: '#0E6027', fontWeight: 600 }}>
                              {aiMatch.matchReason}
                            </span>
                          </div>
                        )}
                        <div>
                          <strong style={{ color: 'var(--cds-ink)' }}>Profile Summary: </strong>
                          {aiMatch?.shortSummary || r.notes}
                        </div>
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

                    <button
                      onClick={() => handleOpenEditModal(r)}
                      className="btn"
                      style={{
                        height: '36px',
                        padding: '0 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: '#EDF5FF',
                        color: '#0043CE',
                        border: '1px solid #D0E2FF',
                        cursor: 'pointer'
                      }}
                      title="Edit Employee Profile"
                    >
                      <Pencil size={14} />
                    </button>

                    <button
                      onClick={() => handleDeleteRecord(r)}
                      className="btn"
                      style={{
                        height: '36px',
                        padding: '0 12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: '#FFF1F1',
                        color: '#DA1E28',
                        border: '1px solid #FFD7D9',
                        cursor: 'pointer'
                      }}
                      title="Delete Employee Record"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Bar for 2k+ scale */}
        {filteredRecords.length > pageSize && (
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 16px',
            backgroundColor: '#FFFFFF',
            border: '1px solid var(--cds-hairline)',
            borderRadius: 'var(--rounded-md)'
          }}>
            <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>
              Page <strong>{safePage}</strong> of <strong>{totalPages}</strong> ({filteredRecords.length} matching records)
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="btn btn-secondary"
                style={{ height: '32px', padding: '0 10px', fontSize: '12px' }}
              >
                <ChevronLeft size={14} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="btn btn-secondary"
                style={{ height: '32px', padding: '0 10px', fontSize: '12px' }}
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. Modal: Add Employee Record */}
      {isAddModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '800px', maxHeight: '92vh', overflowY: 'auto', padding: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '16px', marginBottom: '20px' }}>
              <div>
                <div style={{ fontSize: '13px', color: 'var(--cds-primary)' }}>
                  {editingRecord ? `Editing Profile · ${editingRecord.id}` : 'Employee Database · MPC Global'}
                </div>
                <h2 style={{ fontSize: '22px', fontWeight: 300, color: 'var(--cds-ink)', margin: 0 }}>
                  {editingRecord ? 'Edit Employee Profile (AI Self-Learns from Fixes)' : 'Add Employee Profile to Talent Bank'}
                </h2>
              </div>
              <button
                onClick={() => { setIsAddModalOpen(false); resetEmployeeForm(); }}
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
              {/* Resume / CV Upload at Top (AI Auto-Fill) */}
              <div style={{ backgroundColor: '#F4F8FF', border: '1px dashed #78A9FF', borderRadius: 'var(--rounded-md)', padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 650, color: 'var(--cds-ink)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={15} color="var(--cds-primary)" />
                    <span>Upload Resume / CV First (AI Auto-Fill)</span>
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
                      accept=".pdf,.doc,.docx,image/*,.jpg,.jpeg,.png,.webp"
                      onChange={handleFileChange}
                      style={{ fontSize: '13px', width: '100%' }}
                    />
                    <div style={{ fontSize: '11px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
                      AI will automatically extract name, role, experience, skills &amp; short profile summary from the resume.
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: '#FFFFFF', padding: '10px 14px', borderRadius: 'var(--rounded-sm)', border: '1px solid var(--cds-hairline)' }}>
                    {isParsingSingleResume ? <Loader2 size={18} color="var(--cds-primary)" className="animate-spin" /> : <FileText size={20} color="#198038" />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--cds-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {resumeFileName}
                      </div>
                      <div style={{ fontSize: '11px', color: isParsingSingleResume ? 'var(--cds-primary)' : '#0E6027' }}>
                        {isParsingSingleResume ? 'AI extracting candidate details...' : `${resumeFileSize} · Auto-filled & ready to save`}
                      </div>
                    </div>
                  </div>
                )}
              </div>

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
                    placeholder={formRoleConfig.namePlaceholder}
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
                      const val = e.target.value;
                      setFormPosition(val);
                      if (val !== 'Other') {
                        setFormCustomPosition('');
                        setFormDepartment(getDepartmentForRole(val));
                      }
                    }}
                    className="form-select"
                  >
                    {modalRoleOptions.map(r => (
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
                        onChange={(e) => {
                          setFormCustomPosition(e.target.value);
                          setFormDepartment(getDepartmentForRole(e.target.value));
                        }}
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
                    placeholder={formRoleConfig.emailPlaceholder}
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
                    {formRoleConfig.employerLabel}
                  </label>
                  <input
                    type="text"
                    value={formPreviousCompany}
                    onChange={(e) => setFormPreviousCompany(e.target.value)}
                    placeholder={formRoleConfig.employerPlaceholder}
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    {formRoleConfig.experienceLabel}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={formExperience}
                    onChange={(e) => setFormExperience(e.target.value)}
                    placeholder={formRoleConfig.experiencePlaceholder}
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Current City / Location
                  </label>
                  <input
                    type="text"
                    value={formBranch}
                    onChange={(e) => setFormBranch(e.target.value)}
                    placeholder="e.g. Mumbai / Navi Mumbai / Pune"
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Current / Expected Salary (₹/month)
                  </label>
                  <input
                    type="text"
                    value={formLastSalary}
                    onChange={(e) => setFormLastSalary(e.target.value)}
                    placeholder={formRoleConfig.expectedSalaryPlaceholder}
                    className="form-input"
                  />
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Profile Rating (1-5 Stars)
                  </label>
                  <select
                    value={formRating}
                    onChange={(e) => setFormRating(Number(e.target.value))}
                    className="form-select"
                  >
                    <option value={5}>★★★★★ (5 Stars - Top Talent)</option>
                    <option value={4}>★★★★☆ (4 Stars - Strong Profile)</option>
                    <option value={3}>★★★☆☆ (3 Stars - Average)</option>
                    <option value={2}>★★☆☆☆ (2 Stars - Below Average)</option>
                    <option value={1}>★☆☆☆☆ (1 Star - Low Fit)</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                    Availability / Hiring Status
                  </label>
                  <select
                    value={formRehire}
                    onChange={(e) => setFormRehire(e.target.value as any)}
                    className="form-select"
                  >
                    <option value="Eligible">Available / Ready to Join</option>
                    <option value="Recommended">Priority / Top Talent</option>
                    <option value="Under Review">Under Review</option>
                    <option value="Do Not Rehire">Not Available</option>
                  </select>
                </div>
              </div>

              {formRecordType === 'Old Employee' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px', padding: '12px', backgroundColor: '#F8F9FA', border: '1px solid var(--cds-hairline)', borderRadius: '8px' }}>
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
                  <div style={{ gridColumn: '1 / -1' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                      Exit / Handover Notes (Optional)
                    </label>
                    <input
                      type="text"
                      value={formReason}
                      onChange={(e) => setFormReason(e.target.value)}
                      placeholder="e.g. Relocated / Clean handover"
                      className="form-input"
                    />
                  </div>
                </div>
              )}

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                  {formRoleConfig.skillsSectionLabel}
                </label>
                <SkillsAutocomplete
                  selectedSkills={formSkillsArray}
                  onChange={(skills) => setFormSkills(skills.join(', '))}
                  suggestions={formRoleConfig.suggestedSkills}
                  placeholder={`Type to add ${effectiveFormRole} skills (e.g. ${formRoleConfig.suggestedSkills.slice(0, 2).join(', ')})...`}
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)', display: 'block', marginBottom: '4px' }}>
                  Short Profile Summary ({effectiveFormRole})
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder={formRoleConfig.notesPlaceholder}
                  className="form-textarea"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => { setIsAddModalOpen(false); resetEmployeeForm(); }}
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
                  <span>{isSubmitting ? 'Saving...' : editingRecord ? 'Save Changes' : 'Save to Employee Bank'}</span>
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

      {/* 7. Bulk CSV Import Modal (2,000+ Employee Profiles) */}
      {isBulkCsvOpen && (
        <div className="modal-overlay" style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ maxWidth: '640px', width: '92%', padding: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '14px', marginBottom: '18px' }}>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: 500, color: 'var(--cds-ink)', margin: 0 }}>
                  Bulk Import Employee Profiles (CSV)
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
                  Import up to 5,000 employee profiles with experience, skills, and short summaries in one batch.
                </p>
              </div>
              <button
                onClick={() => { setIsBulkCsvOpen(false); setCsvPreviewRows([]); setCsvFileName(''); }}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--cds-ink-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F4F8FF', border: '1px solid #B3D4FF', borderRadius: '8px', padding: '12px 14px' }}>
                <span style={{ fontSize: '12px', color: '#0043CE' }}>
                  Need the exact CSV column format?
                </span>
                <button
                  type="button"
                  onClick={handleDownloadSampleCsv}
                  className="btn btn-secondary"
                  style={{ height: '30px', fontSize: '12px', padding: '0 10px' }}
                >
                  Download Sample CSV
                </button>
              </div>

              <div style={{ border: '1.5px dashed var(--cds-hairline)', borderRadius: '10px', padding: '24px', textAlign: 'center', backgroundColor: '#F8F9FA' }}>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleBulkCsvFileSelect}
                  style={{ fontSize: '13px' }}
                />
                {csvFileName && (
                  <div style={{ marginTop: '10px', fontSize: '13px', fontWeight: 600, color: '#0E6027' }}>
                    Loaded {csvPreviewRows.length} valid employee record(s) from {csvFileName}
                  </div>
                )}
              </div>

              {csvPreviewRows.length > 0 && (
                <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid var(--cds-hairline)', borderRadius: '8px', padding: '10px', fontSize: '12px' }}>
                  {csvPreviewRows.slice(0, 8).map((row, i) => (
                    <div key={i} style={{ padding: '4px 0', borderBottom: '1px solid #F0F0F0', display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{row.name}</strong>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>{row.position} · {row.yearsOfExperience || 0} yrs</span>
                    </div>
                  ))}
                  {csvPreviewRows.length > 8 && (
                    <div style={{ paddingTop: '6px', color: 'var(--cds-ink-muted)', fontStyle: 'italic' }}>
                      + {csvPreviewRows.length - 8} more record(s) ready to import...
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => { setIsBulkCsvOpen(false); setCsvPreviewRows([]); setCsvFileName(''); }}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={csvPreviewRows.length === 0 || isBulkImporting}
                  onClick={handleConfirmBulkCsvImport}
                  className="btn btn-primary"
                >
                  {isBulkImporting ? 'Importing...' : `Import ${csvPreviewRows.length} Employee(s)`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. Phone Photo Scan & Mobile Upload Modal */}
      {isPhoneUploadOpen && (
        <div className="modal-overlay" style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ maxWidth: '580px', width: '92%', padding: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '14px', marginBottom: '18px' }}>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#0E6027', marginBottom: '4px' }}>
                  MOBILE &amp; CAMERA OCR SCANNER
                </div>
                <h2 style={{ fontSize: '20px', fontWeight: 500, color: 'var(--cds-ink)', margin: 0 }}>
                  Upload Physical Resume Photos
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
                  Snap photos of paper resumes on your phone or pick photos from your gallery. AI reads the photo text and saves each employee profile.
                </p>
              </div>
              <button
                onClick={() => setIsPhoneUploadOpen(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--cds-ink-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Mode Selector: 1 Employee (Multi-Page) vs Multiple Different Resumes */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', backgroundColor: '#F4F4F4', padding: '4px', borderRadius: '8px' }}>
                <button
                  type="button"
                  onClick={() => setPhoneUploadMode('single_multipage')}
                  style={{
                    padding: '8px 10px',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    backgroundColor: phoneUploadMode === 'single_multipage' ? '#FFFFFF' : 'transparent',
                    color: phoneUploadMode === 'single_multipage' ? '#0F62FE' : 'var(--cds-ink-muted)',
                    boxShadow: phoneUploadMode === 'single_multipage' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
                  }}
                >
                  1 Employee (2+ Pages)
                </button>
                <button
                  type="button"
                  onClick={() => { setPhoneUploadMode('multiple_people'); setQueuedPageFiles([]); }}
                  style={{
                    padding: '8px 10px',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    backgroundColor: phoneUploadMode === 'multiple_people' ? '#FFFFFF' : 'transparent',
                    color: phoneUploadMode === 'multiple_people' ? '#0F62FE' : 'var(--cds-ink-muted)',
                    boxShadow: phoneUploadMode === 'multiple_people' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none'
                  }}
                >
                  Multiple Different People
                </button>
              </div>

              {/* Hidden Camera & Gallery Inputs */}
              <input
                ref={phoneCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  if (files.length === 0) return;
                  if (phoneUploadMode === 'single_multipage') {
                    setQueuedPageFiles(prev => [...prev, ...files]);
                    e.target.value = '';
                  } else {
                    setIsPhoneUploadOpen(false);
                    handleBulkResumesUpload(e);
                  }
                }}
                style={{ display: 'none' }}
              />
              <input
                ref={phoneGalleryInputRef}
                type="file"
                multiple
                accept="image/*,.jpg,.jpeg,.png,.webp"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  if (files.length === 0) return;
                  if (phoneUploadMode === 'single_multipage') {
                    setQueuedPageFiles(prev => [...prev, ...files]);
                    e.target.value = '';
                  } else {
                    setIsPhoneUploadOpen(false);
                    handleBulkResumesUpload(e);
                  }
                }}
                style={{ display: 'none' }}
              />

              {/* Direct Upload Actions */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <button
                  type="button"
                  onClick={() => phoneCameraInputRef.current?.click()}
                  className="btn btn-primary"
                  style={{ height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '13px' }}
                >
                  <Camera size={16} />
                  <span>{phoneUploadMode === 'single_multipage' ? `Snap Page ${queuedPageFiles.length + 1}` : 'Take Photo (Camera)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => phoneGalleryInputRef.current?.click()}
                  className="btn btn-secondary"
                  style={{ height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '13px' }}
                >
                  <UploadCloud size={16} />
                  <span>{phoneUploadMode === 'single_multipage' ? 'Add Pages from Gallery' : 'Select Photos (Multiple)'}</span>
                </button>
              </div>

              {/* Queued Pages for Single Multi-Page Resume */}
              {phoneUploadMode === 'single_multipage' && queuedPageFiles.length > 0 && (
                <div style={{ backgroundColor: '#DEFBE6', border: '1px solid #A7F0BA', borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 650, color: '#0E6027' }}>
                    {queuedPageFiles.length} Page(s) Queued for 1 Employee:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px', color: 'var(--cds-ink)' }}>
                    {queuedPageFiles.map((f, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#FFFFFF', padding: '6px 10px', borderRadius: '6px' }}>
                        <span>Page {idx + 1}: {f.name}</span>
                        <button
                          type="button"
                          onClick={() => setQueuedPageFiles(prev => prev.filter((_, i) => i !== idx))}
                          style={{ border: 'none', background: 'transparent', color: '#DA1E28', cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={isBulkResumesUploading}
                    onClick={async () => {
                      setIsBulkResumesUploading(true);
                      setSyncStatus(`Combining ${queuedPageFiles.length} page(s) & extracting 1 employee profile...`);
                      setIsPhoneUploadOpen(false);
                      try {
                        const res = await api.uploadMultiPageEmployeeResume(queuedPageFiles, 'External Database');
                        setSyncStatus(`Saved ${res.record.name} (${res.pagesCount} pages combined via ${res.engine}).`);
                        setQueuedPageFiles([]);
                        onRefresh();
                      } catch (err: any) {
                        alert('Multi-page scan failed: ' + (err?.message || 'Unknown error'));
                        setSyncStatus(null);
                      } finally {
                        setIsBulkResumesUploading(false);
                      }
                    }}
                    className="btn btn-primary"
                    style={{ height: '42px', fontSize: '13px', fontWeight: 650 }}
                  >
                    Combine {queuedPageFiles.length} Page(s) &amp; Save 1 Employee
                  </button>
                </div>
              )}

              {/* Open on Phone via Same Wi-Fi */}
              <div style={{ backgroundColor: '#F4F8FF', border: '1px solid #B3D4FF', borderRadius: '10px', padding: '14px 16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 650, color: '#0043CE', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Smartphone size={15} />
                  <span>Want to upload directly from your phone?</span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--cds-ink-muted)', margin: '0 0 10px', lineHeight: 1.45 }}>
                  1. Connect your phone to the <strong>same Wi-Fi</strong> as this computer.<br />
                  2. Open this link in your phone browser, then tap <strong>Phone Photo Scan → Take Photo</strong>:
                </p>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    readOnly
                    value={mobileLanUrl || 'Loading local Wi-Fi URL...'}
                    className="form-input"
                    style={{ flex: 1, height: '36px', fontSize: '12px', fontFamily: 'var(--font-mono)', backgroundColor: '#FFFFFF' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (mobileLanUrl) {
                        navigator.clipboard.writeText(mobileLanUrl);
                        setCopiedMobileUrl(true);
                        setTimeout(() => setCopiedMobileUrl(false), 2500);
                      }
                    }}
                    className="btn btn-secondary"
                    style={{ height: '36px', padding: '0 12px', fontSize: '12px', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    {copiedMobileUrl ? <Check size={14} color="#198038" /> : <Copy size={14} />}
                    <span>{copiedMobileUrl ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
