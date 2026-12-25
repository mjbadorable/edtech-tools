'use client';

import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Pin, X } from 'lucide-react';
import { QA_BTN_ICON, QA_BTN_PRIMARY, QA_BTN_SECONDARY, QA_INPUT } from '@/components/qa/styles';
import type { UserAccount, UserAccountInput } from '@/lib/user-accounts/storage';

const ROLE_SUGGESTIONS = ['Admin', 'Dean', 'Faculty', 'Registrar', 'Staff', 'Student', 'QA Tester'];

interface AccountModalProps {
  open: boolean;
  editing: UserAccount | null;
  existingSystems: string[];
  onClose: () => void;
  onSave: (input: UserAccountInput) => void;
}

export function AccountModal({
  open,
  editing,
  existingSystems,
  onClose,
  onSave,
}: AccountModalProps) {
  const [system, setSystem] = useState('');
  const [label, setLabel] = useState('');
  const [role, setRole] = useState('');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [pinned, setPinned] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userIdRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setSystem(editing.system);
      setLabel(editing.label);
      setRole(editing.role);
      setUserId(editing.userId);
      setPassword(editing.password);
      setUrl(editing.url);
      setNotes(editing.notes);
      setPinned(editing.pinned);
    } else {
      setSystem('');
      setLabel('');
      setRole('');
      setUserId('');
      setPassword('');
      setUrl('');
      setNotes('');
      setPinned(false);
    }
    setShowPassword(false);
    setError(null);
    requestAnimationFrame(() => userIdRef.current?.focus());
  }, [open, editing]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId.trim()) {
      setError('User ID / Username is required.');
      userIdRef.current?.focus();
      return;
    }
    const trimmedUrl = url.trim();
    if (trimmedUrl) {
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setError('Login URL must start with http:// or https://');
          return;
        }
      } catch {
        setError('Login URL must be a valid http:// or https:// address.');
        return;
      }
    }

    onSave({
      system,
      label,
      role,
      userId,
      password,
      url: trimmedUrl,
      notes,
      pinned,
    });
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-scrim p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-xl border border-hair-strong bg-qa-s1 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-hair px-5 py-4">
          <div>
            <h2 id="account-modal-title" className="text-base font-semibold text-qa-ink">
              {editing ? 'Edit User Account' : 'Add User Account'}
            </h2>
            <p className="font-mono text-xs text-qa-ink4">
              Saved locally in this browser only
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className={QA_BTN_ICON}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[80vh] space-y-4 overflow-y-auto p-5">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-qa-red-t/25 bg-qa-red-b px-3.5 py-2.5 text-sm text-qa-red-t"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="acct-userid" className="block text-xs font-medium text-qa-ink2">
              User ID / Username <span className="text-qa-red-t">*</span>
            </label>
            <input
              ref={userIdRef}
              id="acct-userid"
              type="text"
              required
              maxLength={200}
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. 2024-00123 or dean.engineering@school.edu"
              className={`${QA_INPUT} font-mono`}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="acct-system" className="block text-xs font-medium text-qa-ink2">
                System / App
              </label>
              <input
                id="acct-system"
                type="text"
                list="acct-system-suggestions"
                maxLength={120}
                value={system}
                onChange={(e) => setSystem(e.target.value)}
                placeholder="e.g. MasterSoft, NEO LMS"
                className={QA_INPUT}
              />
              <datalist id="acct-system-suggestions">
                {existingSystems.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="acct-role" className="block text-xs font-medium text-qa-ink2">
                Role
              </label>
              <input
                id="acct-role"
                type="text"
                list="acct-role-suggestions"
                maxLength={80}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Dean, Faculty, Student"
                className={QA_INPUT}
              />
              <datalist id="acct-role-suggestions">
                {ROLE_SUGGESTIONS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acct-label" className="block text-xs font-medium text-qa-ink2">
              Label / Name
            </label>
            <input
              id="acct-label"
              type="text"
              maxLength={160}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Dean - College of Engineering (Test)"
              className={QA_INPUT}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acct-password" className="block text-xs font-medium text-qa-ink2">
              Password / PIN <span className="font-normal text-qa-ink4">(optional)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="acct-password"
                type={showPassword ? 'text' : 'password'}
                maxLength={200}
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Optional password for quick copy"
                className={`${QA_INPUT} font-mono`}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className={QA_BTN_ICON}
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acct-url" className="block text-xs font-medium text-qa-ink2">
              Login URL <span className="font-normal text-qa-ink4">(optional)</span>
            </label>
            <input
              id="acct-url"
              type="url"
              maxLength={500}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://portal.example.edu/login"
              className={QA_INPUT}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acct-notes" className="block text-xs font-medium text-qa-ink2">
              Notes <span className="font-normal text-qa-ink4">(optional)</span>
            </label>
            <textarea
              id="acct-notes"
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Department, test scope, or switching notes..."
              className="w-full rounded-md border border-hair bg-qa-bg px-3.5 py-2.5 text-sm text-qa-ink placeholder:text-qa-ink4 focus:border-hair-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-qa-link"
            />
          </div>

          <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-sm text-qa-ink2">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="h-4 w-4 rounded border-hair bg-qa-bg accent-qa-accent"
            />
            <Pin className="h-3.5 w-3.5 text-qa-ink3" aria-hidden />
            <span>Pin to top of list</span>
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-hair pt-4">
            <button type="button" onClick={onClose} className={QA_BTN_SECONDARY}>
              Cancel
            </button>
            <button type="submit" className={QA_BTN_PRIMARY}>
              {editing ? 'Save Changes' : 'Save Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
