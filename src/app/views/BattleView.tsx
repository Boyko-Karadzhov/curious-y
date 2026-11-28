import { BattlePanel } from '../../components/kingdom/BattlePanel';
import { FirstBarracksPrompt } from '../../components/game/FirstBarracksPrompt';
import { BUILDINGS } from '../../lib/kingdom/game';
import type { AppController } from '../hooks/useAppController';
import { battleImprovement } from '../../lib/kingdom/battleDebrief';
import { DailyPractice, FirstConquestRecap } from './CampaignSession';
import { useCampaignDiscoveries } from '../hooks/useCampaignDiscoveries';

function coachFor(app: AppController) {
    const { state } = app.kingdom;
    const advice = battleImprovement(state);
    const improve = async () => {
        switch (advice.destination) {
            case 'learn':
                return app.learnForGoal('Life', {
                    kind: 'goal',
                    goal: {
                        type: 'building',
                        id: 'farm',
                        level: 1
                    }
                });
            case 'army':
            case 'roster': {
                const editor = document.getElementById(advice.destination === 'army' ? 'army-preparation' : 'army-collection');
                editor?.focus();
                return;
            }

            case 'collect':
                if (await app.kingdom.act({ type: 'collect-production' })) {
                    app.navigation.navigateUpgrade({
                        type: 'building',
                        id: 'barracks'
                    });
                }

                return;
            case 'farm':
                if (await app.kingdom.act({
                    type: 'building',
                    id: 'farm'
                })) {
                    app.navigation.navigateUpgrade({
                        type: 'building',
                        id: 'barracks'
                    });
                }

                return;
            default:
                app.navigation.navigateUpgrade({
                    type: 'building',
                    id: advice.destination
                });
        }
    };

    return {
        ...advice,
        improve,
        previous: app.previousBattle
    };
}

export function BattleView({ app }: { app: AppController }) {
    const { kingdom, goalPreference, learning, navigation } = app;
    const { graph, day } = useCampaignDiscoveries(app);
    const goal = goalPreference.goal;
    const battle = kingdom.state.battle;
    const firstArmyPrompt = goalPreference.loaded
        && !kingdom.unavailable
        && goal?.type === 'building'
        && goal.id === 'barracks'
        && goal.level === 1
        && !kingdom.state.battle
        && kingdom.state.cleared === 0
        && !BUILDINGS.some(building => kingdom.state.buildings[building.id] > 0)
        ? (
            <FirstBarracksPrompt
                state={kingdom.state}
                learningBlocked={learning.learningBlocked}
                preferenceSaving={goalPreference.saving}
                pendingReward={learning.hasPendingReward}
                onLearn={() => app.learnForGoal(
                    kingdom.state.tokens.Life < 5 ? 'Life' : 'Earth & Space',
                )}
                onNavigateUpgrade={navigation.navigateUpgrade}
            />
        )
        : null;

    return <div className="space-y-4">
        <DailyPractice app={app} graph={graph} day={day} />
        <BattlePanel
            state={kingdom.state}
            act={kingdom.act}
            unavailable={kingdom.unavailable}
            onLearn={() => app.learnForGoal()}
            firstArmyPrompt={firstArmyPrompt}
            coach={battle?.result && battle.result !== 'victory' ? coachFor(app) : undefined}
            victoryRecap={battle?.stage === 1 ? <FirstConquestRecap graph={graph} concept={learning.currentQuestion?.isCorrect ? learning.currentQuestion.concept : undefined} /> : undefined}
        />
    </div>;
}
