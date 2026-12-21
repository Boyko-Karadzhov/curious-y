import type { ReactNode } from 'react';

export function AppShell({ children }: { children: ReactNode }) {
    return (
        <div className="kingdom-app h-[100dvh] w-full overflow-hidden flex items-center justify-center sm:p-3 text-slate-900 selection:bg-amber-300 selection:text-slate-950">
            <div className="game-canvas relative flex h-full w-full flex-col overflow-hidden bg-[#091523] sm:h-[min(100%,880px)] sm:max-w-[900px] sm:rounded-[28px] sm:border sm:border-white/15 sm:shadow-[0_28px_80px_rgba(0,0,0,0.75)]">
                {children}
            </div>
        </div>
    );
}
