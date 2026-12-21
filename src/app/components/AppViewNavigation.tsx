import { BookOpen, Castle, LoaderCircle, Swords } from 'lucide-react';
import { AvailableActionIndicator } from '../../components/kingdom/AvailableActionIndicator';
import { unitCollectionActions } from '../../lib/kingdom/availability';
import { type Kingdom } from '../../lib/kingdom/game';
import type { AppView } from '../hooks/useAppNavigation';

interface AppViewNavigationProps {
    view: AppView;
    state: Kingdom;
    unavailable: boolean;
    castleActionAvailable: boolean;
    learning?: 'preparing' | 'ready';
    onViewChange: (view: AppView) => void;
}

const inactive = 'text-slate-300 hover:bg-white/10 hover:text-white';
const active = 'bg-sky-600 text-white shadow-sm shadow-sky-950/40 ring-1 ring-sky-300/35';
const tabButton = 'relative inline-flex min-h-9 items-center gap-1 sm:gap-1.5 rounded-lg px-2 sm:px-3 text-xs sm:text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300';

export function AppViewNavigation({
    view,
    state,
    unavailable,
    castleActionAvailable,
    learning,
    onViewChange,
}: AppViewNavigationProps) {
    const battleActionAvailable = !unavailable && unitCollectionActions(state).size > 0;
    return (
        <nav aria-label="Battle, Castle and Learn" className="flex items-center gap-0.5 rounded-xl border border-white/10 bg-slate-950/60 p-0.5">
            <button
                type="button"
                aria-pressed={view === 'battle'}
                aria-description={battleActionAvailable ? 'Unit collection actions available' : undefined}
                onClick={() => onViewChange('battle')}
                className={`${tabButton} ${view === 'battle' ? active : inactive}`}
            >
                <Swords aria-hidden="true" className="hidden sm:block h-4 w-4 shrink-0" />
                <span>Battle</span>
                {battleActionAvailable && <AvailableActionIndicator label="Unit collection actions available" />}
            </button>
            <button
                type="button"
                aria-pressed={view === 'castle'}
                aria-description={castleActionAvailable ? 'Castle actions available' : undefined}
                onClick={() => onViewChange('castle')}
                className={`${tabButton} ${view === 'castle' ? active : inactive}`}
            >
                <Castle aria-hidden="true" className="hidden sm:block h-4 w-4 shrink-0" />
                <span>Castle <span className="hidden lg:inline font-semibold text-white/80">· Level {state.castle}</span></span>
                {castleActionAvailable && <AvailableActionIndicator label="Castle actions available" />}
            </button>
            <button
                type="button"
                aria-pressed={view === 'learn'}
                aria-description={learning === 'preparing' ? 'Preparing a question' : learning === 'ready' ? 'Question ready' : undefined}
                onClick={() => onViewChange('learn')}
                className={`${tabButton} ${view === 'learn' ? active : inactive}`}
            >
                <BookOpen aria-hidden="true" className="hidden sm:block h-4 w-4 shrink-0" />
                <span>Learn</span>
                {learning === 'preparing' && <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 motion-safe:animate-spin" />}
                {learning === 'ready' && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-300" />}
            </button>
        </nav>
    );
}
