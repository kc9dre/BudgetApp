import React, { useState } from 'react';
import {
  Cloud,
  CloudOff,
  Copy,
  Download,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { BudgetRole, BudgetWorkspace, SyncSettings, Transaction } from '../types';

interface SettingsViewProps {
  activeBudget: BudgetWorkspace;
  currentUserId: string;
  userRole: BudgetRole;
  syncSettings: SyncSettings;
  user: User | null;
  syncStatus: string;
  isSyncing: boolean;
  transactions: Transaction[];
  onCreateBudget: (name: string, type: 'shared' | 'personal') => Promise<void>;
  onJoinBudgetByCode: (code: string) => Promise<void>;
  onAddLocalMember: (name: string, email: string, role: BudgetRole) => void;
  onUpdateMemberRole: (memberId: string, role: BudgetRole) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
  onSaveSyncSettings: (settings: SyncSettings) => void;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onResetDemo: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  activeBudget,
  currentUserId,
  userRole,
  syncSettings,
  user,
  syncStatus,
  isSyncing,
  transactions,
  onCreateBudget,
  onJoinBudgetByCode,
  onAddLocalMember,
  onUpdateMemberRole,
  onRemoveMember,
  onSaveSyncSettings,
  onSignIn,
  onSignUp,
  onSignOut,
  onSyncNow,
  onResetDemo,
}) => {
  const isOwner = userRole === 'owner';

  const [newBudgetName, setNewBudgetName] = useState('');
  const [newBudgetType, setNewBudgetType] = useState<'shared' | 'personal'>('shared');
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<BudgetRole>('editor');

  const [url, setUrl] = useState(syncSettings.supabaseUrl);
  const [anonKey, setAnonKey] = useState(syncSettings.supabaseAnonKey);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleCopyCode = () => {
    void navigator.clipboard?.writeText(activeBudget.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleExportCsv = () => {
    const header = 'Date,Description,Amount,Type,CategoryId,Account,AddedBy\n';
    const body = transactions
      .map(
        (t) =>
          `${t.date},"${t.description.replace(/"/g, '""')}",${t.amount.toFixed(2)},${t.type},${t.categoryId},"${t.accountName}","${t.addedByName}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${activeBudget.name.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Team & Cloud Sync</h1>
          <p className="muted">
            Manage shared budget members, roles, and multi-device cloud sync.
          </p>
        </div>
      </div>

      {/* Members & Invite Code */}
      <div className="card stack-md">
        <div className="row-between wrap">
          <div className="row-gap">
            <Users size={20} className="text-sky" />
            <h2>{activeBudget.name} — Members</h2>
          </div>
          {activeBudget.type === 'shared' && (
            <div className="row-gap">
              <span className="muted small">Invite Code:</span>
              <code className="invite-code">{activeBudget.inviteCode}</code>
              <button type="button" className="btn btn-secondary" onClick={handleCopyCode}>
                <Copy size={14} /> {copiedCode ? 'Copied!' : 'Copy'}
              </button>
            </div>
          )}
        </div>

        <div className="stack-xs">
          {activeBudget.members.map((m) => (
            <div key={m.id} className="member-row">
              <div className="row-gap">
                <span className="avatar-dot" style={{ backgroundColor: m.avatarColor }}>
                  {m.name.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <div>
                    <strong>{m.name}</strong>{' '}
                    {m.id === currentUserId && <span className="muted small">(You)</span>}
                  </div>
                  <div className="muted small">{m.email}</div>
                </div>
              </div>

              <div className="row-gap">
                {isOwner && m.id !== currentUserId ? (
                  <>
                    <select
                      className="inline-select"
                      value={m.role}
                      onChange={(e) => void onUpdateMemberRole(m.id, e.target.value as BudgetRole)}
                    >
                      <option value="owner">Owner</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button
                      type="button"
                      className="icon-btn"
                      title="Remove member"
                      onClick={() => void onRemoveMember(m.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                ) : (
                  <span className={`badge role-badge role-${m.role}`}>{m.role}</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {isOwner && !user && activeBudget.type === 'shared' && (
          <form
            className="divider-top stack-sm"
            onSubmit={(e) => {
              e.preventDefault();
              if (!memberName.trim()) return;
              onAddLocalMember(memberName.trim(), memberEmail.trim(), memberRole);
              setMemberName('');
              setMemberEmail('');
            }}
          >
            <div className="small muted">Add local demo member (switch users in the sidebar to test roles):</div>
            <div className="grid-3">
              <input
                type="text"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Name (e.g. Taylor)"
                required
              />
              <input
                type="email"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                placeholder="taylor@example.com"
              />
              <div className="row-gap">
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value as BudgetRole)}
                  style={{ flex: 1 }}
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                  <option value="owner">Owner</option>
                </select>
                <button type="submit" className="btn btn-secondary">
                  <UserPlus size={15} /> Add
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Create or Join Budget */}
      <div className="grid-2">
        <form
          className="card stack-md"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newBudgetName.trim()) return;
            void onCreateBudget(newBudgetName.trim(), newBudgetType);
            setNewBudgetName('');
          }}
        >
          <h2>Create New Budget</h2>
          <label className="field">
            <span>Budget Name</span>
            <input
              type="text"
              value={newBudgetName}
              onChange={(e) => setNewBudgetName(e.target.value)}
              placeholder="e.g. Vacation Fund or Roommates"
              required
            />
          </label>
          <label className="field">
            <span>Type</span>
            <select
              value={newBudgetType}
              onChange={(e) => setNewBudgetType(e.target.value as 'shared' | 'personal')}
            >
              <option value="shared">Shared (Multi-user)</option>
              <option value="personal">Personal (Just me)</option>
            </select>
          </label>
          <div>
            <button type="submit" className="btn btn-primary">
              <Plus size={16} /> Create Budget
            </button>
          </div>
        </form>

        <form
          className="card stack-md"
          onSubmit={(e) => {
            e.preventDefault();
            if (!joinCode.trim()) return;
            void onJoinBudgetByCode(joinCode.trim());
            setJoinCode('');
          }}
        >
          <h2>Join Shared Budget</h2>
          <p className="muted small">
            Signed into cloud sync? Enter an invite code from a budget Owner to join their shared
            budget.
          </p>
          <label className="field">
            <span>Invite Code</span>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g. BUD-7X9K2P"
              required
            />
          </label>
          <div>
            <button type="submit" className="btn btn-secondary" disabled={!user}>
              {user ? 'Join with Code' : 'Sign in to Cloud Sync first'}
            </button>
          </div>
        </form>
      </div>

      {/* Supabase Cloud Sync */}
      <div className="card stack-md">
        <div className="row-between">
          <div className="row-gap">
            {user ? <Cloud size={20} className="text-green" /> : <CloudOff size={20} className="muted" />}
            <h2>Supabase Cloud Sync</h2>
          </div>
          {syncSettings.lastSyncedAt && (
            <span className="muted small">
              Last synced: {new Date(syncSettings.lastSyncedAt).toLocaleString()}
            </span>
          )}
        </div>

        <p className="muted small">
          Run <code>supabase/schema.sql</code> in your Supabase SQL Editor, then paste your Project
          URL and Anon Key below to sync shared budgets across mobile and desktop.
        </p>

        <div className="grid-2">
          <label className="field">
            <span>Supabase Project URL</span>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-project.supabase.co"
            />
          </label>
          <label className="field">
            <span>Supabase Anon Key</span>
            <input
              type="password"
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder="eyJhbGciOi..."
            />
          </label>
        </div>

        <div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              onSaveSyncSettings({ ...syncSettings, supabaseUrl: url, supabaseAnonKey: anonKey })
            }
          >
            Save Connection Settings
          </button>
        </div>

        {syncSettings.supabaseUrl && syncSettings.supabaseAnonKey && (
          <div className="divider-top stack-md">
            {user ? (
              <div className="row-between wrap">
                <div>
                  Signed in as <strong>{user.email}</strong>
                </div>
                <div className="row-gap">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={isSyncing}
                    onClick={() => void onSyncNow()}
                  >
                    <RefreshCw size={16} className={isSyncing ? 'spin' : ''} />
                    {isSyncing ? 'Syncing...' : 'Sync Now'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => void onSignOut()}>
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="stack-sm">
                <div className="grid-2">
                  <label className="field">
                    <span>Email</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </label>
                  <label className="field">
                    <span>Password</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </label>
                </div>
                <div className="row-gap">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void onSignIn(email, password)}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void onSignUp(email, password)}
                  >
                    Create Account
                  </button>
                </div>
              </div>
            )}
            {syncStatus && <p className="small muted">{syncStatus}</p>}
          </div>
        )}
      </div>

      {/* Data Management */}
      <div className="card stack-md">
        <h2>Data Management</h2>
        <div className="row-gap wrap">
          <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
            <Download size={16} /> Export {activeBudget.name} (CSV)
          </button>
          <button type="button" className="btn btn-danger" onClick={onResetDemo}>
            <RotateCcw size={16} /> Reset to Demo Data
          </button>
        </div>
      </div>
    </div>
  );
};
