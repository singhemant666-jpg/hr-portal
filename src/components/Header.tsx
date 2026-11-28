import React from 'react';
import { UserRole, Language } from '../types';
import { translations } from '../i18n';
import { MessageSquare } from 'lucide-react';

interface HeaderProps {
  currentRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onOpenWhatsApp: () => void;
  unreadCount: number;
  dbConnected?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentRole,
  onRoleChange,
  language,
  onOpenWhatsApp,
  unreadCount,
  dbConnected = true
}) => {
  const t = translations[language];

  return (
    <header style={{
      height: '64px',
      backgroundColor: 'var(--colors-canvas)',
      borderBottom: '1px solid var(--colors-hairline)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-end',
      padding: '0 40px',
      position: 'sticky',
      top: 0,
      zIndex: 40,
      flexShrink: 0
    }}>
      {/* Controls & Role Selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Role selector pill */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: 'var(--colors-canvas)',
          padding: '0 12px',
          borderRadius: 'var(--rounded-md)',
          height: '36px',
          border: '1px solid var(--colors-hairline)'
        }}>
          <span style={{ fontSize: '12px', color: 'var(--colors-text-muted)', fontWeight: 400 }}>Role:</span>
          <select
            value={currentRole}
            onChange={(e) => onRoleChange(e.target.value as UserRole)}
            style={{
              backgroundColor: 'transparent',
              color: 'var(--colors-ink)',
              border: 'none',
              outline: 'none',
              fontWeight: 500,
              fontSize: '13px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              padding: '0',
              height: 'auto'
            }}
          >
            <option value="hr_manager">{t.roles.hr_manager}</option>
            <option value="hr_executive">{t.roles.hr_executive}</option>
            <option value="interviewer">{t.roles.interviewer}</option>
            <option value="management">{t.roles.management}</option>
            <option value="candidate">{t.roles.candidate}</option>
            <option value="super_admin">{t.roles.super_admin}</option>
          </select>
        </div>

        {/* WhatsApp Communications Pill */}
        <button
          onClick={onOpenWhatsApp}
          className="btn btn-secondary"
          style={{ height: '36px', padding: '0 12px', fontSize: '13px', gap: '6px' }}
          title="WhatsApp Cloud API Notifications"
        >
          <MessageSquare size={14} />
          <span>WhatsApp</span>
          {unreadCount > 0 && (
            <span className="badge-popular" style={{
              fontSize: '10px',
              padding: '1px 6px',
              borderRadius: 'var(--rounded-full)',
              marginLeft: '4px'
            }}>
              {unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
};
