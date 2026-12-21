import type { LearningShortcut } from '../../lib/kingdom/learningPath';
import { KnowledgeTowers } from '../kingdom/KnowledgeTowers';
import { TopicName } from '../../lib/kingdom/game';
import React from 'react';
import { Castle } from 'lucide-react';
import { Kingdom } from '../../lib/kingdom/game';
import { AvailableActionIndicator } from '../kingdom/AvailableActionIndicator';

export const QuestRail: React.FC<{
    state: Kingdom;
    unavailable?: boolean;
    castleActionAvailable?: boolean;
    onCastle: () => void;
    goalCard?: React.ReactNode;
    onLearnTopic?: (topic: TopicName, shortcut?: LearningShortcut) => void;
    learningBlocked?: string | null;
    pendingReward?: boolean;
}> = ({ state, castleActionAvailable = false, onCastle, goalCard, onLearnTopic, learningBlocked, pendingReward }) => (
    <aside className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,310px)_minmax(0,1fr)] md:items-start" aria-label="Castle progress">
        <div className="space-y-2.5">
            {goalCard}
            <button
                type="button"
                onClick={onCastle}
                aria-description={castleActionAvailable ? 'Castle actions available' : undefined}
                className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-amber-300/15 px-3 py-2 text-xs sm:text-sm font-bold text-amber-200 transition-colors hover:bg-amber-300/25 cursor-pointer"
            >
                <Castle aria-hidden="true" className="h-4 w-4" />
                <span>Manage Castle · Lv {state.castle}</span>
                {castleActionAvailable && <AvailableActionIndicator label="Castle actions available" />}
            </button>
        </div>
        <KnowledgeTowers
            state={state}
            compact
            onLearnTopic={onLearnTopic}
            learningBlocked={learningBlocked}
            pendingReward={pendingReward}
        />
    </aside>
);
