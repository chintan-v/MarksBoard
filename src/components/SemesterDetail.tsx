import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  Sparkles,
  ArrowLeft,
  BookOpen,
  Search,
  CheckCircle2,
  Circle,
  Calendar,
  FileText,
  ChevronDown,
  PenLine,
} from 'lucide-react';
import type { LetterGrade, Semester, StudentProfile, Subject } from '../types';
import { calculateSemesterResult, isSemesterComplete } from '../utils/gradeCalculations';
import { createDefaultModules } from '../utils/storage';
import { SubjectCard } from './SubjectCard';
import { SubjectModuleTrackerModal } from './SubjectModuleTrackerModal';
import { TargetGradePredictorModal } from './TargetGradePredictorModal';
import { SemesterPredictorModal } from './SemesterPredictorModal';
import { AttendancePlannerModal } from './AttendancePlannerModal';
import { AISubjectScannerModal } from './AISubjectScannerModal';
import { useModalBackNavigation } from '../utils/navigationHistory';

interface Props {
  profile: StudentProfile;
  semester: Semester;
  onUpdateSemester: (updated: Semester) => void;
  onBackToOverview: () => void;
  onSelectSemester: (semNum: number) => void;
  onOpenGradeCard: () => void;
  allSemesters: Semester[];
  onRequireAuth?: (reason: string) => void;
}

