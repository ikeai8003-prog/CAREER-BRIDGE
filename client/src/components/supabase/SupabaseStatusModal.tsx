import React, { useState, useEffect } from 'react';
import {
  X,
  Database,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  HardDrive,
  Activity,
  Server,
  Clock,
  ExternalLink,
  Copy,
  Check,
  Terminal,
} from 'lucide-react';
import {
  checkBackendHealth,
  getDatabaseTableDiagnostics,
  BackendHealthResult,
  DatabaseTableStats,
} from '../../services/backend';

interface SupabaseStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SupabaseStatusModal: React.FC<SupabaseStatusModalProps> = ({ isOpen, onClose }) => {
  const [health, setHealth] = useState<BackendHealthResult | null>(null);
  const [tables, setTables] = useState<DatabaseTableStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'tables' | 'architecture'>('overview');

  const runDiagnostics = async () => {
    setLoading(true);
    try {
      const [hRes, tRes] = await Promise.all([
        checkBackendHealth(),
        getDatabaseTableDiagnostics(),
      ]);
      setHealth(hRes);
      setTables(tRes);
    } catch (err) {
      console.error('Backend diagnostics error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      runDiagnostics();
    }
  }, [isOpen]);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(health?.url || window.location.origin);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl border border-slate-200/80 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-[#243B5A] via-[#314E73] to-[#243B5A] text-white">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shadow-inner">
              <Database className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-white">MySQL 8.0 & Express Diagnostics</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                  {health?.dbConnected ? 'Connected' : loading ? 'Checking...' : 'Offline'}
                </span>
              </div>
              <p className="text-xs text-[#E0F2FE] mt-0.5 font-medium">
                Prisma ORM · MySQL 8.0.46 (`career_bridge`) · Multer Upload Storage
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 pt-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex gap-1">
            {[
              { id: 'overview', label: 'Connection Overview', icon: Activity },
              { id: 'tables', label: `Database Tables (${tables.length})`, icon: Server },
              { id: 'architecture', label: 'Security & Storage', icon: Terminal },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 transition-all ${
                    isActive
                      ? 'border-emerald-600 text-emerald-700 bg-white'
                      : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            onClick={runDiagnostics}
            disabled={loading}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-700 py-1.5 px-3 rounded-lg hover:bg-emerald-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 bg-white">
          {activeTab === 'overview' && (
            <>
              <div
                className={`p-4 rounded-2xl border flex items-center justify-between ${
                  health?.dbConnected
                    ? 'bg-emerald-50/60 border-emerald-200/80'
                    : 'bg-amber-50/60 border-amber-200/80'
                }`}
              >
                <div className="flex items-center gap-3">
                  {health?.dbConnected ? (
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-8 h-8 text-amber-600 shrink-0" />
                  )}
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">
                      {health?.dbConnected
                        ? 'MySQL Database & Express API Operational'
                        : loading
                        ? 'Pinging Express + MySQL Health Endpoint...'
                        : 'Backend Health Check Issue'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {health?.dbConnected
                        ? 'All relational queries and upload endpoints are running locally on MySQL 8.0.'
                        : health?.error || 'Ensure MySQL 8.0 and Express server are running.'}
                    </p>
                  </div>
                </div>
                {health && (
                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-1 text-xs font-bold text-slate-700 justify-end">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                      {health.latencyMs}ms
                    </div>
                    <span className="text-[10px] font-semibold text-[#525666]">DB Ping Latency</span>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    API Base Endpoint
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyUrl}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 bg-white px-2 py-1 rounded-md border border-slate-200 shadow-sm"
                    >
                      {copiedUrl ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      {copiedUrl ? 'Copied' : 'Copy'}
                    </button>
                    <a
                      href="/api/health"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200"
                    >
                      Health JSON <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <div className="font-mono text-xs bg-white p-2.5 rounded-xl border border-slate-200 text-slate-700 break-all">
                  {health?.url || `${window.location.origin}/api`}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-1.5">
                  <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs">
                    <ShieldCheck className="w-4 h-4" /> JWT + bcrypt Auth
                  </div>
                  <p className="text-xs text-slate-600">
                    Express JWT tokens validated against active MySQL User status on every request.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-1.5">
                  <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs">
                    <Database className="w-4 h-4" /> Prisma + MySQL 8.0
                  </div>
                  <p className="text-xs text-slate-600">
                    Local MySQL schema `career_bridge` managing users, jobs, maternal care, and tickets.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-600 font-bold text-xs">
                    <HardDrive className="w-4 h-4" /> Multer Disk Storage
                  </div>
                  <p className="text-xs text-slate-600">
                    Resumes, clinical scan imaging, and ticket documents served securely via `/uploads`.
                  </p>
                </div>
              </div>
            </>
          )}

          {activeTab === 'tables' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Live MySQL Schema Row Counts
                </h4>
                <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                  Live via /api/health
                </span>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {tables.map((t) => (
                  <div key={t.tableName} className="flex items-center justify-between px-4 py-3 bg-white hover:bg-slate-50/80 transition-colors">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-2 h-2 rounded-full ${
                          t.status === 'OK' ? 'bg-emerald-500' : t.status === 'EMPTY' ? 'bg-amber-400' : 'bg-rose-500'
                        }`}
                      />
                      <span className="font-mono text-xs font-bold text-slate-700">{t.tableName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {t.count !== null ? `${t.count} records` : '—'}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          t.status === 'OK'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>
                ))}
                {tables.length === 0 && !loading && (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No table statistics available. Verify the Express server is running on port 5000.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'architecture' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h4 className="text-sm font-bold text-slate-800">Career Bridge MySQL Architecture</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Career Bridge runs on Express + Prisma ORM backed by local MySQL 8.0 (`career_bridge`), JWT + bcrypt authentication, and Express Multer local uploads (`server/uploads/`).
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <div className="text-xs text-slate-500 font-medium">
            Stack: <span className="font-mono text-slate-700">Express + Prisma + MySQL 8.0</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#243B5A] text-white text-xs font-bold hover:bg-[#1a2c44] transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
