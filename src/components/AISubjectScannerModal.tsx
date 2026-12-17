import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Sparkles,
  Upload,
  FileText,
  Image as ImageIcon,
  Check,
  Loader2,
  AlertTriangle,
  Key,
  ExternalLink,
  Trash2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { Subject } from '../types';
import { createDefaultModules } from '../utils/storage';
import {
  extractSubjectsFromDocumentWithAI,
  getStoredGeminiApiKey,
  setStoredGeminiApiKey,
  hasGeminiApiKey,
  hasSharedGeminiProxy,
  canAttemptGeminiScan,
  type ExtractedSubjectCandidate,
} from '../utils/geminiAnalyzer';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  semNumber: number;
  existingSubjects: Subject[];
  onAddSubjects: (newSubjects: Subject[], replaceExisting: boolean) => void;
}

interface ReviewSubjectItem extends ExtractedSubjectCandidate {
  tempId: string;
  selected: boolean;
  isDuplicate: boolean;
}

function isStarterPlaceholderSubject(s: Subject): boolean {
  const nameLower = s.name.trim().toLowerCase();
  const codeLower = s.code.trim().toLowerCase();
  const hasAnyMarks =
    s.mseRawMarks !== null ||
    s.ciaMarks !== null ||
    s.seeRawMarks !== null ||
    (s.internalDirectMarks !== undefined && s.internalDirectMarks !== null);
  return !hasAnyMarks && /^subject\s+\d+$/.test(nameLower) && /^sub\s*\d+$/.test(codeLower);
}

