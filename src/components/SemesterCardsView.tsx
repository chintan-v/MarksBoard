import React from 'react';
import {
  GraduationCap,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  Circle,
} from 'lucide-react';
import type { StudentProfile, Semester } from '../types';
import {
  calculateCGPA,
  calculateSemesterResult,
  isSemesterComplete,
} from '../utils/gradeCalculations';

interface Props {
  profile: StudentProfile;
  onSelectSemester: (semNumber: number) => void;
  onSimulateSemester: (semNumber: number) => void;
  onRequireAuth?: (reason: string) => void;
  onUpdateSemester?: (updated: Semester) => void;
}

export const SemesterCardsView: React.FC<Props> = ({
  profile,
  onSelectSemester,
  onSimulateSemester,
  onRequireAuth,
  onUpdateSemester,
}) => {
  const globalCGPA = calculateCGPA(profile.semesters, profile.currentSemester);

  const handleToggleSemesterDone = (
    e: React.MouseEvent,
    sem: Semester,
    isDone: boolean
  ) => {
    e.stopPropagation();
    if (!onUpdateSemester) return;
    if (profile.isGuest) {
      onRequireAuth?.('toggle semester completion status');
      return;
    }
    onUpdateSemester({
      ...sem,
      isCompleted: !isDone,
      manuallyUnmarked: isDone,
    });
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Main Top Card - Full Width, High-Impact & Spacious */}
      <div className="w-full glass-panel rounded-3xl border border-[#F4EDE0]/16 p-6 sm:p-8 bg-gradient-to-br from-[#14213D]/90 via-[#1a2b4f]/75 to-[#14213D]/90 relative overflow-hidden shadow-2xl space-y-6">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#F4EDE0]/8 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#14213D]/80 rounded-full blur-[120px] pointer-events-none" />

        {/* Top Header Row: Greeting & Tagline */}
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
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-[#F4EDE0] tracking-tight">
                    {(() => {
                      const hour = new Date().getHours();
                      if (hour >= 5 && hour < 12) return `Rise & grind, ${profile.name.split(' ')[0]} ☕`;
                      if (hour >= 12 && hour < 17) return `What's poppin', ${profile.name.split(' ')[0]} 🔥`;
                      if (hour >= 17 && hour < 22) return `Evening locked in, ${profile.name.split(' ')[0]} 💻`;
                      return `Midnight oil burning, ${profile.name.split(' ')[0]} 🌙`;
                    })()}
                  </h1>
                  {profile.isGuest && (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#F4EDE0]/15 text-[#F4EDE0] border border-[#F4EDE0]/30 shrink-0">
                      DEMO ACCOUNT
                    </span>
                  )}
                </div>
                {profile.bio && (
                  <div className="text-xs sm:text-sm text-[#F4EDE0]/80 font-medium mt-1">
                    {profile.bio}
                  </div>
                )}
              </div>
            </div>

            {profile.isGuest && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onRequireAuth?.('customize profile or save changes')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4EDE0] hover:bg-white text-[#14213D] font-bold text-xs transition-all shadow-md cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#14213D]" />
                  <span>Create Account to Save Marks</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Metrics: Full-Width 4-Column Bar with Vertical Dividers */}
        <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-y-6 w-full">
          {/* Metric 1: Cumulative CGPA */}
          <div className="px-4 sm:px-6 py-2 text-center flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-[#F4EDE0]/70 uppercase tracking-wider block">
              Cumulative CGPA
            </span>
            <div className="text-3xl sm:text-4xl font-black font-heading text-[#F4EDE0] my-1.5">
              {globalCGPA.cgpa > 0 ? globalCGPA.cgpa : '—'}
            </div>
            <span className="font-rouge text-base text-[#F4EDE0]/75 block leading-snug">
              Target Goal: {profile.targetCGPA}
            </span>
          </div>

          {/* Metric 2: Percentage */}
          <div className="px-4 sm:px-6 py-2 text-center flex flex-col justify-between border-l border-[#F4EDE0]/15">
            <span className="text-[11px] font-semibold text-[#F4EDE0]/70 uppercase tracking-wider block">
              Degree Percentage
            </span>
            <div className="text-3xl sm:text-4xl font-black font-heading text-[#F4EDE0] my-1.5">
              {globalCGPA.percentage > 0 ? `${globalCGPA.percentage}%` : '—'}
            </div>
            <span className="font-rouge text-base text-[#F4EDE0]/75 block leading-snug">
              Standard University CBCS
            </span>
          </div>

          {/* Metric 3: Total Credits */}
          <div className="px-4 sm:px-6 py-2 text-center flex flex-col justify-between lg:border-l lg:border-[#F4EDE0]/15">
            <span className="text-[11px] font-semibold text-[#F4EDE0]/70 uppercase tracking-wider block">
              Earned Degree Credits
            </span>
            <div className="text-3xl sm:text-4xl font-black font-heading text-[#F4EDE0] my-1.5">
              {globalCGPA.totalCredits} <span className="text-base font-normal text-[#F4EDE0]/65">Credits</span>
            </div>
            <span className="font-rouge text-base text-[#F4EDE0]/75 block leading-snug">
              {globalCGPA.completedSemestersCount > 0
                ? `Across ${globalCGPA.completedSemestersCount} Completed ${
                    globalCGPA.completedSemestersCount === 1 ? 'Semester' : 'Semesters'
                  }`
                : 'Across Completed Semesters'}
            </span>
          </div>

          {/* Metric 4: Degree Standing */}
          <div className="px-4 sm:px-6 py-2 text-center flex flex-col justify-between border-l border-[#F4EDE0]/15">
            <span className="text-[11px] font-semibold text-[#F4EDE0]/70 uppercase tracking-wider block">
              Academic Standing
            </span>
            <div className="text-xl sm:text-2xl font-black font-heading text-[#F4EDE0] my-1.5 truncate">
              {globalCGPA.totalCredits === 0 ? 'AWAITING MARKS ⏳' :
               globalCGPA.cgpa >= 10.0 ? 'UNTOUCHABLE AURA 👑' :
               globalCGPA.cgpa >= 9.0 ? 'DISTINCTION 🏆' :
               globalCGPA.cgpa >= 7.5 ? 'FIRST CLASS ⭐' :
               globalCGPA.cgpa >= 6.0 ? 'GOOD STANDING 🤙' : 'IN RECOVERY 🔒'}
            </div>
            <span className="font-rouge text-base text-[#F4EDE0]/75 block leading-snug">
              {globalCGPA.totalCredits === 0
                ? 'Enter marks below to calculate standing 📈'
                : globalCGPA.cgpa >= 10.0
                ? 'Flawless 10.0 CGPA! Outstanding performance! ⚡'
                : globalCGPA.cgpa >= profile.targetCGPA
                ? 'Exceeding target goal! 📈'
                : 'Consistent performance grind'}
            </span>
          </div>
        </div>
      </div>

      {/* 8 Semester Cards Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-[#F4EDE0]" />
            <h3 className="text-xl font-bold font-heading text-[#F4EDE0]">
              All Semester Performance Cards
            </h3>
          </div>
          <span className="font-rouge text-base text-[#F4EDE0]/70 leading-tight">
            Click any semester to manage subjects, marks, and modules
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {profile.semesters.map((sem) => {
            const result = calculateSemesterResult(sem.subjects);
            const isCurrent = sem.semNumber === profile.currentSemester;
            const isDone = isSemesterComplete(sem);
            const hasMarks = sem.subjects.some(
              (s) => s.mseRawMarks !== null || s.ciaMarks !== null || s.seeRawMarks !== null || s.internalDirectMarks !== null
            );

            return (
              <div
                key={sem.semNumber}
                onClick={() => onSelectSemester(sem.semNumber)}
                className={`group cursor-pointer rounded-3xl p-5 border transition-all duration-300 flex flex-col justify-between relative overflow-hidden glass-card glass-card-hover ${
                  isCurrent
                    ? 'border-[#F4EDE0]/45 shadow-xl shadow-black/40 bg-gradient-to-br from-[#14213D]/95 via-[#1a2b4f]/85 to-[#14213D]/95'
                    : isDone
                    ? 'border-[#F4EDE0]/25 bg-gradient-to-br from-[#14213D]/85 via-[#182747]/75 to-[#14213D]/85 shadow-lg'
                    : 'border-[#F4EDE0]/12 bg-gradient-to-br from-[#14213D]/70 via-[#182747]/60 to-[#14213D]/70 hover:border-[#F4EDE0]/35'
                }`}
              >
                {/* Subtle Ambient Glow for completed or active card */}
                {isCurrent ? (
                  <div className="absolute top-0 right-0 w-36 h-36 bg-[#F4EDE0]/10 rounded-full blur-2xl pointer-events-none" />
                ) : isDone ? (
                  <div className="absolute top-0 right-0 w-36 h-36 bg-[#F4EDE0]/6 rounded-full blur-2xl pointer-events-none" />
                ) : null}

                {/* Top Bar: Semester Title on Top Left + Done / Status Badge on Top Right */}
                <div className="flex items-center justify-between gap-2 mb-1 relative z-10">
                  <h4 className="text-lg font-bold font-heading text-[#F4EDE0] group-hover:text-white transition-colors">
                    {sem.title}
                  </h4>

                  <div className="shrink-0">
                    {isDone ? (
                      <button
                        type="button"
                        onClick={(e) => handleToggleSemesterDone(e, sem, isDone)}
                        className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4EDE0]/20 text-[#F4EDE0] border border-[#F4EDE0]/35 hover:bg-[#F4EDE0]/30 flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                        title="Completed — click to toggle Done status"
                      >
                        <CheckCircle2 className="w-3 h-3 text-[#F4EDE0]" />
                        <span>{isCurrent ? 'ACTIVE • DONE' : 'Done'}</span>
                      </button>
                    ) : sem.semNumber < profile.currentSemester ? (
                      <button
                        type="button"
                        onClick={(e) => handleToggleSemesterDone(e, sem, isDone)}
                        className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4EDE0]/8 text-[#F4EDE0]/80 border border-[#F4EDE0]/20 hover:bg-[#F4EDE0]/15 hover:text-[#F4EDE0] flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                        title="Click to mark semester as Done"
                      >
                        <Circle className="w-3 h-3 text-[#F4EDE0]/60" />
                        <span>Mark as Done</span>
                      </button>
                    ) : isCurrent ? (
                      <button
                        type="button"
                        onClick={(e) => handleToggleSemesterDone(e, sem, isDone)}
                        className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4EDE0] text-[#14213D] hover:bg-white shadow-md animate-pulse transition-all cursor-pointer"
                        title="Active semester — click to mark semester as Done"
                      >
                        🎯 ACTIVE SEM
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => handleToggleSemesterDone(e, sem, isDone)}
                        className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-[#090e1a]/60 text-[#F4EDE0]/50 border border-[#F4EDE0]/10 hover:text-[#F4EDE0] hover:border-[#F4EDE0]/30 transition-all cursor-pointer"
                        title="Upcoming semester — click to mark semester as Done"
                      >
                        ⏳ UPCOMING
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 font-rouge text-[15px] leading-tight text-[#F4EDE0]/70 relative z-10">
                    <span>{sem.academicYear}</span>
                    <span>•</span>
                    <span>{sem.subjects.length} Subjects</span>
                  </div>

                  {/* SGPA & Percentage Meter */}
                  <div className="my-4 p-3 rounded-2xl border flex items-center justify-between transition-colors bg-[#090e1a]/70 border-[#F4EDE0]/10 shadow-inner">
                    <div>
                      <span className="font-rouge text-[15px] leading-none text-[#F4EDE0]/75 block">Semester SGPA</span>
                      <div className="text-2xl font-black font-heading text-[#F4EDE0] mt-1">
                        {hasMarks ? result.sgpa : '—'}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="font-rouge text-[15px] leading-none text-[#F4EDE0]/75 block">Credits</span>
                      <div className="text-sm font-bold font-mono text-[#F4EDE0] mt-1">
                        {result.totalCredits} Cr
                      </div>
                    </div>
                  </div>

                  {/* Semester flex tag (borderless italic text) */}
                  {hasMarks ? (
                    <div className="mb-3">
                      <span className="font-flex text-xs font-bold tracking-wider text-[#F4EDE0]/90 inline-block">
                        {result.statusBadge.label}
                      </span>
                    </div>
                  ) : (
                    <div className="mb-3">
                      <span className="font-flex text-[11px] font-semibold tracking-wide text-[#F4EDE0]/55 inline-block">
                        Marks Pending Entry
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-[#F4EDE0]/10 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSimulateSemester(sem.semNumber);
                      }}
                      className="text-[#F4EDE0] hover:text-white text-[11px] font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-[#F4EDE0]" /> Simulate
                    </button>
                  </div>

                  <div className="flex items-center text-[#F4EDE0]/70 group-hover:text-[#F4EDE0] group-hover:translate-x-1 transition-all">
                    <span className="font-medium text-[11px]">Manage</span>
                    <ChevronRight className="w-4 h-4 ml-0.5" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
