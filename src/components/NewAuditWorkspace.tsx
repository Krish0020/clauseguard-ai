import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building2,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  FileUp,
  Globe,
  GraduationCap,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { SAMPLE_CONTRACTS } from '../data/samples';
import type {
  AnalyzeRequestPayload,
  AuditReport,
  ComplianceJurisdiction,
  DocumentType,
  SampleContract,
  UserRole,
} from '../types/audit';
import {
  DOCUMENT_TYPE_LABELS,
  USER_ROLE_LABELS,
  countWords,
  validateDocumentInput,
} from '../utils/riskEngine';
import {
  COMPLIANCE_JURISDICTIONS,
  runSecurityFirewall,
} from '../utils/securityAndGovernance';
import type { ExperienceMode } from '../utils/storage';
import { ModeSwitcher } from './ModeSwitcher';

interface UploadedFileState {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  base64: string;
}

interface NewAuditWorkspaceProps {
  seededAudits: AuditReport[];
  experienceMode: ExperienceMode;
  onExperienceModeChange: (mode: ExperienceMode) => void;
  onAuditComplete: (report: AuditReport) => void;
  onOpenSeededAudit: (auditId: string) => void;
}

const DOC_TYPE_TILES: Array<{
  id: DocumentType;
  shortLabel: string;
  simpleDesc: string;
  defaultRole: UserRole;
  defaultJurisdiction: ComplianceJurisdiction;
  icon: typeof Briefcase;
}> = [
  {
    id: 'employment_offer',
    shortLabel: 'Job Offer',
    simpleDesc: 'Bonds, notice & IP',
    defaultRole: 'candidate_employee',
    defaultJurisdiction: 'india_labor_contract',
    icon: Briefcase,
  },
  {
    id: 'internship_agreement',
    shortLabel: 'Internship',
    simpleDesc: 'Stipend & exit rules',
    defaultRole: 'intern',
    defaultJurisdiction: 'india_labor_contract',
    icon: GraduationCap,
  },
  {
    id: 'freelance_contract',
    shortLabel: 'Freelance',
    simpleDesc: 'Payment & scope',
    defaultRole: 'freelancer_vendor',
    defaultJurisdiction: 'global_cross_border_remote',
    icon: FileCode2,
  },
  {
    id: 'rental_lease',
    shortLabel: 'Rent Lease',
    simpleDesc: 'Deposit & lock-in',
    defaultRole: 'tenant',
    defaultJurisdiction: 'india_labor_contract',
    icon: Building2,
  },
  {
    id: 'nda_general',
    shortLabel: 'NDA / Other',
    simpleDesc: 'Privacy & data',
    defaultRole: 'founder_client',
    defaultJurisdiction: 'eu_gdpr_ai_governance',
    icon: Lock,
  },
];

const JURISDICTION_IDS: ComplianceJurisdiction[] = [
  'india_labor_contract',
  'global_cross_border_remote',
  'eu_gdpr_ai_governance',
];

const SCAN_STAGES_SIMPLE = [
  'Hiding personal details (PAN, phone, email) for privacy',
  'Reading every clause for hidden traps & penalties',
  'Verifying quotes & preparing your plain-English fixes',
];

