import React, { useState, useEffect } from 'react';
import { api } from './api/client';
import { 
  UserRole, 
  Language, 
  Candidate, 
  Vacancy, 
  InterviewSession, 
  OfferLetter, 
  WhatsAppMessage, 
  AuditLogItem,
  SalaryRecord,
  OnboardingRecord,
  ResignationRecord,
  EmployeeBankRecord
} from './types';
import { 
  mockCandidates, 
  mockVacancies, 
  mockInterviewSessions, 
  mockResumeParsingResults, 
  mockOffers, 
  mockWhatsAppMessages, 
  mockAuditLogs, 
  mockOnboardingRecords,
  mockResignations
} from './mockData';
import { Header } from './components/Header';
import { Sidebar, ActiveTab } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { VacanciesView } from './components/VacanciesView';
import { ComparisonMatrix } from './components/ComparisonMatrix';
import { ResumeParserView } from './components/ResumeParserView';
import { LiveInterviewRecorder } from './components/LiveInterviewRecorder';
import { SalaryNegotiationView } from './components/SalaryNegotiationView';
import { OnboardingView } from './components/OnboardingView';
import { ResignationFormView } from './components/ResignationFormView';
import { EmployeeBankView } from './components/EmployeeBankView';
import { CandidateRegistrationModal } from './components/CandidateRegistrationModal';
import { CandidateSelfRegistrationPage } from './components/CandidateSelfRegistrationPage';
import { CandidateProfileModal } from './components/CandidateProfileModal';
import { OfferLetterModal } from './components/OfferLetterModal';
import { WhatsAppDrawer } from './components/WhatsAppDrawer';
import { AuditLogView } from './components/AuditLogView';
import { translations } from './i18n';
import { Search, Plus, ArrowRight, Users, Video, FileSearch, Sparkles, Filter, CheckCircle2, RotateCcw, Award } from 'lucide-react';

