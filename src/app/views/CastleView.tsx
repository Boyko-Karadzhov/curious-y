import type { ReactNode } from 'react';
import { KingdomPanel } from '../../components/game/KingdomPanel';
import type { AppController } from '../hooks/useAppController';
import { goalProgress } from '../../lib/kingdom/goals';

interface CastleViewProps {
    app: AppController;
    goalCard: ReactNode;
}

export function CastleView({ app, goalCard }: CastleViewProps) {
    const { kingdom, goalPreference, learning, navigation } = app;
    const { goal } = goalPreference;
    const trackedBuilding = goal && goal.type !== 'castle' && !goalProgress(kingdom.state, goal).complete ? goal.id : undefined;

    return (
        <KingdomPanel
            onLearnTopic={app.learnForGoal}
            learningBlocked={learning.learningBlocked}
            pendingReward={learning.hasPendingReward}
            state={kingdom.state}
            act={kingdom.act}
            unavailable={kingdom.unavailable}
            serverBacked={kingdom.serverBacked}
            onLearn={shortcut => app.learnForGoal(undefined, shortcut)}
            onPrepareArmy={navigation.openBattle}
            goalCard={goalCard}
            trackedBuilding={trackedBuilding}
            onSelectGoal={goalPreference.loaded && !goalPreference.saving
                ? goalPreference.select
                : undefined}
        />
    );
}
