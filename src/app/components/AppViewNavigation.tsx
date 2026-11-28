import { BookOpen, Castle, LoaderCircle, Swords } from 'lucide-react';
import { AvailableActionIndicator } from '../../components/kingdom/AvailableActionIndicator';
import { unitCollectionActions } from '../../lib/kingdom/availability';
import { type Kingdom } from '../../lib/kingdom/game';
import type { AppView } from '../hooks/useAppNavigation';
import type { ReactNode } from 'react';

interface AppViewNavigationProps {
    view: AppView;
    state: Kingdom;
    unavailable: boolean;
    children?: ReactNode;
    castleActionAvailable: boolean;
    learning?: 'preparing' | 'ready';
    onViewChange: (view: AppView) => void;
}

const inactive = 'text-slate-200 hover:bg-slate-800';
const active = 'bg-sky-700 text-white';
const button = 'inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 sm:px-3 text-sm font-bold';

export function AppViewNavigation({
    view,
    state,
    unavailable,
    children,
    castleActionAvailable,
    learning,
    onViewChange,
}: AppViewNavigationProps) {
    const battleActionAvailable = !unavailable && unitCollectionActions(state).size > 0;
    return (
        <div className="border-b border-white/10">
            <nav aria-label="Battle, Castle and Learn" className="mx-auto flex max-w-7xl items-center justify-between gap-1 px-4 sm:px-6">
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        aria-pressed={view === 'battle'}
                        aria-description={battleActionAvailable ? 'Unit collection actions available' : undefined}
                        onClick={() => onViewChange('battle')}
                        className={`${button} ${view === 'battle' ? active : inactive}`}
                    >
                        <Swords aria-hidden="true" className="h-4 w-4 shrink-0" />
                        Battle
                        {battleActionAvailable && <AvailableActionIndicator label="Unit collection actions available" />}
                    </button>
                    <button
                        type="button"
                        aria-pressed={view === 'castle'}
                        aria-description={castleActionAvailable ? 'Castle actions available' : undefined}
                        onClick={() => onViewChange('castle')}
                        className={`${button} ${view === 'castle' ? active : inactive}`}
                    >
                        <Castle aria-hidden="true" className="h-4 w-4 shrink-0" />
                        Castle <span className="hidden sm:inline">· Level {state.castle}</span>
                        {castleActionAvailable && <AvailableActionIndicator label="Castle actions available" />}
                    </button>
                    <button
                        type="button"
                        aria-pressed={view === 'learn'}
                        aria-description={learning === 'preparing' ? 'Preparing a question' : learning === 'ready' ? 'Question ready' : undefined}
                        onClick={() => onViewChange('learn')}
                        className={`${button} ${view === 'learn' ? active : inactive}`}
                    >
                        <BookOpen aria-hidden="true" className="h-4 w-4 shrink-0" />
                        Learn
                        {learning === 'preparing' && <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 motion-safe:animate-spin" />}
                        {learning === 'ready' && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-300" />}
                    </button>
                </div>
                {children}
            </nav>
        </div>
    );
}
