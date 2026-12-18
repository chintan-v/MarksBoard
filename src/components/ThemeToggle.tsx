import React from 'react';

interface ThemeToggleProps {
  theme: 'dark' | 'light';
  onToggle: () => void;
}

interface DotSpec {
  sun: [x: number, y: number, r: number, opacity: number];
  moon: [x: number, y: number, r: number, opacity: number];
}

// 21-dot matrix on a 24x24 viewBox morphing smoothly between Sunburst & Crescent Moon
const MORPH_DOTS: DotSpec[] = [
  // Core sun -> crescent outer & inner spine
  { sun: [12.0, 12.0, 1.05, 1], moon: [7.2, 9.2, 1.05, 1] },
  { sun: [12.0, 9.6, 1.0, 1], moon: [8.8, 6.8, 0.95, 1] },
  { sun: [12.0, 14.4, 1.0, 1], moon: [9.6, 17.0, 1.05, 1] },
  { sun: [9.6, 12.0, 1.0, 1], moon: [6.6, 12.0, 1.1, 1] },
  { sun: [14.4, 12.0, 1.0, 1], moon: [13.7, 16.0, 0.85, 1] },
  { sun: [10.3, 10.3, 0.9, 1], moon: [9.8, 8.8, 0.85, 1] },
  { sun: [13.7, 13.7, 0.9, 1], moon: [11.1, 15.6, 0.9, 1] },
  { sun: [13.7, 10.3, 0.9, 1], moon: [10.6, 6.9, 0.75, 1] },
  { sun: [10.3, 13.7, 0.9, 1], moon: [8.9, 11.4, 0.95, 1] },

  // Cardinal inner rays -> crescent detail & horn tips
  { sun: [12.0, 6.4, 0.85, 1], moon: [11.2, 5.2, 0.85, 1] },
  { sun: [12.0, 4.1, 0.75, 1], moon: [11.2, 5.2, 0.0, 0] },
  { sun: [12.0, 17.6, 0.85, 1], moon: [12.6, 17.9, 1.05, 1] },
  { sun: [12.0, 19.9, 0.75, 1], moon: [15.6, 17.1, 0.95, 1] },
  { sun: [6.4, 12.0, 0.85, 1], moon: [7.4, 14.8, 1.05, 1] },
  { sun: [4.1, 12.0, 0.75, 1], moon: [7.4, 14.8, 0.0, 0] },
  { sun: [17.6, 12.0, 0.85, 1], moon: [18.0, 15.2, 0.8, 1] },
  { sun: [19.9, 12.0, 0.75, 1], moon: [18.0, 15.2, 0.0, 0] },

  // Diagonal rays -> subtle belly shading & twinkling stars
  { sun: [7.2, 7.2, 0.85, 1], moon: [9.3, 13.9, 0.95, 1] },
  { sun: [16.8, 7.2, 0.85, 1], moon: [16.6, 7.1, 0.85, 1] },
  { sun: [16.8, 16.8, 0.85, 1], moon: [18.4, 10.1, 0.65, 0.9] },
  { sun: [7.2, 16.8, 0.85, 1], moon: [7.4, 14.8, 0.0, 0] },
];

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ theme, onToggle }) => {
  const isLight = theme === 'light';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label={
        isLight ? 'Switch to Dark Theme (Navy & Cream)' : 'Switch to Light Theme (Antique Gold & Deep Violet)'
      }
      title={
        isLight
          ? 'Switch to Dark Theme (Navy #14213D & Cream #F4EDE0)'
          : 'Switch to Light Theme (Antique Gold #B9A38B & Deep Violet #2C1F33)'
      }
      onClick={onToggle}
      className={`theme-switch-track ${isLight ? 'is-light' : 'is-dark'} group`}
    >
      <span className={`theme-switch-thumb ${isLight ? 'is-light' : 'is-dark'}`}>
        <span className="theme-switch-rim" aria-hidden="true" />
        <span className="theme-switch-corona" aria-hidden="true" />
        <svg
          viewBox="0 0 24 24"
          className={`theme-switch-matrix ${isLight ? 'is-light' : 'is-dark'}`}
          aria-hidden="true"
        >
          {MORPH_DOTS.map((dot, idx) => {
            const [x, y, r, opacity] = isLight ? dot.sun : dot.moon;
            return (
              <circle
                key={idx}
                cx={0}
                cy={0}
                r={1}
                className="theme-switch-dot"
                style={{
                  transform: `translate(${x}px, ${y}px) scale(${r})`,
                  opacity,
                }}
              />
            );
          })}
        </svg>
      </span>
    </button>
  );
};
