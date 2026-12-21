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
    <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start" aria-label="Castle progress">
        {goalCard}
        <KnowledgeTowers
            state={state}
            compact
            onLearnTopic={onLearnTopic}
            learningBlocked={learningBlocked}
            pendingReward={pendingReward}
        />
        <button
            type="button"
            onClick={onCastle}
            aria-description={castleActionAvailable ? 'Castle actions available' : undefined}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-amber-300/15 px-3 py-2 text-sm font-bold text-amber-200 transition-colors hover:bg-amber-300/25"
        >
            <Castle aria-hidden="true" className="h-4 w-4" />
            <span>Manage Castle · Lv {state.castle}</span>
            {castleActionAvailable && <AvailableActionIndicator label="Castle actions available" />}
        </button>
    </aside>
);