const SCAN_STAGES_PRO = [
  'Stage 1 · Security & PII Guard Agent — Redacting PII & isolating prompt injections',
  'Stage 2 · Multimodal Risk Auditor Agent — Extracting structured clauses & obligations',
  'Stage 3 · Citation Grounding Verifier Agent — Verifying verbatim quotes & scoring risk',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function NewAuditWorkspace({
  seededAudits,
  experienceMode,
  onExperienceModeChange,
  onAuditComplete,
  onOpenSeededAudit,
}: NewAuditWorkspaceProps) {
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentType, setDocumentType] = useState<DocumentType>('employment_offer');
  const [userRole, setUserRole] = useState<UserRole>('candidate_employee');
  const [jurisdiction, setJurisdiction] = useState<ComplianceJurisdiction>('india_labor_contract');
  const [redactPii, setRedactPii] = useState(true);
  const [showMaskedPreview, setShowMaskedPreview] = useState(false);
  const [contractText, setContractText] = useState('');
  const [uploadedFile, setUploadedFile] = useState<UploadedFileState | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanStageIdx, setScanStageIdx] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isSimple = experienceMode === 'simple';
  const words = countWords(contractText);
  const scanStages = isSimple ? SCAN_STAGES_SIMPLE : SCAN_STAGES_PRO;

  const liveFirewall = useMemo(
    () => runSecurityFirewall(contractText, redactPii),
    [contractText, redactPii]
  );

  useEffect(() => {
    if (!isAnalyzing) {
      setScanStageIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setScanStageIdx((prev) => (prev + 1 < scanStages.length ? prev + 1 : prev));
    }, 1500);
    return () => window.clearInterval(timer);
  }, [isAnalyzing, scanStages.length]);

  const readSelectedFile = (file: File) => {
    setErrorMessage(null);
    const mimeType =
      file.type ||
      (file.name.toLowerCase().endsWith('.md')
        ? 'text/markdown'
        : file.name.toLowerCase().endsWith('.txt')
          ? 'text/plain'
          : 'application/octet-stream');

    const validation = validateDocumentInput({
      file: {
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
      },
    });

    if (!validation.valid) {
      setErrorMessage(validation.error ?? 'Invalid file selected.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setUploadedFile({
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
        base64,
      });
      if (!documentTitle.trim()) {
        setDocumentTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
      }
    };
    reader.onerror = () => {
      setErrorMessage('Could not read the selected file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      readSelectedFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      readSelectedFile(file);
    }
  };

  const handleLoadSample = (sample: SampleContract) => {
    setErrorMessage(null);
    setUploadedFile(null);
    setDocumentTitle(sample.title);
    setDocumentType(sample.documentType);
    setUserRole(sample.userRole);
    setJurisdiction(sample.jurisdiction);
    setContractText(sample.text);
  };

  const handleClear = () => {
    setDocumentTitle('');
    setContractText('');
    setUploadedFile(null);
    setShowMaskedPreview(false);
    setErrorMessage(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const validation = validateDocumentInput({
      text: contractText,
      file: uploadedFile
        ? {
            fileName: uploadedFile.fileName,
            mimeType: uploadedFile.mimeType,
            sizeBytes: uploadedFile.sizeBytes,
          }
        : null,
    });

    if (!validation.valid) {
      setErrorMessage(validation.error ?? 'Please enter contract text or upload a file.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const payload: AnalyzeRequestPayload = {
        documentTitle: documentTitle.trim() || DOCUMENT_TYPE_LABELS[documentType],
        documentType,
        userRole,
        jurisdiction,
        redactPii,
        ...(uploadedFile
          ? {
              fileData: {
                fileName: uploadedFile.fileName,
                mimeType: uploadedFile.mimeType,
                base64: uploadedFile.base64,
                sizeBytes: uploadedFile.sizeBytes,
              },
            }
          : {
              text: contractText.trim(),
            }),
      };

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as { report?: AuditReport; error?: string };
      if (!response.ok || !data.report) {
        setErrorMessage(
          data.error || 'Audit request failed. Please check the document and try again.'
        );
        return;
      }

      onAuditComplete(data.report);
    } catch {
      setErrorMessage(
        'Could not reach the audit service. Please verify your connection and retry.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const { securityReport } = liveFirewall;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Workspace Header + Simple/Pro Mode Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
            {isSimple ? (
              <>
                Check a contract{' '}
                <em className="italic font-medium text-teal-700 dark:text-teal-400">
                  before you sign
                </em>
              </>
            ) : (
              <>
                New Contract{' '}
                <em className="italic font-medium text-teal-700 dark:text-teal-400">
                  Risk Audit
                </em>
              </>
            )}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-zinc-400">
            {isSimple
              ? 'Pick what you are signing, drop a PDF or paste the text, and get clear plain-English red flags in seconds.'
              : 'Configure agreement type, compliance framework, and PII firewall rules before running our 3-stage agentic audit pipeline.'}
          </p>
        </div>

        <ModeSwitcher mode={experienceMode} onChange={onExperienceModeChange} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Main Studio Card */}
        <section
          aria-label="Document audit form"
          className="rounded-3xl border border-stone-200/90 bg-white p-5 sm:p-7 dark:border-zinc-800/90 dark:bg-[#11141b] lg:col-span-8"
        >
          {isAnalyzing ? (
            <div
              className="relative overflow-hidden rounded-xl border border-stone-200 bg-stone-50 p-8 dark:border-zinc-800 dark:bg-zinc-950/70"
              role="status"
              aria-live="polite"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-teal-500/0 via-teal-500/18 to-teal-500/0 animate-scan-sweep"
              />
              <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
                {isSimple ? 'Checking your contract...' : 'Executing 3-Stage Agentic Audit Pipeline'}
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
                {documentTitle || DOCUMENT_TYPE_LABELS[documentType]} · {USER_ROLE_LABELS[userRole]}
              </p>

              <ol className="mt-6 space-y-3">
                {scanStages.map((stage, idx) => {
                  const done = idx < scanStageIdx;
                  const active = idx === scanStageIdx;
                  return (
                    <li
                      key={stage}
                      className={`flex items-center gap-3 text-xs font-medium transition-colors ${
                        active
                          ? 'text-teal-700 dark:text-teal-400'
                          : done
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-stone-400 dark:text-zinc-600'
                      }`}
                    >
                      <span className="font-mono tabular-nums shrink-0">
                        {done ? '[DONE]' : active ? '[RUN ]' : `[0${idx + 1}]`}
                      </span>
                      <span>{stage}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Step 1: Agreement Type Cards */}
              <div>
                <span className="block text-xs font-semibold text-stone-600 dark:text-zinc-400">
                  {isSimple ? '1. What are you signing?' : '1. Agreement Type'}
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {DOC_TYPE_TILES.map((tile) => {
                    const Icon = tile.icon;
                    const active = documentType === tile.id;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setDocumentType(tile.id);
                          setUserRole(tile.defaultRole);
                          setJurisdiction(tile.defaultJurisdiction);
                        }}
                        className={`flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-all duration-150 active:scale-[0.98] ${
                          active
                            ? 'border-teal-600 bg-teal-50/90 text-teal-950 dark:border-teal-500 dark:bg-teal-950/50 dark:text-white'
                            : 'border-stone-200 bg-stone-50/70 text-zinc-700 hover:bg-stone-100 hover:-translate-y-0.5 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300 dark:hover:bg-zinc-900'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 ${
                            active
                              ? 'text-teal-700 dark:text-teal-400'
                              : 'text-stone-400 dark:text-zinc-500'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold whitespace-nowrap">
                          {tile.shortLabel}
                        </span>
                        {isSimple && (
                          <span className="text-[10px] leading-tight text-stone-500 dark:text-zinc-400">
                            {tile.simpleDesc}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pro-only Controls: Compliance Jurisdiction + Document Title & Role */}
              {!isSimple && (
                <div className="space-y-4 animate-soft-scale">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-zinc-400">
                      <Globe className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                      <span>2. Compliance &amp; Jurisdiction Profile</span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {JURISDICTION_IDS.map((id) => {
                        const item = COMPLIANCE_JURISDICTIONS[id];
                        const active = jurisdiction === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setJurisdiction(id)}
                            className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                              active
                                ? 'border-teal-600 bg-teal-50/90 text-teal-950 dark:border-teal-500 dark:bg-teal-950/50 dark:text-white'
                                : 'border-stone-200 bg-stone-50/70 text-zinc-700 hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300 dark:hover:bg-zinc-900'
                            }`}
                          >
                            <span className="block text-xs font-semibold">{item.shortLabel}</span>
                            <span className="mt-0.5 block text-[11px] leading-snug text-stone-500 dark:text-zinc-400 line-clamp-1">
                              {item.focusSummary}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <label
                        htmlFor="audit-doc-title"
                        className="block text-xs font-semibold text-stone-600 dark:text-zinc-400"
                      >
                        3. Document Title
                      </label>
                      <input
                        id="audit-doc-title"
                        type="text"
                        value={documentTitle}
                        onChange={(e) => setDocumentTitle(e.target.value)}
                        placeholder="e.g., SWE Offer Letter — TechNova"
                        className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-stone-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </div>

                    <div className="sm:col-span-6">
                      <label
                        htmlFor="audit-user-role"
                        className="block text-xs font-semibold text-stone-600 dark:text-zinc-400"
                      >
                        4. Audit From Perspective Of
                      </label>
                      <select
                        id="audit-user-role"
                        value={userRole}
                        onChange={(e) => setUserRole(e.target.value as UserRole)}
                        className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      >
                        {(Object.keys(USER_ROLE_LABELS) as UserRole[]).map((key) => (
                          <option key={key} value={key}>
                            {USER_ROLE_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2 (Simple) / Drop Zone */}
              <div className="space-y-3">
                {isSimple && (
                  <span className="block text-xs font-semibold text-stone-600 dark:text-zinc-400">
                    2. Upload your PDF / photo or paste the text
                  </span>
                )}

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                  className={`rounded-xl border border-dashed px-4 py-3.5 transition-colors ${
                    dragActive
                      ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/30'
                      : 'border-stone-300 bg-stone-50/70 dark:border-zinc-700 dark:bg-zinc-950/60'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    id="audit-file-upload"
                    type="file"
                    tabIndex={-1}
                    aria-hidden="true"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {uploadedFile ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="h-5 w-5 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-zinc-900 dark:text-white">
                            {uploadedFile.fileName}
                          </p>
                          <p className="font-mono text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                            {uploadedFile.mimeType} · {formatBytes(uploadedFile.sizeBytes)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUploadedFile(null)}
                        aria-label={`Remove uploaded file ${uploadedFile.fileName}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3">
                        <FileUp className="h-5 w-5 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                            Drop a contract PDF or photo here
                          </p>
                          <p className="text-xs text-stone-500 dark:text-zinc-400">
                            PDF, PNG, JPG, WebP, TXT · Max 10 MB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        Choose File
                      </button>
                    </div>
                  )}
                </div>

                {/* Paste Text Area */}
                <div>
                  <div className="flex items-baseline justify-between gap-4">
                    <label
                      htmlFor="audit-contract-text"
                      className="block text-xs font-semibold text-stone-600 dark:text-zinc-400"
                    >
                      Or Paste Contract Text
                    </label>
                    <span className="font-mono text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
                      {words} {words === 1 ? 'word' : 'words'}
                    </span>
                  </div>
                  <textarea
                    id="audit-contract-text"
                    rows={isSimple ? 6 : 5}
                    value={contractText}
                    onChange={(e) => {
                      setContractText(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    disabled={Boolean(uploadedFile)}
                    placeholder={
                      uploadedFile
                        ? 'File attached above. Remove the file if you prefer to paste plain text.'
                        : 'Paste your offer letter, freelance contract, rental lease, or NDA here...'
                    }
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-zinc-900 placeholder:text-stone-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Privacy Reassurance (Simple) vs Full Interactive Firewall (Pro) */}
              {isSimple ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/80 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                  <span className="inline-flex items-center gap-2 text-stone-600 dark:text-zinc-300">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>
                      {securityReport.totalPiiRedacted > 0
                        ? `Auto-Privacy On: ${securityReport.totalPiiRedacted} personal detail${securityReport.totalPiiRedacted === 1 ? '' : 's'} will be hidden before scanning.`
                        : 'Auto-Privacy On: Personal details like PAN, phone & email are automatically hidden.'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onExperienceModeChange('pro')}
                    className="font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
                  >
                    Inspect in Pro Studio
                  </button>
                </div>
              ) : (
                <div
                  aria-label="Privacy and digital trust firewall"
                  className="rounded-xl border border-stone-200 bg-stone-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/60 space-y-2.5 animate-soft-scale"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2.5 text-xs">
                      <input
                        type="checkbox"
                        checked={redactPii}
                        onChange={(e) => setRedactPii(e.target.checked)}
                        className="h-4 w-4 rounded border-stone-300 text-teal-600 focus:ring-teal-500 dark:border-zinc-600 dark:bg-zinc-900"
                      />
                      <ShieldCheck
                        className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        Privacy Firewall: Auto-Mask PII Before AI Inference
                      </span>
                    </label>

                    {contractText.trim().length > 0 && securityReport.totalPiiRedacted > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowMaskedPreview((prev) => !prev)}
                        aria-expanded={showMaskedPreview}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
                      >
                        {showMaskedPreview ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hide Masked Preview</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Preview Masked Text</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-500 dark:text-zinc-400">
                    {contractText.trim().length === 0 ? (
                      <span>
                        Detects &amp; masks Emails, Phones, PAN, Aadhaar, SSN, UPI &amp; Bank IDs locally + scans for prompt injections.
                      </span>
                    ) : (
                      <>
                        <span className="font-mono font-medium text-zinc-800 dark:text-zinc-200 tabular-nums">
                          {securityReport.totalPiiRedacted > 0
                            ? `${securityReport.totalPiiRedacted} PII ${redactPii ? 'will be masked' : 'detected (unmasked)'}`
                            : '0 PII detected'}
                        </span>
                        {securityReport.redactedEntities.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {securityReport.redactedEntities
                                .map((e) => `${e.label} (${e.count})`)
                                .join(', ')}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            securityReport.promptInjectionDetected
                              ? 'font-semibold text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {securityReport.promptInjectionDetected
                            ? `${securityReport.injectionAlerts.length} Prompt Injection Alert(s) Isolated`
                            : 'Prompt Injection Scan Clean'}
                        </span>
                      </>
                    )}
                  </div>

                  {securityReport.promptInjectionDetected && (
                    <div
                      role="status"
                      className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                    >
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                      <div className="space-y-1">
                        <p className="font-semibold">
                          Adversarial prompt instruction detected inside contract text
                        </p>
                        <ul className="space-y-0.5 text-[11px] text-amber-800 dark:text-amber-300">
                          {securityReport.injectionAlerts.map((alert) => (
                            <li key={alert.id}>
                              {alert.patternLabel} — <span className="font-mono">&ldquo;{alert.matchedExcerpt}&rdquo;</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {showMaskedPreview && contractText.trim().length > 0 && (
                    <pre className="max-h-36 overflow-y-auto rounded-lg border border-stone-200 bg-white p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                      {liveFirewall.sanitizedText}
                    </pre>
                  )}
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  Clear
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900 transition-all whitespace-nowrap"
                >
                  <span>{isSimple ? 'Check My Contract' : 'Analyze Document'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Right Column: Instant Examples */}
        <section
          aria-label="Sample agreements"
          className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#15181e] lg:col-span-4"
        >
          <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
            {isSimple ? 'Try an Instant Example' : 'Interactive Demo Agreements'}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-zinc-400">
            {isSimple
              ? 'No contract handy? Open one of these real-world examples to see how ClauseGuard catches hidden traps.'
              : 'Load any contract into the editor to test live PII masking & compliance profiles, or open its pre-audited report.'}
          </p>

          <div className="mt-4 divide-y divide-stone-200 dark:divide-zinc-800">
            {SAMPLE_CONTRACTS.map((sample) => {
              const matchingSeed = seededAudits.find(
                (a) => a.documentTitle === sample.title
              );
              return (
                <div key={sample.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {sample.title}
                    </p>
                    {matchingSeed && (
                      <span className="font-mono text-xs font-semibold text-red-600 dark:text-red-400 tabular-nums shrink-0">
                        {matchingSeed.riskScore}/100
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-zinc-400">
                    {sample.subtitle}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-3">
                    {matchingSeed && (
                      <button
                        type="button"
                        onClick={() => onOpenSeededAudit(matchingSeed.id)}
                        className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
                      >
                        View Review
                      </button>
                    )}
                    {matchingSeed && (
                      <span className="text-stone-300 dark:text-zinc-700" aria-hidden="true">·</span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleLoadSample(sample)}
                      className="text-xs font-medium text-stone-600 hover:text-zinc-900 hover:underline dark:text-zinc-300 dark:hover:text-white whitespace-nowrap"
                    >
                      Load into Editor
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
