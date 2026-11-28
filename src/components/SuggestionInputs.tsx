import React, { useState, useRef, useEffect } from 'react';
import { X, Plus } from 'lucide-react';

interface QualificationInputProps {
  value: string;
  onChange: (val: string) => void;
  suggestions: string[];
  placeholder?: string;
  required?: boolean;
  inputStyle?: React.CSSProperties;
}

export const QualificationInput: React.FC<QualificationInputProps> = ({
  value,
  onChange,
  suggestions,
  placeholder,
  required,
  inputStyle
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const query = value.trim().toLowerCase();
  const filtered = query.length > 0
    ? suggestions.filter(
        (s) => s.toLowerCase().includes(query) && s.toLowerCase() !== query
      )
    : [];

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <input
        type="text"
        required={required}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder={placeholder}
        className="form-input"
        style={inputStyle}
        autoComplete="off"
      />
      {isOpen && filtered.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 50,
            marginTop: '4px',
            backgroundColor: '#FFFFFF',
            border: '1px solid var(--cds-hairline)',
            borderRadius: '8px',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)',
            maxHeight: '200px',
            overflowY: 'auto'
          }}
        >
          {filtered.map((item) => (
            <button
              key={item}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(item);
                setIsOpen(false);
              }}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '9px 12px',
                fontSize: '13px',
                color: 'var(--cds-ink)',
                backgroundColor: 'transparent',
                border: 'none',
                borderBottom: '1px solid var(--cds-hairline-soft, #f0f0f0)',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#EDF5FF')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface SkillsAutocompleteProps {
  selectedSkills: string[];
  onChange: (skills: string[]) => void;
  suggestions: string[];
  placeholder?: string;
  inputStyle?: React.CSSProperties;
}

export const SkillsAutocomplete: React.FC<SkillsAutocompleteProps> = ({
  selectedSkills,
  onChange,
  suggestions,
  placeholder = 'Type a skill to see suggestions or add custom',
  inputStyle
}) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const trimmedQuery = query.trim();
  const q = trimmedQuery.toLowerCase();
  const filtered = q.length > 0
    ? suggestions.filter(
        (s) => s.toLowerCase().includes(q) && !selectedSkills.includes(s)
      )
    : [];

  const exactMatchExists =
    selectedSkills.some((s) => s.toLowerCase() === q) ||
    filtered.some((s) => s.toLowerCase() === q);

  const showCustomAddOption = trimmedQuery.length > 0 && !exactMatchExists;

  const addSkill = (skill: string) => {
    const clean = skill.trim();
    if (clean && !selectedSkills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      onChange([...selectedSkills, clean]);
    }
    setQuery('');
    setIsOpen(false);
  };

  const removeSkill = (skill: string) => {
    onChange(selectedSkills.filter((s) => s !== skill));
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (filtered.length > 0 && filtered[0].toLowerCase() === q) {
                addSkill(filtered[0]);
              } else if (trimmedQuery) {
                addSkill(trimmedQuery);
              }
            }
          }}
          placeholder={placeholder}
          className="form-input"
          style={{ ...inputStyle, paddingRight: trimmedQuery ? '82px' : undefined }}
          autoComplete="off"
        />

        {trimmedQuery && (
          <button
            type="button"
            onClick={() => addSkill(trimmedQuery)}
            style={{
              position: 'absolute',
              right: '6px',
              height: '30px',
              padding: '0 10px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: 'var(--cds-primary, #0F62FE)',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Plus size={13} />
            <span>Add</span>
          </button>
        )}
      </div>

      {isOpen && (filtered.length > 0 || showCustomAddOption) && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            zIndex: 50,
            marginTop: '4px',
            backgroundColor: '#FFFFFF',
            border: '1px solid var(--cds-hairline)',
            borderRadius: '8px',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)',
            maxHeight: '210px',
            overflowY: 'auto'
          }}
        >
          {filtered.map((item) => (
            <button
              key={item}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                addSkill(item);
              }}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '9px 12px',
                fontSize: '13px',
                color: 'var(--cds-ink)',
                backgroundColor: 'transparent',
                border: 'none',
                borderBottom: '1px solid var(--cds-hairline-soft, #f0f0f0)',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#EDF5FF')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              + {item}
            </button>
          ))}

          {showCustomAddOption && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                addSkill(trimmedQuery);
              }}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '9px 12px',
                fontSize: '13px',
                fontWeight: 600,
                color: 'var(--cds-primary, #0F62FE)',
                backgroundColor: '#F8FBFF',
                border: 'none',
                cursor: 'pointer'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#EDF5FF')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#F8FBFF')}
            >
              + Add "{trimmedQuery}"
            </button>
          )}
        </div>
      )}

      {selectedSkills.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
          {selectedSkills.map((skill) => (
            <span
              key={skill}
              style={{
                fontSize: '12px',
                padding: '4px 10px',
                borderRadius: '14px',
                backgroundColor: '#EDF5FF',
                color: 'var(--cds-primary)',
                border: '1px solid #D0E2FF',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 500
              }}
            >
              <span>{skill}</span>
              <button
                type="button"
                onClick={() => removeSkill(skill)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  color: 'var(--cds-primary)',
                  display: 'flex',
                  alignItems: 'center'
                }}
                aria-label={`Remove ${skill}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