export const AISubjectScannerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  semNumber,
  existingSubjects,
  onAddSubjects,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileDataUrl, setFileDataUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [fileTypeLabel, setFileTypeLabel] = useState<'image' | 'pdf' | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [documentType, setDocumentType] = useState<string | null>(null);

  const [reviewItems, setReviewItems] = useState<ReviewSubjectItem[]>([]);

  const onlyPlaceholdersExist =
    existingSubjects.length > 0 && existingSubjects.every(isStarterPlaceholderSubject);
  const [replaceExistingOverride, setReplaceExistingOverride] = useState<boolean | null>(null);
  const replaceExisting = replaceExistingOverride ?? onlyPlaceholdersExist;

  // API Key inline state
  const [showKeySetup, setShowKeySetup] = useState<boolean>(false);
  const [apiKeyInput, setApiKeyInput] = useState<string>(() => getStoredGeminiApiKey());
  const [hasKey, setHasKey] = useState<boolean>(() => hasGeminiApiKey());
  const sharedProxyActive = hasSharedGeminiProxy();

  useEffect(() => {
    if (isOpen) {
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = origOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileSelected = (file: File | undefined | null) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setScanError('File is too large (max 15 MB). Please upload a smaller PDF or image.');
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImg =
      file.type.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)$/i.test(file.name);

    if (!isPdf && !isImg) {
      setScanError('Please upload an image (PNG, JPG, WEBP) or PDF file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setFileDataUrl(result);
      setFileName(file.name);
      setFileTypeLabel(isPdf ? 'pdf' : 'image');
      setScanError(null);
      setScanSummary(null);
      setReviewItems([]);
    };
    reader.onerror = () => {
      setScanError('Failed to read the selected file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = apiKeyInput.trim();
    if (!trimmed) return;
    setStoredGeminiApiKey(trimmed);
    setHasKey(true);
    setShowKeySetup(false);
    setScanError(null);
  };

  const handleScanDocument = async () => {
    if (!fileDataUrl) {
      setScanError('Please upload a Timetable or Semester Scheme photo/PDF first.');
      return;
    }

    if (!canAttemptGeminiScan()) {
      setShowKeySetup(true);
      return;
    }

    const key = getStoredGeminiApiKey();
    setIsScanning(true);
    setScanError(null);
    setScanSummary(null);

    try {
      const result = await extractSubjectsFromDocumentWithAI({
        fileDataUrl,
        fileName,
        semNumber,
        apiKey: key || undefined,
      });

      const nonPlaceholderExisting = existingSubjects.filter(
        (s) => !isStarterPlaceholderSubject(s)
      );

      const mapped: ReviewSubjectItem[] = result.subjects.map((sub, idx) => {
        const dup = nonPlaceholderExisting.some(
          (ex) =>
            ex.code.trim().toLowerCase() === sub.code.trim().toLowerCase() ||
            ex.name.trim().toLowerCase() === sub.name.trim().toLowerCase()
        );
        return {
          ...sub,
          tempId: `scan-${Date.now()}-${idx}`,
          selected: replaceExisting || !dup,
          isDuplicate: dup,
        };
      });

      setReviewItems(mapped);
      setScanSummary(result.summary);
      setDocumentType(result.documentType || null);
      setModelUsed(result.modelUsed || null);
    } catch (err: any) {
      console.error('AI Subject Scan error:', err);
      const msg =
        err?.message ||
        'AI was unable to extract subjects from this document. Please check the file quality or your API key.';
      if (msg.includes('Gemini API Key missing')) {
        setShowKeySetup(true);
      }
      setScanError(msg);
    } finally {
      setIsScanning(false);
    }
  };

  const handleToggleItem = (tempId: string) => {
    setReviewItems((prev) =>
      prev.map((item) =>
        item.tempId === tempId ? { ...item, selected: !item.selected } : item
      )
    );
  };

  const handleUpdateItem = (
    tempId: string,
    patch: Partial<ReviewSubjectItem>
  ) => {
    setReviewItems((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveItem = (tempId: string) => {
    setReviewItems((prev) => prev.filter((item) => item.tempId !== tempId));
  };

  const handleSelectAllToggle = () => {
    const allSelected = reviewItems.every((i) => i.selected);
    setReviewItems((prev) => prev.map((i) => ({ ...i, selected: !allSelected })));
  };

  const selectedCount = reviewItems.filter((i) => i.selected).length;

  const handleConfirmAdd = () => {
    const chosen = reviewItems.filter((i) => i.selected);
    if (chosen.length === 0) return;

    const timestamp = Date.now();
    const createdSubjects: Subject[] = chosen.map((item, idx) => ({
      id: `ai-sub-${timestamp}-${idx}`,
      code: item.code.trim().toUpperCase() || `SUB ${idx + 1}`,
      name: item.name.trim() || `Subject ${idx + 1}`,
      credits: item.credits,
      hasSEE: item.hasSEE,
      hasMSE: item.hasMSE,
      mseMaxScale: item.mseMaxScale,
      mseRawMarks: null,
      ciaMarks: null,
      internalDirectMarks: null,
      seeRawMarks: null,
      favouredGrade: idx < 3 ? 'O' : 'A+',
      modules: createDefaultModules(false, true),
    }));

    onAddSubjects(createdSubjects, replaceExisting);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn overflow-y-auto">
      <div className="relative w-full max-w-3xl glass-panel-deep rounded-3xl border border-[#F4EDE0]/20 shadow-2xl overflow-hidden bg-[#090e1a]/95 text-[#F4EDE0] my-auto max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#F4EDE0]/12 flex items-center justify-between gap-3 bg-gradient-to-r from-[#14213D]/90 via-[#0d172a] to-[#14213D]/90 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#F4EDE0]/15 border border-[#F4EDE0]/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[#F4EDE0]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold font-heading text-[#F4EDE0] truncate">
                AI Subject Scanner • Sem {semNumber}
              </h3>
              <p className="text-[11px] text-[#F4EDE0]/65 truncate">
                Upload your Timetable or Semester Scheme photo/PDF — AI detects and adds all subjects
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowKeySetup((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                hasKey || sharedProxyActive
                  ? 'bg-[#F4EDE0]/10 hover:bg-[#F4EDE0]/20 text-[#F4EDE0] border-[#F4EDE0]/25'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-500/35'
              }`}
              title={
                sharedProxyActive
                  ? 'Shared AI Enabled (Optional: override with personal Gemini key)'
                  : 'Configure free Google Gemini API Key'
              }
            >
              <Key className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {sharedProxyActive ? 'Shared AI' : hasKey ? 'AI Key' : 'Set AI Key'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#F4EDE0]/60 hover:text-[#F4EDE0] hover:bg-[#F4EDE0]/10 transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Inline Gemini API Key Setup Card */}
          {(showKeySetup || (!hasKey && !canAttemptGeminiScan())) && (
            <div className="p-4 rounded-2xl bg-[#14213D]/60 border border-[#F4EDE0]/20 space-y-3 animate-fadeIn">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-[#F4EDE0]" />
                    <span className="text-xs font-bold text-[#F4EDE0]">
                      Google Gemini AI Key Required (100% Free)
                    </span>
                  </div>
                  <p className="text-[11px] text-[#F4EDE0]/70 mt-1">
                    Get a free key in seconds from Google AI Studio and paste it below. Saved only in your browser.
                  </p>
                </div>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F4EDE0] hover:bg-white text-[#14213D] font-bold text-[11px] shrink-0 shadow-sm"
                >
                  <span>Get Free Key</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              <form onSubmit={handleSaveKey} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  required
                  placeholder="Paste Gemini API Key (AIzaSy...)"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl glass-input font-mono text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#F4EDE0] hover:bg-white text-[#14213D] font-bold text-xs shrink-0 cursor-pointer shadow-md"
                >
                  Save Key
                </button>
              </form>
            </div>
          )}

          {/* Upload Box */}
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,.pdf"
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
              className="hidden"
            />

            {!fileDataUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                className="p-8 rounded-2xl border-2 border-dashed border-[#F4EDE0]/25 hover:border-[#F4EDE0]/50 bg-[#090e1a]/50 hover:bg-[#090e1a]/70 transition-all text-center cursor-pointer space-y-2.5 group"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#F4EDE0]/12 border border-[#F4EDE0]/25 flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
                  <Upload className="w-6 h-6 text-[#F4EDE0]" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#F4EDE0]">
                    Click or Drop Timetable / Semester Scheme Here
                  </div>
                  <p className="text-xs text-[#F4EDE0]/60 mt-1">
                    Supports Photos (PNG, JPG, WEBP) and PDFs • Works with college timetables, CBCS course tables, or syllabus schemes
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#090e1a]/60 border border-[#F4EDE0]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {fileTypeLabel === 'image' ? (
                    <img
                      src={fileDataUrl}
                      alt="Uploaded schedule preview"
                      className="w-14 h-14 rounded-xl object-cover border border-[#F4EDE0]/25 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-[#F4EDE0]/12 border border-[#F4EDE0]/25 flex items-center justify-center shrink-0">
                      <FileText className="w-7 h-7 text-[#F4EDE0]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#F4EDE0] truncate">
                      {fileTypeLabel === 'image' ? (
                        <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{fileName}</span>
                    </div>
                    <p className="text-[11px] text-[#F4EDE0]/60 mt-0.5">
                      Ready to scan all subjects & credits with Gemini AI
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isScanning}
                    className="px-3 py-2 rounded-xl bg-[#F4EDE0]/10 hover:bg-[#F4EDE0]/20 text-[#F4EDE0] border border-[#F4EDE0]/20 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Change File
                  </button>

                  <button
                    type="button"
                    onClick={handleScanDocument}
                    disabled={isScanning}
                    className="px-4 py-2 rounded-xl bg-[#F4EDE0] hover:bg-white text-[#14213D] font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isScanning ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Scanning...</span>
                      </>
                    ) : reviewItems.length > 0 ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Re-Scan</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Scan with AI</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Scan Error Banner */}
          {scanError && (
            <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/35 text-rose-200 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold">AI Scan Issue</div>
                <p className="opacity-90 leading-relaxed">{scanError}</p>
              </div>
            </div>
          )}

          {/* Review Extracted Subjects */}
          {reviewItems.length > 0 && (
            <div className="space-y-3 animate-fadeIn">
              {/* Summary Bar */}
              <div className="p-3.5 rounded-2xl bg-[#14213D]/60 border border-[#F4EDE0]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#F4EDE0]">
                      {reviewItems.length} Subjects Detected
                    </span>
                    {documentType && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#F4EDE0]/15 border border-[#F4EDE0]/25 text-[#F4EDE0]">
                        {documentType}
                      </span>
                    )}
                    {modelUsed && (
                      <span className="text-[10px] font-mono text-[#F4EDE0]/60">
                        via {modelUsed}
                      </span>
                    )}
                  </div>
                  {scanSummary && (
                    <p className="text-[11px] text-[#F4EDE0]/70">{scanSummary}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSelectAllToggle}
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F4EDE0]/10 hover:bg-[#F4EDE0]/20 border border-[#F4EDE0]/20 text-[#F4EDE0] shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  {reviewItems.every((i) => i.selected) ? 'Deselect All' : 'Select All'}
                </button>
              </div>

              {/* Add Mode Selector (Replace vs Append) */}
              {existingSubjects.length > 0 && (
                <div className="p-3 rounded-2xl bg-[#090e1a]/60 border border-[#F4EDE0]/12 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#F4EDE0]/75 font-medium">
                    {onlyPlaceholdersExist
                      ? 'Starter placeholders (Subject 1–4) detected:'
                      : `Semester ${semNumber} currently has ${existingSubjects.length} subject(s):`}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setReplaceExistingOverride(false)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                        !replaceExisting
                          ? 'bg-[#F4EDE0] text-[#14213D] border-[#F4EDE0] shadow-xs'
                          : 'bg-[#F4EDE0]/8 text-[#F4EDE0]/70 border-[#F4EDE0]/20 hover:text-[#F4EDE0]'
                      }`}
                    >
                      Add to Existing
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplaceExistingOverride(true)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                        replaceExisting
                          ? 'bg-[#F4EDE0] text-[#14213D] border-[#F4EDE0] shadow-xs'
                          : 'bg-[#F4EDE0]/8 text-[#F4EDE0]/70 border-[#F4EDE0]/20 hover:text-[#F4EDE0]'
                      }`}
                    >
                      {onlyPlaceholdersExist ? 'Replace Subject 1–4' : 'Replace All Existing'}
                    </button>
                  </div>
                </div>
              )}

              {/* Editable Subject Checklist */}
              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                {reviewItems.map((item) => (
                  <div
                    key={item.tempId}
                    className={`p-3 rounded-2xl border transition-all space-y-2 ${
                      item.selected
                        ? 'bg-[#090e1a]/70 border-[#F4EDE0]/25'
                        : 'bg-[#090e1a]/40 border-[#F4EDE0]/10 opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleItem(item.tempId)}
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-all ${
                          item.selected
                            ? 'bg-[#F4EDE0] border-[#F4EDE0] text-[#14213D]'
                            : 'bg-[#090e1a]/60 border-[#F4EDE0]/30'
                        }`}
                        title={item.selected ? 'Included' : 'Excluded'}
                      >
                        {item.selected && <Check className="w-3.5 h-3.5" />}
                      </button>

                      <input
                        type="text"
                        value={item.code}
                        onChange={(e) =>
                          handleUpdateItem(item.tempId, { code: e.target.value })
                        }
                        placeholder="CODE"
                        className="w-24 sm:w-28 px-2 py-1 rounded-lg glass-input text-xs font-mono uppercase font-bold"
                      />

                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) =>
                          handleUpdateItem(item.tempId, { name: e.target.value })
                        }
                        placeholder="Subject Name"
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-lg glass-input text-xs font-semibold"
                      />

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.tempId)}
                        className="p-1.5 rounded-lg text-[#F4EDE0]/50 hover:text-rose-400 hover:bg-rose-500/15 cursor-pointer shrink-0"
                        title="Remove from list"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Quick Subject Metadata Controls */}
                    <div className="flex flex-wrap items-center gap-2 pl-7 text-[11px]">
                      <select
                        value={item.credits}
                        onChange={(e) =>
                          handleUpdateItem(item.tempId, { credits: Number(e.target.value) })
                        }
                        className="px-2 py-0.5 rounded-lg glass-input text-[11px] font-mono"
                      >
                        {[0, 1, 2, 3, 4, 5, 6].map((c) => (
                          <option key={c} value={c}>
                            {c} {c === 1 ? 'Credit' : 'Credits'}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateItem(item.tempId, { hasMSE: !item.hasMSE })
                        }
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                          item.hasMSE
                            ? 'bg-[#F4EDE0]/15 border-[#F4EDE0]/30 text-[#F4EDE0]'
                            : 'bg-[#090e1a]/50 border-[#F4EDE0]/12 text-[#F4EDE0]/55'
                        }`}
                      >
                        {item.hasMSE ? `MSE: ${item.mseMaxScale}M` : 'No MSE'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateItem(item.tempId, { hasSEE: !item.hasSEE })
                        }
                        className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                          item.hasSEE
                            ? 'bg-[#F4EDE0]/15 border-[#F4EDE0]/30 text-[#F4EDE0]'
                            : 'bg-[#090e1a]/50 border-[#F4EDE0]/12 text-[#F4EDE0]/55'
                        }`}
                      >
                        {item.hasSEE ? 'Has SEE' : '100% CIE'}
                      </button>

                      <span className="px-2 py-0.5 rounded-lg bg-[#F4EDE0]/10 border border-[#F4EDE0]/15 text-[10px] uppercase font-mono text-[#F4EDE0]/75">
                        {item.category}
                      </span>

                      {item.isDuplicate && !replaceExisting && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-semibold">
                          Already in Sem {semNumber}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#F4EDE0]/12 bg-[#090e1a]/90 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#F4EDE0]/60 hidden sm:inline">
            You can edit credits, MSE/SEE schemes, or remove any course before adding.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-[#F4EDE0]/70 hover:text-[#F4EDE0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={handleConfirmAdd}
              className="px-5 py-2 rounded-xl bg-[#F4EDE0] hover:bg-white text-[#14213D] font-bold text-xs shadow-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                Add {selectedCount > 0 ? `${selectedCount} ` : ''}Subject{selectedCount === 1 ? '' : 's'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
