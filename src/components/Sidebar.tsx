import React from 'react';
import { UserRole, Language } from '../types';
import { translations } from '../i18n';
import {
  LayoutDashboard,
  Briefcase,
  Users,
  FileSearch,
  Video,
  BarChart3,
  FileCheck2,
  PieChart,
  ShieldAlert,
  Plus,
  DollarSign,
  UserCheck2,
  UserPlus,
  LogOut,
  Building2,
  Database
} from 'lucide-react';

export type ActiveTab = 
  | 'dashboard' 
  | 'candidates' 
  | 'registration'
  | 'interviews' 
  | 'salary'
  | 'onboarding'
  | 'resignation'
  | 'employeeBank'
  | 'vacancies' 
  | 'resumeScreening' 
  | 'evaluations' 
  | 'comparison' 
  | 'offers' 
  | 'analytics' 
  | 'audit';

interface SidebarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  currentRole: UserRole;
  language: Language;
  onOpenRegisterCandidate: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  currentRole,
  language,
  onOpenRegisterCandidate
}) => {
  const t = translations[language];

  const isCandidate = currentRole === 'candidate';
  const isInterviewer = currentRole === 'interviewer';

  const navItems = [
    {
      id: 'dashboard' as ActiveTab,
      label: t.nav.dashboard,
      icon: <LayoutDashboard size={16} />,
      visible: true
    },
    {
      id: 'candidates' as ActiveTab,
      label: isCandidate ? 'My Application' : t.nav.candidates,
      icon: <Users size={16} />,
      visible: true
    },
    {
      id: 'registration' as ActiveTab,
      label: t.nav.registration,
      icon: <UserPlus size={16} />,
      visible: !isCandidate,
      badge: '1'
    },
    {
      id: 'interviews' as ActiveTab,
      label: t.nav.interviews,
      icon: <Video size={16} />,
      visible: true,
      badge: '2'
    },
    {
      id: 'salary' as ActiveTab,
      label: t.nav.salary,
      icon: <DollarSign size={16} />,
      visible: !isCandidate && !isInterviewer,
      badge: '3'
    },
    {
      id: 'onboarding' as ActiveTab,
      label: t.nav.onboarding,
      icon: <UserCheck2 size={16} />,
      visible: !isCandidate && !isInterviewer,
      badge: '4'
    },
    {
      id: 'resignation' as ActiveTab,
      label: t.nav.resignation,
      icon: <LogOut size={16} />,
      visible: true,
      badge: 'Exit'
    },
    {
      id: 'employeeBank' as ActiveTab,
      label: (t.nav as any).employeeBank || 'Employee Bank',
      icon: <Database size={16} />,
      visible: !isCandidate,
      badge: 'Bank'
    },
    {
      id: 'vacancies' as ActiveTab,
      label: t.nav.vacancies,
      icon: <Briefcase size={16} />,
      visible: !isCandidate
    },
    {
      id: 'resumeScreening' as ActiveTab,
      label: t.nav.resumeScreening,
      icon: <FileSearch size={16} />,
      visible: !isCandidate
    },
    {
      id: 'comparison' as ActiveTab,
      label: t.nav.comparison,
      icon: <BarChart3 size={16} />,
      visible: !isCandidate && !isInterviewer
    },
    {
      id: 'offers' as ActiveTab,
      label: t.nav.offers,
      icon: <FileCheck2 size={16} />,
      visible: !isInterviewer
    },
    {
      id: 'analytics' as ActiveTab,
      label: t.nav.analytics,
      icon: <PieChart size={16} />,
      visible: !isCandidate && !isInterviewer
    },
    {
      id: 'audit' as ActiveTab,
      label: t.nav.audit,
      icon: <ShieldAlert size={16} />,
      visible: currentRole === 'super_admin' || currentRole === 'hr_manager' || currentRole === 'management'
    }
  ];

  return (
        <aside style={{
      width: '260px',
      backgroundColor: 'var(--colors-canvas)',
      borderRight: '1px solid var(--colors-hairline)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '20px 14px',
      flexShrink: 0,
      height: '100vh',
      position: 'sticky',
      top: 0,
      overflowY: 'auto'
    }}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {/* Brand header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '0 8px 18px',
          borderBottom: '1px solid var(--colors-hairline)',
          marginBottom: '16px'
        }}>
          <img
            src="/mpc-logo.jpg"
            alt="My Pain Clinic Global"
            style={{
              width: '40px',
              height: '40px',
              borderRadius: 'var(--rounded-md)',
              objectFit: 'cover',
              boxShadow: '0 2px 8px rgba(0, 102, 255, 0.25)'
            }}
          />
          <div>
            <div style={{ fontSize: '13px', fontWeight: 650, color: 'var(--colors-ink)', letterSpacing: '-0.01em', lineHeight: 1.2 }}>
              My Pain Clinic Global
            </div>
            <div style={{ fontSize: '11px', color: 'var(--colors-text-muted)', fontWeight: 400, marginTop: '2px' }}>
              HR Portal · Bandra Clinic
            </div>
          </div>
        </div>
        {/* Register Candidate CTA Button */}
        {!isCandidate && (
          <div style={{ padding: '0 4px 16px' }}>
            <button
              onClick={onOpenRegisterCandidate}
              className="btn btn-primary"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                height: '40px',
                fontSize: '13px'
              }}
            >
              <Plus size={16} />
              <span>Register candidate</span>
            </button>
          </div>
        )}

        <div style={{
          fontSize: '11px',
          color: 'var(--colors-text-faint)',
          padding: '4px 12px 8px',
          fontWeight: 650,
          textTransform: 'uppercase',
          letterSpacing: '0.4px'
        }}>
          Workspace
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {navItems.filter(item => item.visible).map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 14px',
                  border: 'none',
                  borderRadius: 'var(--rounded-full)',
                  backgroundColor: isActive ? 'var(--colors-canvas-soft)' : 'transparent',
                  color: isActive ? 'var(--colors-ink)' : 'var(--colors-text-muted)',
                  fontWeight: isActive ? 650 : 450,
                  fontSize: '13px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.12s ease',
                  whiteSpace: 'nowrap'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ color: isActive ? 'var(--colors-ink)' : 'var(--colors-text-faint)', display: 'flex', alignItems: 'center' }}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 'var(--rounded-full)',
                    backgroundColor: isActive ? 'var(--colors-ink)' : 'var(--colors-field)',
                    color: isActive ? '#FFFFFF' : 'var(--colors-text-muted)'
                  }}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};
