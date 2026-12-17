import { useEffect, useRef } from 'react';

export interface PageRoute {
  viewMode: 'overview' | 'semester';
  semNum: number;
}

interface MarksBoardHistoryState {
  mbPage?: PageRoute;
  mbModalId?: string;
}

interface ModalEntry {
  id: string;
  onClose: () => void;
}

type PagePopListener = (page: PageRoute) => void;

const modalStack: ModalEntry[] = [];
const pendingBackTimers = new Map<string, number>();
let pageListener: PagePopListener | null = null;
let pendingProgrammaticBacks = 0;
let seq = 0;
let initialized = false;
let currentPageRoute: PageRoute = { viewMode: 'overview', semNum: 5 };

function formatHash(page: PageRoute): string {
  return page.viewMode === 'overview' ? '#overview' : `#sem-${page.semNum}`;
}

function handleWindowPopState(event: PopStateEvent) {
  if (pendingProgrammaticBacks > 0) {
    pendingProgrammaticBacks -= 1;
    return;
  }

  // If any modal is open, Chrome Back closes ONLY the topmost modal
  if (modalStack.length > 0) {
    const top = modalStack.pop();
    if (top) {
      top.onClose();
    }
    return;
  }

  const state = (event.state || {}) as MarksBoardHistoryState;
  const nextPage: PageRoute = state.mbPage || {
    viewMode: 'overview',
    semNum: currentPageRoute.semNum,
  };
  currentPageRoute = nextPage;
  pageListener?.(nextPage);
}

/**
 * Initializes the root Overview home history entry and registers popstate handling.
 */
export function initPageHistory(
  initialSemNum: number,
  onPagePop: PagePopListener
): () => void {
  pageListener = onPagePop;
  currentPageRoute = { viewMode: 'overview', semNum: initialSemNum };

  // Set Overview as the base home page entry
  const baseState: MarksBoardHistoryState = {
    mbPage: currentPageRoute,
  };
  window.history.replaceState(
    baseState,
    '',
    window.location.pathname + window.location.search + '#overview'
  );

  if (!initialized) {
    window.addEventListener('popstate', handleWindowPopState);
    initialized = true;
  }

  return () => {
    if (pageListener === onPagePop) {
      pageListener = null;
    }
  };
}

/**
 * Pushes a new in-app page entry (Overview <-> Semester N) onto browser history
 * so Chrome's Back button steps backward instead of closing the site.
 */
export function pushPageRoute(page: PageRoute): void {
  if (
    currentPageRoute.viewMode === page.viewMode &&
    (page.viewMode === 'overview' || currentPageRoute.semNum === page.semNum)
  ) {
    return;
  }
  currentPageRoute = page;
  const nextState: MarksBoardHistoryState = { mbPage: page };
  window.history.pushState(
    nextState,
    '',
    window.location.pathname + window.location.search + formatHash(page)
  );
}

/**
 * Hook that links a modal's open/close lifecycle with Chrome's Back button.
 * Pressing Back closes the modal cleanly; closing via UI buttons keeps history clean.
 */
export function useModalBackNavigation(
  isOpen: boolean,
  onBackClose: () => void
): void {
  const onBackCloseRef = useRef(onBackClose);
  useEffect(() => {
    onBackCloseRef.current = onBackClose;
  });

  useEffect(() => {
    if (!isOpen) return;

    const token = `modal-${++seq}`;
    modalStack.push({
      id: token,
      onClose: () => onBackCloseRef.current(),
    });

    // If a sibling modal just closed in the same commit (e.g. Profile -> Auth),
    // reuse its history slot instead of pushing and immediately popping.
    const existingPending = Array.from(pendingBackTimers.entries()).pop();
    const nextState: MarksBoardHistoryState = {
      mbPage: currentPageRoute,
      mbModalId: token,
    };

    if (existingPending) {
      const [oldToken, timerId] = existingPending;
      window.clearTimeout(timerId);
      pendingBackTimers.delete(oldToken);
      window.history.replaceState(nextState, '', window.location.href);
    } else {
      window.history.pushState(nextState, '', window.location.href);
    }

    return () => {
      const idx = modalStack.findIndex((m) => m.id === token);
      if (idx === -1) {
        // Already popped via Chrome Back button
        return;
      }

      modalStack.splice(idx, 1);

      const timerId = window.setTimeout(() => {
        pendingBackTimers.delete(token);
        const curState = window.history.state as MarksBoardHistoryState | null;
        if (curState?.mbModalId === token) {
          pendingProgrammaticBacks += 1;
          window.history.back();
        }
      }, 0);

      pendingBackTimers.set(token, timerId);
    };
  }, [isOpen]);
}
