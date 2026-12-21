import type { ReactNode } from 'react';
import { QuestRail } from '../../../components/game/QuestRail';
import type { AppController } from '../../hooks/useAppController';
import { LearningDeck } from './LearningDeck';

interface LearnViewProps {
    app: AppController;
    goalCard: ReactNode;
}

export function LearnView({ app, goalCard }: LearnViewProps) {
    const { kingdom, learning, navigation } = app;

    return (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <LearningDeck app={app} />
            <QuestRail
                castleActionAvailable={app.castleActionAvailable}
                onLearnTopic={app.learnForGoal}
                learningBlocked={kingdom.unavailable
                    ? 'Checking Castle progress…'
                    : learning.learningBlocked}
                pendingReward={learning.hasPendingReward}
                state={kingdom.state}
                unavailable={kingdom.unavailable}
                onCastle={() => navigation.setView('castle')}
                goalCard={goalCard}
            />
        </div>
    );
}
