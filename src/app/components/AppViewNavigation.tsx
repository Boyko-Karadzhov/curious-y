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

const dockTab = 'relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] sm:text-xs font-extrabold tracking-wide transition-all cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300';
const inactive = 'text-slate-400 hover:bg-white/5 hover:text-slate-100';
const active = 'bg-sky-500/15 text-white ring-1 ring-sky-400/35 shadow-[inset_0_1px_0_rgba(125,211,252,0.2)]';

function ActiveIndicator() {
    return <span aria-hidden="true" className="absolute top-0 inset-x-5 sm:inset-x-10 h-[2.5px] rounded-full bg-sky-400" />;
}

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
        <nav
            aria-label="Battle, Castle and Learn"
            className="grid grid-cols-3 gap-1.5 px-2 pt-1.5 pb-[max(0.3rem,env(safe-area-inset-bottom,0px))] sm:px-3"
        >
            <button
                type="button"
                aria-pressed={view === 'battle'}
                aria-description={battleActionAvailable ? 'Unit collection actions available' : undefined}
                onClick={() => onViewChange('battle')}
                className={`${dockTab} ${view === 'battle' ? active : inactive}`}
            >
                {view === 'battle' && <ActiveIndicator />}
                <Swords aria-hidden="true" className={`h-[18px] w-[18px] shrink-0 ${view === 'battle' ? 'text-sky-300' : ''}`} />
                <span className="truncate">Battle</span>
                {battleActionAvailable && (
                    <span className="absolute right-2.5 top-1.5">
                        <AvailableActionIndicator label="Unit collection actions available" />
                    </span>
                )}
            </button>
            <button
                type="button"
                aria-pressed={view === 'castle'}
                aria-description={castleActionAvailable ? 'Castle actions available' : undefined}
                onClick={() => onViewChange('castle')}
                className={`${dockTab} ${view === 'castle' ? active : inactive}`}
            >
                {view === 'castle' && <ActiveIndicator />}
                <Castle aria-hidden="true" className={`h-[18px] w-[18px] shrink-0 ${view === 'castle' ? 'text-sky-300' : ''}`} />
                <span className="truncate">
                    Castle <span className="font-semibold opacity-80">· Level {state.castle}</span>
                </span>
                {castleActionAvailable && (
                    <span className="absolute right-2.5 top-1.5">
                        <AvailableActionIndicator label="Castle actions available" />
                    </span>
                )}
            </button>
            <button
                type="button"
                aria-pressed={view === 'learn'}
                aria-description={learning === 'preparing' ? 'Preparing a question' : learning === 'ready' ? 'Question ready' : undefined}
                onClick={() => onViewChange('learn')}
                className={`${dockTab} ${view === 'learn' ? active : inactive}`}
            >
                {view === 'learn' && <ActiveIndicator />}
                <BookOpen aria-hidden="true" className={`h-[18px] w-[18px] shrink-0 ${view === 'learn' ? 'text-sky-300' : ''}`} />
                <span className="truncate">Learn</span>
                {learning === 'preparing' && (
                    <LoaderCircle aria-hidden="true" className="absolute right-2.5 top-1.5 h-3.5 w-3.5 text-sky-300 motion-safe:animate-spin" />
                )}
                {learning === 'ready' && (
                    <span aria-hidden="true" className="absolute right-2.5 top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                )}
            </button>
        </nav>
    );
}