export const SemesterDetail: React.FC<Props> = ({
  profile,
  semester,
  onUpdateSemester,
  onBackToOverview,
  onSelectSemester,
  onOpenGradeCard,
  allSemesters,
  onRequireAuth,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredSemNum, setHoveredSemNum] = useState<number | null>(null);
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAiScannerOpen, setIsAiScannerOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement | null>(null);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCredits, setNewCredits] = useState<number>(4);
  const [newHasSEE, setNewHasSEE] = useState<boolean>(true);
  const [newHasMSE, setNewHasMSE] = useState<boolean>(true);
  const [newMseMaxScale, setNewMseMaxScale] = useState<number>(30);

  // Active sub-modals
  const [activeModuleTrackerSubject, setActiveModuleTrackerSubject] = useState<Subject | null>(null);
  const [activeTargetPredictorSubject, setActiveTargetPredictorSubject] = useState<Subject | null>(null);
  const [isSimulateModalOpen, setIsSimulateModalOpen] = useState<boolean>(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState<boolean>(false);

  // Close sub-modals one step at a time when pressing Chrome's Back button
  useModalBackNavigation(isAddModalOpen, () => setIsAddModalOpen(false));
  useModalBackNavigation(isAiScannerOpen, () => setIsAiScannerOpen(false));
  useModalBackNavigation(activeModuleTrackerSubject !== null, () =>
    setActiveModuleTrackerSubject(null)
  );
  useModalBackNavigation(activeTargetPredictorSubject !== null, () =>
    setActiveTargetPredictorSubject(null)
  );
  useModalBackNavigation(isSimulateModalOpen, () => setIsSimulateModalOpen(false));
  useModalBackNavigation(isAttendanceModalOpen, () => setIsAttendanceModalOpen(false));

  // Close the "+ Add Subject" options menu when clicking outside or pressing Escape
  useEffect(() => {
    if (!isAddMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setIsAddMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAddMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAddMenuOpen]);

  const semResult = calculateSemesterResult(semester.subjects);

  const handleUpdateSubject = (updated: Subject) => {
    if (profile.isGuest) {
      onRequireAuth?.('update subject examination marks or curriculum details');
      return;
    }
    const updatedSubjects = semester.subjects.map((s) => (s.id === updated.id ? updated : s));
    onUpdateSemester({
      ...semester,
      subjects: updatedSubjects,
    });
  };

  const handleDeleteSubject = (id: string) => {
    if (profile.isGuest) {
      onRequireAuth?.('delete subjects from this semester');
      return;
    }
    const updatedSubjects = semester.subjects.filter((s) => s.id !== id);
    onUpdateSemester({
      ...semester,
      subjects: updatedSubjects,
    });
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (profile.isGuest) {
      onRequireAuth?.('add new custom engineering subjects');
      return;
    }
    if (!newName.trim() && !newCode.trim()) return;
    const nextIdx = semester.subjects.length + 1;

    const newSub: Subject = {
      id: `custom-sub-${Date.now()}`,
      code: newCode.trim().toUpperCase() || `SUB ${nextIdx}`,
      name: newName.trim() || `Subject ${nextIdx}`,
      credits: newCredits,
      hasSEE: newHasSEE,
      hasMSE: newHasMSE,
      mseMaxScale: newMseMaxScale,
      mseRawMarks: null,
      ciaMarks: null,
      seeRawMarks: null,
      favouredGrade: 'O',
      modules: createDefaultModules(false, true),
    };

    onUpdateSemester({
      ...semester,
      subjects: [...semester.subjects, newSub],
    });

    setNewCode('');
    setNewName('');
    setNewCredits(4);
    setNewHasSEE(true);
    setNewHasMSE(true);
    setNewMseMaxScale(30);
    setIsAddModalOpen(false);
  };

  const handleAddAiSubjects = (newSubjects: Subject[], replaceExisting: boolean) => {
    if (profile.isGuest) {
      onRequireAuth?.('add scanned subjects to your semester');
      return;
    }
    onUpdateSemester({
      ...semester,
      subjects: replaceExisting ? newSubjects : [...semester.subjects, ...newSubjects],
    });
  };

  const handleApplySimulatedMarks = (updatedSubjects: Subject[]) => {
    if (profile.isGuest) {
      onRequireAuth?.('save simulated marks to your semester scorecard');
      return;
    }
    onUpdateSemester({
      ...semester,
      subjects: updatedSubjects,
    });
  };

  const filteredSubjects = semester.subjects.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Navigation & Borderless Spotlight Semester Strip (flush below Header) */}
      <div className="-mt-6 flex flex-col-reverse md:flex-row md:items-stretch justify-between gap-3 md:gap-6">
        <button
          onClick={onBackToOverview}
          className="inline-flex items-center gap-2.5 pb-1 md:pt-5 md:pb-2 text-base sm:text-lg font-semibold text-[#F4EDE0]/80 hover:text-[#F4EDE0] transition-colors group cursor-pointer shrink-0 self-start md:self-center"
        >
          <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
          <span>Back to All Semesters Overview</span>
        </button>

        {/* Boxless Semester Sequence with Spotlight emerging directly from below Header */}
        <div className="overflow-x-auto max-w-full scrollbar-none">
          {(() => {
            const spotlightSemNum = hoveredSemNum ?? semester.semNumber;
            const semCount = Math.max(1, allSemesters.length);
            const activeIdx = allSemesters.findIndex((s) => s.semNumber === spotlightSemNum);

            return (
              <div
                onMouseLeave={() => setHoveredSemNum(null)}
                style={{ gridTemplateColumns: `repeat(${semCount}, minmax(60px, 1fr))` }}
                className="sem-spotlight-dock relative inline-grid select-none"
              >
                {activeIdx >= 0 && (
                  <div
                    aria-hidden="true"
                    className="sem-spotlight-tracker pointer-events-none absolute top-0 bottom-0 left-0 z-0"
                    style={{
                      width: `${100 / semCount}%`,
                      transform: `translateX(${activeIdx * 100}%)`,
                    }}
                  >
                    <div className="sem-spotlight-bar" />
                    <div className="sem-spotlight-cone" />
                  </div>
                )}

                {allSemesters.map((s) => {
                  const isLit = s.semNumber === spotlightSemNum;
                  return (
                    <button
                      key={s.semNumber}
                      type="button"
                      onMouseEnter={() => setHoveredSemNum(s.semNumber)}
                      onFocus={() => setHoveredSemNum(s.semNumber)}
                      onBlur={() => setHoveredSemNum(null)}
                      onClick={() => {
                        setHoveredSemNum(null);
                        onSelectSemester(s.semNumber);
                      }}
                      className={`relative z-10 px-3 sm:px-3.5 pt-5 pb-3 text-xs whitespace-nowrap transition-colors duration-200 cursor-pointer flex items-center justify-center ${
                        isLit ? 'sem-spotlight-btn-lit' : 'sem-spotlight-btn'
                      }`}
                    >
                      Sem {s.semNumber}
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Main Top Card - Full Width, High-Impact & Spacious */}
      <div className="w-full glass-panel rounded-3xl border border-[#F4EDE0]/16 p-6 sm:p-8 relative overflow-hidden shadow-2xl space-y-6 transition-all duration-300 bg-gradient-to-br from-[#14213D]/90 via-[#1a2b4f]/75 to-[#14213D]/90">
        {/* Ambient Glows */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full blur-[140px] pointer-events-none bg-[#F4EDE0]/8" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#14213D]/80 rounded-full blur-[120px] pointer-events-none" />

        {/* Top Header Row: Greeting, Tagline, Semester & Mark as Done */}
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5 pb-1">
          <div className="space-y-3">
            <div className="flex items-center gap-3.5">
              <div className="shrink-0 flex items-center justify-center select-none">
                {profile.avatar?.startsWith('http') ? (
                  <img src={profile.avatar} alt="Profile" className="w-11 h-11 rounded-full object-cover" />
                ) : (
                  <span className="text-4xl leading-none">{profile.avatar || '👨‍💻'}</span>
                )}
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-[#F4EDE0] tracking-tight">
                  {(() => {
                    const hour = new Date().getHours();
                    if (hour >= 5 && hour < 12) return `Rise & grind, ${profile.name.split(' ')[0]} ☕`;
                    if (hour >= 12 && hour < 17) return `What's poppin', ${profile.name.split(' ')[0]} 🔥`;
                    if (hour >= 17 && hour < 22) return `Evening locked in, ${profile.name.split(' ')[0]} 💻`;
                    return `Midnight oil burning, ${profile.name.split(' ')[0]} 🌙`;
                  })()}
                </h1>
                {profile.bio && (
                  <div className="text-xs sm:text-sm text-[#F4EDE0]/80 font-medium mt-1">
                    {profile.bio}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Which Semester + Mark as Done Button */}
          {(() => {
            const isDone = isSemesterComplete(semester);
            return (
              <div className="flex items-center gap-3 flex-wrap self-start md:self-auto">
                <span className="font-heading font-extrabold text-[#F4EDE0] text-lg">
                  {semester.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (profile.isGuest) {
                      onRequireAuth?.('mark semester completion status');
                      return;
                    }
                    onUpdateSemester({
                      ...semester,
                      isCompleted: !isDone,
                      manuallyUnmarked: isDone,
                    });
                  }}
                  className={`px-3.5 py-1.5 rounded-full font-bold text-xs flex items-center gap-1.5 transition-all border cursor-pointer ${
                    isDone
                      ? 'bg-[#F4EDE0]/20 text-[#F4EDE0] border-[#F4EDE0]/35 hover:bg-[#F4EDE0]/30'
                      : 'bg-[#F4EDE0]/8 text-[#F4EDE0]/80 border-[#F4EDE0]/20 hover:bg-[#F4EDE0]/15 hover:text-[#F4EDE0]'
                  }`}
                  title={isDone ? 'Click to unmark semester' : 'Click to mark semester as done'}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#F4EDE0]" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-[#F4EDE0]/60" />
                  )}
                  <span>{isDone ? 'Done' : 'Mark as Done'}</span>
                </button>
              </div>
            );
          })()}
        </div>

        {/* Bottom Metrics: Full-Width 4-Column Bar with Vertical Dividers (matching Overview) */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-y-6 w-full">
          {/* Metric 1: SGPA */}
          <div className="px-4 sm:px-6 py-2 text-center flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-[#F4EDE0]/70 uppercase tracking-wider block">
              Semester SGPA
            </span>
            <div className="text-3xl sm:text-4xl font-black font-heading text-[#F4EDE0] my-1.5">
              {semResult.sgpa}
            </div>
            <span className="font-cursive text-xs text-[#F4EDE0]/80 block leading-snug">
              {semResult.totalGradePoints} Total Credit Points
            </span>
          </div>

          {/* Metric 2: Percentage */}
          <div className="px-4 sm:px-6 py-2 text-center flex flex-col justify-between border-l border-[#F4EDE0]/15">
            <span className="text-[11px] font-semibold text-[#F4EDE0]/70 uppercase tracking-wider block">
              Equivalent Percentage
            </span>
            <div className="text-3xl sm:text-4xl font-black font-heading text-[#F4EDE0] my-1.5">
              {semResult.percentage}%
            </div>
            <span className="font-cursive text-xs text-[#F4EDE0]/80 block leading-snug">
              Standard University CBCS
            </span>
          </div>

          {/* Metric 3: Credits */}
          <div className="px-4 sm:px-6 py-2 text-center flex flex-col justify-between lg:border-l lg:border-[#F4EDE0]/15">
            <span className="text-[11px] font-semibold text-[#F4EDE0]/70 uppercase tracking-wider block">
              Credits Cleared
            </span>
            <div className="text-3xl sm:text-4xl font-black font-heading text-[#F4EDE0] my-1.5">
              {semResult.earnedCredits} <span className="text-base font-normal text-[#F4EDE0]/65">/ {semResult.totalCredits}</span>
            </div>
            <span className="font-cursive text-xs text-[#F4EDE0]/80 block leading-snug">
              {semester.subjects.length} Registered Courses
            </span>
          </div>

          {/* Metric 4: Academic Standing */}
          <div className="px-4 sm:px-6 py-2 text-center flex flex-col justify-between border-l border-[#F4EDE0]/15">
            <span className="text-[11px] font-semibold text-[#F4EDE0]/70 uppercase tracking-wider block">
              Academic Standing
            </span>
            <div className="text-lg sm:text-xl xl:text-2xl font-black font-heading text-[#F4EDE0] my-1.5 leading-tight" title={semResult.statusBadge.label}>
              {semResult.statusBadge.label}
            </div>
            <span className="font-cursive text-xs text-[#F4EDE0]/80 truncate block leading-snug">
              {semResult.statusBadge.tagline}
            </span>
          </div>
        </div>
      </div>

      {/* Control Bar: Search, Add Subject, Reset, Simulate */}
      <div className="relative z-20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl glass-card border border-[#F4EDE0]/12">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#F4EDE0]/50 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search subjects by name or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-2 rounded-xl glass-input placeholder:text-[#F4EDE0]/40"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenGradeCard}
            className="px-3.5 py-2 rounded-xl bg-[#F4EDE0]/15 hover:bg-[#F4EDE0]/25 text-[#F4EDE0] text-xs font-medium transition-all border border-[#F4EDE0]/30 flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Print Official Grade Card & Summary"
          >
            <FileText className="w-3.5 h-3.5 text-[#F4EDE0]" /> Grade Sheet
          </button>

          <button
            type="button"
            onClick={() => setIsAttendanceModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#F4EDE0]/15 hover:bg-[#F4EDE0]/25 text-[#F4EDE0] text-xs font-medium transition-all border border-[#F4EDE0]/30 flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Calendar className="w-3.5 h-3.5 text-[#F4EDE0]" /> Attendance & Leaves
          </button>

          <button
            type="button"
            onClick={() => setIsSimulateModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#F4EDE0]/15 hover:bg-[#F4EDE0]/25 text-[#F4EDE0] text-xs font-medium transition-all border border-[#F4EDE0]/30 flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F4EDE0]" /> Predict Sem Result
          </button>

          <div className="relative" ref={addMenuRef}>
            <button
              type="button"
              onClick={() => {
                if (profile.isGuest) {
                  onRequireAuth?.('add custom engineering subjects');
                  return;
                }
                setIsAddMenuOpen((prev) => !prev);
              }}
              aria-expanded={isAddMenuOpen}
              aria-haspopup="menu"
              className="px-3.5 py-2 rounded-xl bg-[#F4EDE0] hover:bg-white text-[#14213D] font-bold text-xs transition-all shadow-md shadow-black/25 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#14213D]" />
              <span>Add Subject</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#14213D] transition-transform duration-200 ${
                  isAddMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isAddMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 rounded-2xl glass-panel-deep border border-[#F4EDE0]/20 bg-[#090e1a]/95 shadow-2xl p-1.5 z-50 animate-fadeIn space-y-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsAddMenuOpen(false);
                    setIsAddModalOpen(true);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-[#F4EDE0]/15 transition-colors flex items-start gap-2.5 cursor-pointer group"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#F4EDE0]/12 border border-[#F4EDE0]/20 flex items-center justify-center shrink-0 mt-0.5">
                    <PenLine className="w-3.5 h-3.5 text-[#F4EDE0]" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F4EDE0]">
                      Add Subject Manually
                    </div>
                    <div className="text-[10px] text-[#F4EDE0]/65 leading-tight mt-0.5">
                      Enter course code, title & credits
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsAddMenuOpen(false);
                    setIsAiScannerOpen(true);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl text-left hover:bg-[#F4EDE0]/15 transition-colors flex items-start gap-2.5 cursor-pointer group"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#F4EDE0]/15 border border-[#F4EDE0]/30 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F4EDE0]" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#F4EDE0]">
                      Scan with AI
                    </div>
                    <div className="text-[10px] text-[#F4EDE0]/65 leading-tight mt-0.5">
                      Upload Timetable or Scheme photo / PDF
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Subjects Grid - Comfortable Breathing Room and Optimal Width */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredSubjects.map((sub) => (
          <SubjectCard
            key={sub.id}
            subject={sub}
            onUpdate={handleUpdateSubject}
            onDelete={handleDeleteSubject}
            onOpenModuleTracker={(s) => setActiveModuleTrackerSubject(s)}
            onOpenTargetPredictor={(s) => setActiveTargetPredictorSubject(s)}
            isGuest={profile.isGuest}
            onRequireAuth={onRequireAuth}
          />
        ))}
      </div>

      {filteredSubjects.length === 0 && (
        <div className="text-center py-12 glass-card rounded-2xl border border-[#F4EDE0]/12 space-y-3">
          <BookOpen className="w-8 h-8 text-[#F4EDE0]/40 mx-auto" />
          <h4 className="text-sm font-semibold text-[#F4EDE0]">No Subjects Found</h4>
          <p className="text-xs text-[#F4EDE0]/60">
            {searchQuery ? 'Try clearing your search term.' : 'Click "Add Subject" to add courses manually or scan your timetable with AI.'}
          </p>
        </div>
      )}

      {/* Add Subject Modal */}
      {isAddModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn overflow-y-auto">
            <div className="relative w-full max-w-md glass-panel-deep rounded-3xl border border-[#F4EDE0]/20 shadow-2xl overflow-hidden bg-[#14213D]/95 p-6 space-y-4 my-auto">
              <h3 className="text-lg font-bold font-heading text-[#F4EDE0]">
                Add New Engineering Subject
              </h3>

              <form onSubmit={handleAddSubject} className="space-y-3 text-xs">
                <div>
                  <label className="text-[#F4EDE0]/70 block mb-1">Subject Code</label>
                  <input
                    type="text"
                    placeholder={`e.g. SUB ${semester.subjects.length + 1} or Course Code`}
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-input uppercase font-mono"
                  />
                </div>

                <div>
                  <label className="text-[#F4EDE0]/70 block mb-1">Subject Title / Course Name *</label>
                  <input
                    type="text"
                    placeholder={`e.g. Subject ${semester.subjects.length + 1} or Course Title`}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl glass-input"
                  />
                </div>

                <div>
                  <label className="text-[#F4EDE0]/70 block mb-1">Credits Assigned</label>
                  <select
                    value={newCredits}
                    onChange={(e) => setNewCredits(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl glass-input bg-[#090e1a]"
                  >
                    <option value={4}>4 Credits</option>
                    <option value={3}>3 Credits</option>
                    <option value={2}>2 Credits</option>
                    <option value={1}>1 Credit</option>
                    <option value={0}>0 Credits</option>
                  </select>
                </div>

                <div className="p-3 rounded-xl bg-[#090e1a]/60 border border-[#F4EDE0]/10 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-[#F4EDE0]/80">
                    <input
                      type="checkbox"
                      checked={newHasSEE}
                      onChange={(e) => setNewHasSEE(e.target.checked)}
                      className="accent-[#F4EDE0]"
                    />
                    Has Semester End Exam (SEE - 80 M)?
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-[#F4EDE0]/80">
                    <input
                      type="checkbox"
                      checked={newHasMSE}
                      onChange={(e) => setNewHasMSE(e.target.checked)}
                      className="accent-[#F4EDE0]"
                    />
                    Has Mid Semester Exam (MSE - 40 M)?
                  </label>
                </div>

                {/* MSE Conversion Scale Scheme in Add Modal */}
                {newHasMSE && (
                  <div className="p-3 rounded-xl bg-[#090e1a]/60 border border-[#F4EDE0]/10 space-y-1.5">
                    <label className="text-[#F4EDE0]/80 block font-semibold text-[11px]">
                      MSE Conversion Scale Scheme:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewMseMaxScale(30)}
                        className={`p-2.5 rounded-xl text-left border text-xs transition-all cursor-pointer ${
                          newMseMaxScale === 30
                            ? 'bg-[#F4EDE0]/20 border-[#F4EDE0]/50 text-[#F4EDE0] shadow-md'
                            : 'bg-[#090e1a]/70 border-[#F4EDE0]/10 text-[#F4EDE0]/60 hover:text-[#F4EDE0]'
                        }`}
                      >
                        <div className="font-bold text-[11px]">Convert to 30 M</div>
                        <div className="text-[10px] text-[#F4EDE0]/60 mt-0.5">
                          {newHasSEE ? '30 MSE + 30 CIA (Standard)' : '30 MSE + 70 CIA (100% CIE)'}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewMseMaxScale(20)}
                        className={`p-2.5 rounded-xl text-left border text-xs transition-all cursor-pointer ${
                          newMseMaxScale === 20
                            ? 'bg-[#F4EDE0]/20 border-[#F4EDE0]/50 text-[#F4EDE0] shadow-md'
                            : 'bg-[#090e1a]/70 border-[#F4EDE0]/10 text-[#F4EDE0]/60 hover:text-[#F4EDE0]'
                        }`}
                      >
                        <div className="font-bold text-[11px] text-[#F4EDE0]">Convert to 20 M</div>
                        <div className="text-[10px] text-[#F4EDE0]/60 mt-0.5">
                          {newHasSEE ? '20 MSE + 40 CIA (Special)' : '20 MSE + 80 CIA (100% CIE)'}
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-[#F4EDE0]/70 hover:text-[#F4EDE0] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#F4EDE0] hover:bg-white text-[#14213D] font-bold shadow-lg shadow-black/30 cursor-pointer"
                  >
                    Add Course
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Module Tracker Modal */}
      {activeModuleTrackerSubject && (
        <SubjectModuleTrackerModal
          isOpen={true}
          onClose={() => setActiveModuleTrackerSubject(null)}
          subject={activeModuleTrackerSubject}
          onUpdateSubject={handleUpdateSubject}
          isGuest={profile.isGuest}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* Target Grade & SEE Predictor Modal */}
      {activeTargetPredictorSubject && (
        <TargetGradePredictorModal
          isOpen={true}
          onClose={() => setActiveTargetPredictorSubject(null)}
          subject={activeTargetPredictorSubject}
          onSelectFavouredGrade={(grade: LetterGrade) => {
            if (profile.isGuest) {
              onRequireAuth?.('save favoured grade to this subject');
              return;
            }
            handleUpdateSubject({
              ...activeTargetPredictorSubject,
              favouredGrade: grade,
            });
          }}
          isGuest={profile.isGuest}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* Attendance & Leave Planner Modal */}
      {isAttendanceModalOpen && semester && (
        <AttendancePlannerModal
          isOpen={isAttendanceModalOpen}
          onClose={() => setIsAttendanceModalOpen(false)}
          semester={semester}
          onUpdateSemester={onUpdateSemester}
          isGuest={profile.isGuest}
          onRequireAuth={onRequireAuth}
        />
      )}

      {/* Semester What-If Predictor Modal */}
      <SemesterPredictorModal
        isOpen={isSimulateModalOpen}
        onClose={() => setIsSimulateModalOpen(false)}
        semNumber={semester.semNumber}
        subjects={semester.subjects}
        onApplyExpectedMarks={handleApplySimulatedMarks}
      />

      {/* AI Timetable / Scheme Subject Scanner Modal */}
      {isAiScannerOpen && (
        <AISubjectScannerModal
          isOpen={true}
          onClose={() => setIsAiScannerOpen(false)}
          semNumber={semester.semNumber}
          existingSubjects={semester.subjects}
          onAddSubjects={handleAddAiSubjects}
        />
      )}
    </div>
  );
};