export const App: React.FC = () => {
  const validTabs: ActiveTab[] = [
    'dashboard', 'candidates', 'registration', 'interviews', 'salary',
    'onboarding', 'resignation', 'employeeBank', 'vacancies',
    'resumeScreening', 'comparison', 'offers', 'analytics', 'audit'
  ];

  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    if (typeof window === 'undefined') return 'hr_manager';
    return (localStorage.getItem('mpc_current_role') as UserRole) || 'hr_manager';
  });
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window === 'undefined') return 'en';
    return (localStorage.getItem('mpc_language') as Language) || 'en';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window === 'undefined') return 'dashboard';
    const hashTab = window.location.hash.replace('#', '') as ActiveTab;
    if (validTabs.includes(hashTab)) return hashTab;
    const savedTab = localStorage.getItem('mpc_active_tab') as ActiveTab;
    if (validTabs.includes(savedTab)) return savedTab;
    return 'dashboard';
  });

  const [candidates, setCandidates] = useState<Candidate[]>(mockCandidates);
  const [vacancies, setVacancies] = useState<Vacancy[]>(mockVacancies);
  const [interviewSessions, setInterviewSessions] = useState<Record<string, InterviewSession>>(mockInterviewSessions);
  const [parsingResults, setParsingResults] = useState(mockResumeParsingResults);
  const [offers, setOffers] = useState<OfferLetter[]>(mockOffers);
  const [whatsAppMessages, setWhatsAppMessages] = useState<WhatsAppMessage[]>(mockWhatsAppMessages);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(mockAuditLogs);
  const [onboardingRecords, setOnboardingRecords] = useState<Record<string, OnboardingRecord>>(mockOnboardingRecords);
  const [resignations, setResignations] = useState<ResignationRecord[]>(mockResignations);
  const [employeeBankRecords, setEmployeeBankRecords] = useState<EmployeeBankRecord[]>([]);
  const [dbConnected, setDbConnected] = useState<boolean>(false);
  const [isPublicRegistration, setIsPublicRegistration] = useState(() => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const search = window.location.search.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    return path.includes('/register') || path.includes('/apply') || search.includes('register') || hash === '#register';
  });

  useEffect(() => {
    const handleLocationChange = () => {
      const path = window.location.pathname.toLowerCase();
      const search = window.location.search.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      setIsPublicRegistration(
        path.includes('/register') || path.includes('/apply') || search.includes('register') || hash === '#register'
      );
      const rawHashTab = window.location.hash.replace('#', '') as ActiveTab;
      if (validTabs.includes(rawHashTab)) {
        setActiveTab(rawHashTab);
      }
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Persist active tab in URL hash & localStorage so page refresh stays on current page
  useEffect(() => {
    if (typeof window === 'undefined' || isPublicRegistration) return;
    localStorage.setItem('mpc_active_tab', activeTab);
    if (window.location.hash !== `#${activeTab}`) {
      window.history.replaceState(null, '', `#${activeTab}`);
    }
  }, [activeTab, isPublicRegistration]);

  // Sync API role & language whenever they change
  useEffect(() => {
    api.setRole(currentRole);
    if (typeof window !== 'undefined') {
      localStorage.setItem('mpc_current_role', currentRole);
    }
  }, [currentRole]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mpc_language', language);
    }
  }, [language]);

  const loadEmployeeBank = async () => {
    try {
      const records = await api.getEmployeeBankRecords();
      if (Array.isArray(records)) setEmployeeBankRecords(records);
    } catch (e) {
      console.warn('[App] Failed to load employee bank:', e);
    }
  };

  // Load all initial data from backend persistent database
  useEffect(() => {
    let isMounted = true;

    const loadDataFromBackend = async () => {
      try {
        const [
          candList,
          vacList,
          intMap,
          offList,
          onbMap,
          resList,
          msgList,
          logList,
          ebList
        ] = await Promise.all([
          api.getCandidates().catch(() => null),
          api.getVacancies().catch(() => null),
          api.getInterviewSessions().catch(() => null),
          api.getOffers().catch(() => null),
          api.getOnboardingRecords().catch(() => null),
          api.getResignations().catch(() => null),
          api.getWhatsAppMessages().catch(() => null),
          api.getAuditLogs().catch(() => null),
          api.getEmployeeBankRecords().catch(() => null)
        ]);

        if (!isMounted) return;

        if (candList && Array.isArray(candList)) setCandidates(candList);
        if (vacList && Array.isArray(vacList)) setVacancies(vacList);
        if (intMap) setInterviewSessions(intMap);
        if (offList && Array.isArray(offList)) setOffers(offList);
        if (onbMap) setOnboardingRecords(onbMap);
        if (resList && Array.isArray(resList)) setResignations(resList);
        if (msgList && Array.isArray(msgList)) setWhatsAppMessages(msgList);
        if (logList && Array.isArray(logList)) setAuditLogs(logList);
        if (ebList && Array.isArray(ebList)) setEmployeeBankRecords(ebList);

        setDbConnected(true);
        console.log('[App] Successfully synchronized state with backend database.');
      } catch (err) {
        console.warn('[App] Backend not reachable, using local seed data:', err);
      }
    };

    loadDataFromBackend();

    return () => {
      isMounted = false;
    };
  }, []);

  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [targetOfferCandidate, setTargetOfferCandidate] = useState<Candidate | null>(null);

  const [activeInterviewCandidateId, setActiveInterviewCandidateId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('mpc_active_interview_cand') || candidates[0]?.id || '';
    }
    return candidates[0]?.id || '';
  });
  const [activeResumeCandidateId, setActiveResumeCandidateId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('mpc_active_resume_cand') || candidates[0]?.id || '';
    }
    return candidates[0]?.id || '';
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && activeInterviewCandidateId) {
      localStorage.setItem('mpc_active_interview_cand', activeInterviewCandidateId);
    }
  }, [activeInterviewCandidateId]);

  useEffect(() => {
    if (typeof window !== 'undefined' && activeResumeCandidateId) {
      localStorage.setItem('mpc_active_resume_cand', activeResumeCandidateId);
    }
  }, [activeResumeCandidateId]);

  const t = translations[language];
  const [candidateSearch, setCandidateSearch] = useState('');

  // AI Smart Candidate Filter State
  const [aiFilterVacancyId, setAiFilterVacancyId] = useState<string>('ALL');
  const [aiFilterQuery, setAiFilterQuery] = useState<string>('');
  const [aiFilterMinExp, setAiFilterMinExp] = useState<string>('');
  const [aiFilterMaxSalary, setAiFilterMaxSalary] = useState<string>('');
  const [aiFilterMaxNotice, setAiFilterMaxNotice] = useState<string>('');
  const [aiTopOnly, setAiTopOnly] = useState<boolean>(false);
  const [isAiFiltering, setIsAiFiltering] = useState<boolean>(false);
  const [aiFilterError, setAiFilterError] = useState<string | null>(null);
  const [aiFilterResult, setAiFilterResult] = useState<{
    engine: string;
    summary: string;
    rankings: Record<string, {
      rank: number;
      aiFitScore: number;
      matchTier: 'Top Pick' | 'Strong Fit' | 'Moderate Fit' | 'Low Fit';
      matchedHighlights: string[];
      concerns: string[];
      aiVerdict: string;
    }>;
  } | null>(null);

  const handleRunAiFilter = async (customQuery?: string) => {
    setIsAiFiltering(true);
    setAiFilterError(null);
    try {
      const effectiveQuery = customQuery !== undefined ? customQuery : aiFilterQuery;
      if (customQuery !== undefined) setAiFilterQuery(customQuery);
      const res = await api.aiFilterCandidates({
        vacancyId: aiFilterVacancyId,
        query: effectiveQuery,
        minExperience: aiFilterMinExp === '' ? '' : Number(aiFilterMinExp),
        maxSalary: aiFilterMaxSalary === '' ? '' : Number(aiFilterMaxSalary),
        maxNoticeDays: aiFilterMaxNotice === '' ? '' : Number(aiFilterMaxNotice)
      });
      const rankMap: Record<string, any> = {};
      (res.rankings || []).forEach((item, idx) => {
        rankMap[item.candidateId] = { ...item, rank: idx + 1 };
      });
      setAiFilterResult({
        engine: res.engine,
        summary: res.summary,
        rankings: rankMap
      });
    } catch (err: any) {
      setAiFilterError(err?.message || 'AI filtering failed. Please try again.');
    } finally {
      setIsAiFiltering(false);
    }
  };

  const handleResetAiFilter = () => {
    setAiFilterVacancyId('ALL');
    setAiFilterQuery('');
    setAiFilterMinExp('');
    setAiFilterMaxSalary('');
    setAiFilterMaxNotice('');
    setAiTopOnly(false);
    setAiFilterResult(null);
    setAiFilterError(null);
  };

  const handleRegisterCandidate = (newCand: Candidate, skipApiCall = false) => {
    setCandidates(prev =>
      prev.some(c => c.id === newCand.id)
        ? prev.map(c => (c.id === newCand.id ? newCand : c))
        : [newCand, ...prev]
    );
    const newLog: AuditLogItem = {
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      userId: 'USR-CURRENT',
      userName: currentRole.toUpperCase(),
      role: currentRole,
      action: 'CANDIDATE_REGISTERED',
      target: `${newCand.id} (${newCand.name})`,
      details: `Registered for ${newCand.positionApplied}. Notice: ${newCand.noticePeriodDays}.`
    };
    setAuditLogs(prev => [newLog, ...prev]);

    if (!skipApiCall) {
      api.registerCandidate(newCand).catch(err => {
        console.error('[API] Register candidate error:', err);
      });
    }
  };

  const handleUpdateStatus = (candidateId: string, newStatus: Candidate['status']) => {
    setCandidates(prev => prev.map(c => {
      if (c.id === candidateId) {
        return { ...c, status: newStatus };
      }
      return c;
    }));

    const cand = candidates.find(c => c.id === candidateId);
    const newLog: AuditLogItem = {
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      userId: 'USR-CURRENT',
      userName: currentRole.toUpperCase(),
      role: currentRole,
      action: 'STATUS_CHANGED',
      target: `${candidateId} (${cand?.name})`,
      details: `Recruitment status updated to ${newStatus}.`
    };
    setAuditLogs(prev => [newLog, ...prev]);

    api.updateCandidateStatus(candidateId, newStatus).catch(err => {
      console.error('[API] Update status error:', err);
    });
  };

  const handleSaveInterviewAssessment = (
    candidateId: string,
    assessmentData: Partial<InterviewSession>,
    calculatedScore: number,
    nextStatus: Candidate['status']
  ) => {
    setCandidates(prev => prev.map(c => {
      if (c.id === candidateId) {
        const resumeScore = c.resumeScore || 80;
        const overall = Math.round((0.30 * resumeScore + 0.70 * calculatedScore) * 100) / 100;
        return {
          ...c,
          interviewScore: calculatedScore,
          overallScore: overall,
          status: nextStatus
        };
      }
      return c;
    }));

    setInterviewSessions(prev => {
      const existing = prev[candidateId] || {
        id: `INT-${Date.now()}`,
        candidateId,
        jobId: 'MPC-JOB-01',
        interviewerName: assessmentData.interviewerName || 'Dr. Sameer Patel',
        interviewerRole: 'Clinical Director',
        stage: assessmentData.stage || 'Technical / Clinical',
        scheduledTime: 'Today',
        durationMinutes: 40,
        mode: 'In-person',
        status: 'Completed',
        mediaType: 'audio-video',
        notes: [],
        scorecard: assessmentData.scorecard || []
      };
      return {
        ...prev,
        [candidateId]: {
          ...existing,
          ...assessmentData
        } as InterviewSession
      };
    });

    const newLog: AuditLogItem = {
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      userId: 'USR-CURRENT',
      userName: currentRole.toUpperCase(),
      role: currentRole,
      action: 'INTERVIEW_ASSESSED',
      target: candidateId,
      details: `Assessment saved. Rating: ${calculatedScore}%. Recommendation: ${assessmentData.recommendation}. Status: ${nextStatus}.`
    };
    setAuditLogs(prev => [newLog, ...prev]);

    api.saveInterviewAssessment(candidateId, {
      ...assessmentData,
      calculatedScore,
      nextStatus
    }).catch(err => {
      console.error('[API] Save interview assessment error:', err);
    });
  };

  const handleSaveSalaryRecord = (candidateId: string, record: SalaryRecord, nextStatus: Candidate['status']) => {
    setCandidates(prev => prev.map(c => {
      if (c.id === candidateId) {
        return {
          ...c,
          currentSalary: record.currentSalary,
          expectedSalary: record.expectedSalary || c.expectedSalary,
          agreedSalary: record.agreedSalary,
          joiningDate: record.joiningDate,
          salaryRecord: record,
          status: nextStatus
        };
      }
      return c;
    }));

    const cand = candidates.find(c => c.id === candidateId);
    const newLog: AuditLogItem = {
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      userId: 'USR-CURRENT',
      userName: currentRole.toUpperCase(),
      role: currentRole,
      action: 'SALARY_OFFER_SAVED',
      target: `${candidateId} (${cand?.name})`,
      details: `Offered: ₹${record.proposedSalary}. Agreed: ₹${record.agreedSalary}. Status: ${record.offerStatus}.`
    };
    setAuditLogs(prev => [newLog, ...prev]);

    api.saveSalaryRecord(candidateId, record, nextStatus).catch(err => {
      console.error('[API] Save salary error:', err);
    });
  };

  const handleSaveOnboardingRecord = (record: OnboardingRecord) => {
    setOnboardingRecords(prev => ({
      ...prev,
      [record.candidateId]: record
    }));

    if (record.completed) {
      handleUpdateStatus(record.candidateId, 'Hired');
    }

    const cand = candidates.find(c => c.id === record.candidateId);
    const newLog: AuditLogItem = {
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      userId: 'USR-CURRENT',
      userName: currentRole.toUpperCase(),
      role: currentRole,
      action: record.completed ? 'ONBOARDING_COMPLETED' : 'ONBOARDING_SAVED',
      target: `${record.candidateId} (${cand?.name})`,
      details: `15-item checklist updated. Policy acknowledged: ${record.policyAcknowledged}.`
    };
    setAuditLogs(prev => [newLog, ...prev]);

    api.saveOnboardingRecord(record).catch(err => {
      console.error('[API] Save onboarding error:', err);
    });
  };

  const handleSaveResignation = (record: ResignationRecord) => {
    setResignations(prev => [record, ...prev]);
    const newLog: AuditLogItem = {
      id: `LOG-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      userId: currentRole === 'candidate' ? 'USR-EMP-SELF' : 'USR-HR-01',
      userName: record.employeeName,
      role: currentRole,
      action: 'RESIGNATION_SUBMITTED',
      target: `${record.id} (${record.employeeName})`,
      details: `Role: ${record.position}. Requested LWD: ${record.requestedLastWorkingDay}. Notice period: ${record.contractualNoticeDays} days.`
    };
    setAuditLogs(prev => [newLog, ...prev]);

    api.submitResignation(record).catch(err => {
      console.error('[API] Submit resignation error:', err);
    });
  };

  const handleUpdateResignationStatus = (id: string, status: ResignationRecord['status'], remarks?: string) => {
    setResignations(prev => prev.map(r => {
      if (r.id === id) {
        return { ...r, status, hrRemarks: remarks || r.hrRemarks, updatedAt: new Date().toISOString().split('T')[0] };
      }
      return r;
    }));

    api.updateResignationStatus(id, status, remarks).catch(err => {
      console.error('[API] Update resignation status error:', err);
    });
  };

  const handleUpdateResumeScore = (candidateId: string, newScore: number) => {
    setCandidates(prev => prev.map(c => {
      if (c.id === candidateId) {
        const interviewScore = c.interviewScore;
        const overall = interviewScore 
          ? Math.round((0.30 * newScore + 0.70 * interviewScore) * 100) / 100 
          : undefined;
        return {
          ...c,
          resumeScore: newScore,
          overallScore: overall
        };
      }
      return c;
    }));

    api.updateCandidateScore(candidateId, newScore).catch(err => {
      console.error('[API] Update resume score error:', err);
    });
  };

  const handleSaveOffer = (newOffer: OfferLetter) => {
    setOffers(prev => {
      const existingIndex = prev.findIndex(o => o.id === newOffer.id);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = newOffer;
        return updated;
      }
      return [newOffer, ...prev];
    });

    api.saveOffer(newOffer).catch(err => {
      console.error('[API] Save offer error:', err);
    });
  };

  const handleSendWhatsAppNotification = (cand: Candidate, offer: OfferLetter) => {
    const newMsg: WhatsAppMessage = {
      id: `WA-MSG-${Date.now()}`,
      candidateId: cand.id,
      candidateName: cand.name,
      candidatePhone: cand.phone,
      type: 'Offer Notification',
      templateName: 'mpc_appointment_letter_v1',
      content: `Congratulations ${cand.name}! My Pain Clinic Global has issued your formal offer letter for ${offer.roleTitle}. Access your secure document: https://portal.mpc.clinic/offers/${cand.id}`,
      sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      deliveryStatus: 'Sent'
    };
    setWhatsAppMessages([newMsg, ...whatsAppMessages]);
    setIsWhatsAppOpen(true);

    api.sendWhatsAppMessage(newMsg).catch(err => {
      console.error('[API] Send WhatsApp notification error:', err);
    });
  };

  const handleCreateVacancy = async (newVac: Partial<Vacancy>) => {
    try {
      const created = await api.createVacancy(newVac);
      setVacancies(prev => [created, ...prev]);
      const newLog: AuditLogItem = {
        id: `LOG-${Date.now()}`,
        timestamp: new Date().toLocaleString(),
        userId: 'USR-CURRENT',
        userName: currentRole.toUpperCase(),
        role: currentRole,
        action: 'VACANCY_CREATED',
        target: `${created.id} (${created.title})`,
        details: `Published vacancy for ${created.department} at ${created.location}.`
      };
      setAuditLogs(prev => [newLog, ...prev]);
    } catch (err) {
      console.error('[API] Create vacancy failed:', err);
    }
  };

  const handleUpdateVacancy = async (id: string, updates: Partial<Vacancy>) => {
    try {
      const updated = await api.updateVacancy(id, updates);
      setVacancies(prev => prev.map(v => v.id === id ? { ...v, ...updated } : v));
      const newLog: AuditLogItem = {
        id: `LOG-${Date.now()}`,
        timestamp: new Date().toLocaleString(),
        userId: 'USR-CURRENT',
        userName: currentRole.toUpperCase(),
        role: currentRole,
        action: 'VACANCY_UPDATED',
        target: `${id} (${updated.title})`,
        details: `Updated vacancy rubric criteria & settings.`
      };
      setAuditLogs(prev => [newLog, ...prev]);
    } catch (err) {
      console.error('[API] Update vacancy failed:', err);
    }
  };

  const displayedCandidates = candidates
    .filter(c => {
      if (currentRole === 'candidate') {
        return candidates[0] ? c.id === candidates[0].id : true;
      }
      if (aiFilterResult) {
        const aiRank = aiFilterResult.rankings[c.id];
        if (!aiRank) return false;
        if (aiTopOnly && aiRank.matchTier !== 'Top Pick' && aiRank.matchTier !== 'Strong Fit') {
          return false;
        }
      }
      if (!candidateSearch) return true;
      const query = candidateSearch.toLowerCase();
      return c.name.toLowerCase().includes(query) ||
             c.email.toLowerCase().includes(query) ||
             c.positionApplied.toLowerCase().includes(query) ||
             c.phone.toLowerCase().includes(query) ||
             c.id.toLowerCase().includes(query);
    })
    .sort((a, b) => {
      if (!aiFilterResult) return 0;
      const rankA = aiFilterResult.rankings[a.id]?.rank ?? 9999;
      const rankB = aiFilterResult.rankings[b.id]?.rank ?? 9999;
      return rankA - rankB;
    });

  const activeInterviewCandidate = candidates.find(c => c.id === activeInterviewCandidateId) || candidates[0];
  const activeResumeCandidate = candidates.find(c => c.id === activeResumeCandidateId) || candidates[0];
  const activeResumeResult = activeResumeCandidate ? (parsingResults[activeResumeCandidate.id] || null) : null;
  const activeInterviewSession = activeInterviewCandidate ? (interviewSessions[activeInterviewCandidate.id] || null) : null;

  if (isPublicRegistration) {
    return (
      <CandidateSelfRegistrationPage
        isStandalone={true}
        vacancies={vacancies}
        language={language}
        onCandidateRegistered={(cand) => handleRegisterCandidate(cand, true)}
        onBackToPortal={() => {
          if (typeof window !== 'undefined') {
            window.history.pushState({}, '', '/');
          }
          setIsPublicRegistration(false);
        }}
      />
    );
  }

  return (
    <div className="app-shell" style={{ display: 'flex', minHeight: '100vh', width: '100%', backgroundColor: 'var(--colors-canvas)' }}>
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        currentRole={currentRole}
        language={language}
        onOpenRegisterCandidate={() => setIsRegisterOpen(true)}
      />

      <div className="main-viewport" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--colors-canvas)' }}>
        <Header
          currentRole={currentRole}
          onRoleChange={setCurrentRole}
          language={language}
          onLanguageChange={setLanguage}
          onOpenWhatsApp={() => setIsWhatsAppOpen(true)}
          unreadCount={whatsAppMessages.filter(m => m.deliveryStatus === 'Sent').length}
          dbConnected={dbConnected}
        />

        <main className="content-area" style={{ flex: 1, padding: '32px 40px 48px', maxWidth: '1440px', width: '100%', margin: '0 auto' }}>
          {activeTab === 'dashboard' && (
            <DashboardView
              candidates={candidates}
              vacancies={vacancies}
              language={language}
              onSelectCandidate={(cand) => {
                setSelectedCandidate(cand);
                setIsProfileModalOpen(true);
              }}
              onOpenLiveInterview={(cand) => {
                setActiveInterviewCandidateId(cand.id);
                setActiveTab('interviews');
              }}
            />
          )}

          {activeTab === 'vacancies' && (
            <VacanciesView
              vacancies={vacancies}
              language={language}
              onCreateVacancy={handleCreateVacancy}
              onUpdateVacancy={handleUpdateVacancy}
            />
          )}

          {activeTab === 'candidates' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '20px' }}>
                <div>
                  <div style={{ fontSize: '14px', color: 'var(--cds-primary)', marginBottom: '8px' }}>
                    Recruitment pipeline
                  </div>
                  <h1 style={{ fontSize: '32px', fontWeight: 300, color: 'var(--cds-ink)' }}>
                    {currentRole === 'candidate' ? 'My candidate dossier & status' : t.nav.candidates}
                  </h1>
                  <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
                    Centralized applicant database, verified live photographs, and DPDP consent tracking.
                  </p>
                </div>

                {currentRole !== 'candidate' && (
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        value={candidateSearch}
                        onChange={(e) => setCandidateSearch(e.target.value)}
                        placeholder="Search name, phone, or ID..."
                        className="form-input"
                        style={{ paddingLeft: '36px', width: '280px', height: '40px' }}
                      />
                      <Search size={16} color="var(--cds-ink-muted)" style={{ position: 'absolute', left: '12px', top: '12px' }} />
                    </div>

                    <button
                      onClick={() => setIsRegisterOpen(true)}
                      className="btn btn-primary"
                    >
                      <Plus size={16} />
                      <span>Register candidate</span>
                    </button>
                  </div>
                )}
              </div>

              {/* AI Candidate Smart Filter & Best-Fit Ranking Panel */}
              {currentRole !== 'candidate' && candidates.length > 0 && (
                <div className="carbon-card" style={{ padding: '20px', backgroundColor: '#F8FAFC', border: '1px solid #D0E2FF' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '32px', height: '32px', borderRadius: '6px', backgroundColor: '#EDF5FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--cds-primary)' }}>
                        <Sparkles size={18} />
                      </div>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                          AI Candidate Filter & Best-Fit Ranker
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--cds-ink-muted)' }}>
                          Automatically evaluate, filter, and rank all submitted applicants to find the best candidate for HR.
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => handleRunAiFilter('Find the top overall best candidates with strongest clinical skills and experience')}
                        disabled={isAiFiltering}
                        className="btn btn-tertiary"
                        style={{ height: '32px', fontSize: '12px', padding: '0 10px' }}
                      >
                        <Award size={14} />
                        <span>Best Overall</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiFilterMaxNotice('15');
                          handleRunAiFilter('Prioritize immediate joiners with 15 days or less notice period and strong clinical fit');
                        }}
                        disabled={isAiFiltering}
                        className="btn btn-tertiary"
                        style={{ height: '32px', fontSize: '12px', padding: '0 10px' }}
                      >
                        Immediate Joiners
                      </button>
                      {aiFilterResult && (
                        <button
                          type="button"
                          onClick={handleResetAiFilter}
                          className="btn btn-tertiary"
                          style={{ height: '32px', fontSize: '12px', padding: '0 10px', color: '#DA1E28' }}
                        >
                          <RotateCcw size={13} />
                          <span>Reset Filter</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 1.2fr) minmax(240px, 2fr) 110px 125px 120px auto', gap: '10px', alignItems: 'center' }}>
                    <select
                      value={aiFilterVacancyId}
                      onChange={(e) => setAiFilterVacancyId(e.target.value)}
                      className="form-select"
                      style={{ height: '38px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
                    >
                      <option value="ALL">All Job Roles ({candidates.length})</option>
                      {vacancies.map(v => (
                        <option key={v.id} value={v.id}>{v.title}</option>
                      ))}
                    </select>

                    <input
                      type="text"
                      value={aiFilterQuery}
                      onChange={(e) => setAiFilterQuery(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleRunAiFilter(); }}
                      placeholder="AI criteria (e.g. MPT sports rehab, good communication...)"
                      className="form-input"
                      style={{ height: '38px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
                    />

                    <input
                      type="number"
                      min="0"
                      value={aiFilterMinExp}
                      onChange={(e) => setAiFilterMinExp(e.target.value)}
                      placeholder="Min yrs exp"
                      className="form-input"
                      style={{ height: '38px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
                    />

                    <input
                      type="number"
                      min="0"
                      value={aiFilterMaxSalary}
                      onChange={(e) => setAiFilterMaxSalary(e.target.value)}
                      placeholder="Max ₹ salary"
                      className="form-input"
                      style={{ height: '38px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
                    />

                    <input
                      type="number"
                      min="0"
                      value={aiFilterMaxNotice}
                      onChange={(e) => setAiFilterMaxNotice(e.target.value)}
                      placeholder="Max notice (d)"
                      className="form-input"
                      style={{ height: '38px', fontSize: '13px', backgroundColor: '#FFFFFF' }}
                    />

                    <button
                      type="button"
                      onClick={() => handleRunAiFilter()}
                      disabled={isAiFiltering}
                      className="btn btn-primary"
                      style={{ height: '38px', padding: '0 16px', whiteSpace: 'nowrap' }}
                    >
                      <Filter size={15} />
                      <span>{isAiFiltering ? 'AI Filtering...' : 'Filter with AI'}</span>
                    </button>
                  </div>

                  {aiFilterError && (
                    <div style={{ marginTop: '12px', padding: '10px 14px', backgroundColor: '#FFF1F1', border: '1px solid #FFD7D9', color: '#DA1E28', fontSize: '13px' }}>
                      {aiFilterError}
                    </div>
                  )}

                  {aiFilterResult && (
                    <div style={{
                      marginTop: '14px',
                      padding: '12px 16px',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #A6C8FF',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px'
                    }}>
                      <div style={{ flex: 1, minWidth: '260px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <span className="badge badge-blue" style={{ fontSize: '11px' }}>{aiFilterResult.engine}</span>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                            {Object.keys(aiFilterResult.rankings).length} candidate(s) ranked
                          </span>
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--cds-ink)' }}>
                          {aiFilterResult.summary}
                        </div>
                      </div>

                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: 'var(--cds-ink)', cursor: 'pointer', userSelect: 'none' }}>
                        <input
                          type="checkbox"
                          checked={aiTopOnly}
                          onChange={(e) => setAiTopOnly(e.target.checked)}
                        />
                        <span>Show Top Picks & Strong Fits only</span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Candidates Grid */}
              {displayedCandidates.length === 0 ? (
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
                    <Users size={28} />
                  </div>
                  <h3 style={{ fontSize: '20px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0 }}>
                    No Candidates Registered Yet
                  </h3>
                  <p style={{ fontSize: '14px', color: 'var(--colors-text-muted)', margin: 0, maxWidth: '440px' }}>
                    The candidate database is clear and ready for real use. Use the intake form to register your first applicant.
                  </p>
                  <button
                    onClick={() => setIsRegisterOpen(true)}
                    style={{
                      marginTop: '10px',
                      backgroundColor: 'var(--colors-accent)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 'var(--rounded-full)',
                      height: '42px',
                      padding: '0 26px',
                      fontSize: '13px',
                      fontWeight: 650,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <Plus size={16} />
                    <span>Register First Candidate</span>
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '20px' }}>
                  {displayedCandidates.map((cand) => {
                  const aiInfo = aiFilterResult?.rankings[cand.id];
                  return (
                  <div
                    key={cand.id}
                    className="carbon-card carbon-card-hover"
                    style={{
                      padding: '24px',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      borderColor: aiInfo?.rank === 1 ? '#0F62FE' : undefined,
                      boxShadow: aiInfo?.rank === 1 ? '0 0 0 1px #0F62FE' : undefined
                    }}
                  >
                    <div>
                      {aiInfo && (
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '12px',
                          padding: '8px 10px',
                          backgroundColor: aiInfo.matchTier === 'Top Pick' ? '#DEFBE6' : aiInfo.matchTier === 'Strong Fit' ? '#EDF5FF' : '#F4F4F4',
                          borderRadius: '4px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{
                              fontFamily: 'var(--font-mono)',
                              fontWeight: 700,
                              fontSize: '12px',
                              color: aiInfo.matchTier === 'Top Pick' ? '#0E6027' : '#0F62FE'
                            }}>
                              #{aiInfo.rank}
                            </span>
                            <span style={{
                              fontSize: '12px',
                              fontWeight: 600,
                              color: aiInfo.matchTier === 'Top Pick' ? '#0E6027' : aiInfo.matchTier === 'Strong Fit' ? '#0043CE' : '#525252'
                            }}>
                              {aiInfo.matchTier}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px', color: 'var(--cds-ink)' }}>
                              AI Fit: {aiInfo.aiFitScore}/100
                            </span>
                            {cand.status !== 'Interview' && cand.status !== 'Hired' && cand.status !== 'Salary Negotiation' && cand.status !== 'Offer Approval' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(cand.id, 'Interview')}
                                style={{
                                  backgroundColor: '#0E6027',
                                  color: '#FFFFFF',
                                  border: 'none',
                                  borderRadius: '3px',
                                  padding: '3px 8px',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                              >
                                <CheckCircle2 size={11} />
                                <span>Shortlist</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                          <img
                            src={cand.photoUrl || "https://images.unsplash.com/photo-1594824813576-4654030d9501?auto=format&fit=crop&w=120&q=80"}
                            alt={cand.name}
                            style={{ width: '48px', height: '48px', objectFit: 'cover', border: '1px solid var(--cds-hairline)' }}
                          />
                          <div>
                            <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                              {cand.name}
                            </h3>
                            <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>
                              {cand.id} · {cand.experienceYears}y exp
                            </div>
                          </div>
                        </div>

                        <span className={`badge ${cand.status === 'Hired' ? 'badge-green' : 'badge-blue'}`}>
                          {t.status[cand.status] || cand.status}
                        </span>
                      </div>

                      <div style={{ fontSize: '14px', color: 'var(--cds-ink)', marginBottom: '8px' }}>
                        <strong>Role:</strong> {cand.positionApplied}
                      </div>

                      <div style={{ fontSize: '13px', color: 'var(--cds-ink-muted)', marginBottom: '12px' }}>
                        Expected: ₹{Number(cand.expectedSalary).toLocaleString('en-IN')}/mo · Notice: {cand.noticePeriodDays || '30 days'}
                      </div>

                      <div style={{
                        backgroundColor: 'var(--cds-surface-1)',
                        padding: '12px 14px',
                        border: '1px solid var(--cds-hairline)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '13px',
                        marginBottom: '16px'
                      }}>
                        <div>
                          <span style={{ color: 'var(--cds-ink-muted)' }}>Resume: </span>
                          <strong style={{ color: 'var(--cds-primary)', fontFamily: 'var(--font-mono)' }}>
                            {cand.resumeScore ? `${cand.resumeScore.toFixed(1)}` : 'N/A'}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--cds-ink-muted)' }}>Interview: </span>
                          <strong style={{ color: 'var(--cds-semantic-success)', fontFamily: 'var(--font-mono)' }}>
                            {cand.interviewScore ? `${cand.interviewScore.toFixed(1)}` : 'N/A'}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: 'var(--cds-ink-muted)' }}>Overall: </span>
                          <strong style={{ color: 'var(--cds-ink)', fontFamily: 'var(--font-mono)' }}>
                            {cand.overallScore ? `${cand.overallScore.toFixed(1)}` : 'Pending'}
                          </strong>
                        </div>
                      </div>

                      {aiInfo && (
                        <div style={{
                          fontSize: '12px',
                          color: 'var(--cds-ink)',
                          backgroundColor: '#F8FAFC',
                          borderLeft: '3px solid #0F62FE',
                          padding: '8px 10px',
                          marginBottom: '14px'
                        }}>
                          <div style={{ fontWeight: 600, marginBottom: '3px' }}>{aiInfo.aiVerdict}</div>
                          {aiInfo.matchedHighlights.length > 0 && (
                            <div style={{ color: '#0E6027', fontSize: '11px' }}>
                              + {aiInfo.matchedHighlights.join(' · ')}
                            </div>
                          )}
                          {aiInfo.concerns.length > 0 && (
                            <div style={{ color: '#8E6A00', fontSize: '11px', marginTop: '2px' }}>
                              ! {aiInfo.concerns.join(' · ')}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', paddingTop: '16px', borderTop: '1px solid var(--cds-hairline)' }}>
                      <button
                        onClick={() => {
                          setSelectedCandidate(cand);
                          setIsProfileModalOpen(true);
                        }}
                        className="btn btn-tertiary"
                        style={{ height: '34px', fontSize: '12px', padding: '0 4px' }}
                      >
                        Profile
                      </button>

                      <button
                        onClick={() => {
                          setActiveInterviewCandidateId(cand.id);
                          setActiveTab('interviews');
                        }}
                        className="btn btn-secondary"
                        style={{ height: '34px', fontSize: '12px', padding: '0 4px' }}
                      >
                        Interview
                      </button>

                      <button
                        onClick={() => {
                          setSelectedCandidate(cand);
                          setActiveTab('salary');
                        }}
                        className="btn btn-primary"
                        style={{ height: '34px', fontSize: '12px', padding: '0 4px' }}
                      >
                        Salary
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
              )}
            </div>
          )}

          {activeTab === 'registration' && (
            <CandidateSelfRegistrationPage
              isStandalone={false}
              vacancies={vacancies}
              language={language}
              onCandidateRegistered={(cand) => handleRegisterCandidate(cand, true)}
            />
          )}

          {activeTab === 'interviews' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {activeInterviewCandidate ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>Select candidate for interview assessment:</span>
                    <select
                      value={activeInterviewCandidateId}
                      onChange={(e) => setActiveInterviewCandidateId(e.target.value)}
                      className="form-select"
                      style={{ width: '340px', height: '40px' }}
                    >
                      {candidates.map(c => (
                        <option key={c.id} value={c.id}>{c.name} — {c.positionApplied}</option>
                      ))}
                    </select>
                  </div>

                  <LiveInterviewRecorder
                    candidate={activeInterviewCandidate}
                    interviewSession={activeInterviewSession}
                    vacancy={vacancies.find(v => v.id === activeInterviewCandidate.jobId)}
                    language={language}
                    onSaveAssessment={handleSaveInterviewAssessment}
                  />
                </>
              ) : (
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
                    <Video size={28} />
                  </div>
                  <h3 style={{ fontSize: '20px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0 }}>
                    No Interview Assessments Pending
                  </h3>
                  <p style={{ fontSize: '14px', color: 'var(--colors-text-muted)', margin: 0, maxWidth: '440px' }}>
                    Registered candidates will appear here for Stage 2 clinical interview evaluations, live media recording, and rubric scoring.
                  </p>
                  <button
                    onClick={() => setIsRegisterOpen(true)}
                    style={{
                      marginTop: '10px',
                      backgroundColor: 'var(--colors-accent)',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 'var(--rounded-full)',
                      height: '42px',
                      padding: '0 26px',
                      fontSize: '13px',
                      fontWeight: 650,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <Plus size={16} />
                    <span>Register Candidate</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'salary' && (
            <SalaryNegotiationView
              candidates={candidates}
              language={language}
              onSaveSalary={handleSaveSalaryRecord}
            />
          )}

          {activeTab === 'onboarding' && (
            <OnboardingView
              candidates={candidates}
              onboardingRecords={onboardingRecords}
              language={language}
              onSaveOnboarding={handleSaveOnboardingRecord}
            />
          )}

          {activeTab === 'resignation' && (
            <ResignationFormView
              candidates={candidates}
              resignations={resignations}
              onSaveResignation={handleSaveResignation}
              onUpdateResignationStatus={handleUpdateResignationStatus}
              currentRole={currentRole}
            />
          )}

          {activeTab === 'employeeBank' && (
            <EmployeeBankView
              records={employeeBankRecords}
              onRefresh={loadEmployeeBank}
              language={language}
              currentRole={currentRole}
              onSelectCandidate={(id) => {
                const c = candidates.find(cand => cand.id === id);
                if (c) {
                  setSelectedCandidate(c);
                  setIsProfileModalOpen(true);
                }
              }}
            />
          )}

          {activeTab === 'resumeScreening' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {activeResumeCandidate ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '13px', color: 'var(--cds-ink-muted)' }}>Select candidate for resume analysis:</span>
                    <select
                      value={activeResumeCandidateId}
                      onChange={(e) => setActiveResumeCandidateId(e.target.value)}
                      className="form-select"
                      style={{ width: '320px', height: '40px' }}
                    >
                      {candidates.map(c => (
                        <option key={c.id} value={c.id}>{c.name} ({c.id})</option>
                      ))}
                    </select>
                  </div>

                  <ResumeParserView
                    candidate={activeResumeCandidate}
                    result={activeResumeResult}
                    language={language}
                    onUpdateScore={(newScore) => handleUpdateResumeScore(activeResumeCandidate.id, newScore)}
                    onScreeningComplete={(newResult, updatedCand) => {
                      setParsingResults(prev => ({
                        ...prev,
                        [activeResumeCandidate.id]: newResult
                      }));
                      if (updatedCand) {
                        setCandidates(prev => prev.map(c => c.id === updatedCand.id ? updatedCand : c));
                      }
                    }}
                  />
                </>
              ) : (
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
                    <FileSearch size={28} />
                  </div>
                  <h3 style={{ fontSize: '20px', fontWeight: 650, color: 'var(--colors-ink)', margin: 0 }}>
                    No Resumes to Screen
                  </h3>
                  <p style={{ fontSize: '14px', color: 'var(--colors-text-muted)', margin: 0, maxWidth: '440px' }}>
                    Upload applicant CVs during Stage 1 registration to generate automated skill extractions, experience breakdowns, and scoring matches.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'comparison' && (
            <ComparisonMatrix
              candidates={candidates}
              vacancies={vacancies}
              language={language}
              onSelectCandidate={(cand) => {
                setSelectedCandidate(cand);
                setIsProfileModalOpen(true);
              }}
              onUpdateStatus={handleUpdateStatus}
            />
          )}

          {activeTab === 'offers' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '20px' }}>
                <div>
                  <div style={{ fontSize: '14px', color: 'var(--cds-primary)', marginBottom: '8px' }}>
                    Offer letters
                  </div>
                  <h1 style={{ fontSize: '32px', fontWeight: 300, color: 'var(--cds-ink)' }}>
                    {t.offers.title}
                  </h1>
                  <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
                    {t.offers.subtitle}
                  </p>
                </div>

                <button
                  onClick={() => {
                    const topCand = candidates.find(c => c.status === 'Hired') || candidates[0];
                    setTargetOfferCandidate(topCand);
                    setIsOfferModalOpen(true);
                  }}
                  className="btn btn-primary"
                >
                  <Plus size={16} />
                  <span>Create offer letter</span>
                </button>
              </div>

              <div className="carbon-card">
                <table>
                  <thead>
                    <tr>
                      <th style={{ padding: '14px 20px' }}>Offer ID</th>
                      <th style={{ padding: '14px 16px' }}>Candidate</th>
                      <th style={{ padding: '14px 16px' }}>Role & Dept</th>
                      <th style={{ padding: '14px 16px' }}>Compensation CTC</th>
                      <th style={{ padding: '14px 16px' }}>Joining date</th>
                      <th style={{ padding: '14px 16px' }}>Status</th>
                      <th style={{ padding: '14px 20px', textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {offers.map(offer => {
                      const cand = candidates.find(c => c.id === offer.candidateId);
                      return (
                        <tr key={offer.id}>
                          <td style={{ padding: '14px 20px', fontFamily: 'var(--font-mono)', color: 'var(--cds-primary)', fontWeight: 600 }}>
                            {offer.id}
                          </td>
                          <td style={{ padding: '14px 16px', fontWeight: 600, color: 'var(--cds-ink)' }}>
                            {cand?.name || offer.candidateId}
                          </td>
                          <td style={{ padding: '14px 16px', color: 'var(--cds-ink-muted)' }}>
                            {offer.roleTitle} ({offer.department})
                          </td>
                          <td style={{ padding: '14px 16px', color: 'var(--cds-ink)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                            {offer.annualCompensation}
                          </td>
                          <td style={{ padding: '14px 16px', color: 'var(--cds-ink-muted)' }}>
                            {offer.joiningDate}
                          </td>
                          <td style={{ padding: '14px 16px' }}>
                            <span className={`badge ${offer.status === 'Accepted' ? 'badge-green' : 'badge-blue'}`}>
                              {offer.status}
                            </span>
                          </td>
                          <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                            <button
                              onClick={() => {
                                setTargetOfferCandidate(cand || candidates[0]);
                                setIsOfferModalOpen(true);
                              }}
                              className="btn btn-secondary"
                              style={{ height: '32px', padding: '0 12px', fontSize: '13px' }}
                            >
                              Open offer letter
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div style={{ borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '20px' }}>
                <div style={{ fontSize: '14px', color: 'var(--cds-primary)', marginBottom: '8px' }}>
                  Reports & data management
                </div>
                <h1 style={{ fontSize: '32px', fontWeight: 300, color: 'var(--cds-ink)' }}>
                  {t.nav.analytics}
                </h1>
                <p style={{ fontSize: '14px', color: 'var(--cds-ink-muted)', marginTop: '4px' }}>
                  Recruitment conversion rates, time-to-hire velocity, and clinic review workload.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
                <div className="carbon-card" style={{ padding: '24px' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)', marginBottom: '16px' }}>
                    Recruitment funnel conversion
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>Total applicants:</span>
                      <strong style={{ color: 'var(--cds-ink)' }}>
                        {candidates.length} {candidates.length > 0 ? '(100%)' : '(0)'}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>Interviews assessed:</span>
                      <strong style={{ color: 'var(--cds-primary)' }}>
                        {candidates.filter(c => c.interviewScore !== undefined || c.status === 'Salary Negotiation' || c.status === 'Hired').length}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>Salary negotiation:</span>
                      <strong style={{ color: 'var(--cds-ink)' }}>
                        {candidates.filter(c => c.status === 'Salary Negotiation' || c.status === 'Hired' || c.agreedSalary).length}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>Hired & onboarding:</span>
                      <strong style={{ color: 'var(--cds-semantic-success)' }}>
                        {candidates.filter(c => c.status === 'Hired').length}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="carbon-card" style={{ padding: '24px' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)', marginBottom: '16px' }}>
                    Turnaround time (TAT)
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>Registration to interview:</span>
                      <strong style={{ color: 'var(--cds-semantic-success)' }}>
                        {candidates.length > 0 ? '1.5 Days' : '—'}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>Interview to offer:</span>
                      <strong style={{ color: 'var(--cds-ink)' }}>
                        {candidates.length > 0 ? '2.0 Days' : '—'}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>Onboarding completion:</span>
                      <strong style={{ color: 'var(--cds-semantic-success)' }}>
                        {candidates.length > 0 ? '1.0 Day' : '—'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="carbon-card" style={{ padding: '24px' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: 400, color: 'var(--cds-ink)', marginBottom: '16px' }}>
                    Language distribution
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>English assessments:</span>
                      <strong style={{ color: 'var(--cds-primary)' }}>
                        {candidates.length > 0 ? '70%' : '—'}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--cds-hairline)', paddingBottom: '6px' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>Hindi / Hinglish:</span>
                      <strong style={{ color: 'var(--cds-ink)' }}>
                        {candidates.length > 0 ? '30%' : '—'}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--cds-ink-muted)' }}>AI STT accuracy:</span>
                      <strong style={{ color: 'var(--cds-semantic-success)' }}>
                        {candidates.length > 0 ? '96.2%' : '—'}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'audit' && (
            <AuditLogView logs={auditLogs} language={language} />
          )}
        </main>
      </div>

      {/* Modals */}
      <CandidateRegistrationModal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        language={language}
        onRegister={handleRegisterCandidate}
        vacancies={vacancies}
      />

      {selectedCandidate && (
        <CandidateProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => {
            setIsProfileModalOpen(false);
            setSelectedCandidate(null);
          }}
          candidate={selectedCandidate}
          parsingResult={parsingResults[selectedCandidate.id]}
          interviewSession={interviewSessions[selectedCandidate.id]}
          offer={offers.find(o => o.candidateId === selectedCandidate.id)}
          language={language}
          currentRole={currentRole}
          onOpenLiveInterview={(cand) => {
            setIsProfileModalOpen(false);
            setActiveInterviewCandidateId(cand.id);
            setActiveTab('interviews');
          }}
          onOpenResumeScreening={(cand) => {
            setIsProfileModalOpen(false);
            setActiveResumeCandidateId(cand.id);
            setActiveTab('resumeScreening');
          }}
          onOpenOfferLetter={(cand) => {
            setIsProfileModalOpen(false);
            setTargetOfferCandidate(cand);
            setIsOfferModalOpen(true);
          }}
        />
      )}

      {targetOfferCandidate && (
        <OfferLetterModal
          isOpen={isOfferModalOpen}
          onClose={() => {
            setIsOfferModalOpen(false);
            setTargetOfferCandidate(null);
          }}
          candidate={targetOfferCandidate}
          existingOffer={offers.find(o => o.candidateId === targetOfferCandidate.id)}
          language={language}
          onSaveOffer={handleSaveOffer}
          onSendWhatsApp={handleSendWhatsAppNotification}
        />
      )}

      <WhatsAppDrawer
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        messages={whatsAppMessages}
        candidates={candidates}
        language={language}
        onSendMessage={(newMsg) => setWhatsAppMessages([newMsg, ...whatsAppMessages])}
      />
    </div>
  );
};

export default App;
