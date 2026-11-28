import { BattlePanel } from '../../components/kingdom/BattlePanel';
import { FirstBarracksPrompt } from '../../components/game/FirstBarracksPrompt';
import { useMemo } from 'react';
import { BUILDINGS } from '../../lib/kingdom/game';
import type { AppController } from '../hooks/useAppController';
import { battleFrontline, battleImprovement, equipReinforcement } from '../../lib/kingdom/battleDebrief';
import { CampaignApplication, ConquestCheckpoint, DailyPractice } from './CampaignSession';
import { useCampaignDiscoveries } from '../hooks/useCampaignDiscoveries';
import { campaignApplicationNode, campaignApplicationTarget, siegePracticeAvailable } from '../../../supabase/functions/_shared/campaignPractice';
import type { VisibleNode } from '../../../supabase/functions/_shared/journey';

type Advice = ReturnType<typeof battleImprovement>;

function openCampaignApplication(app: AppController, node: VisibleNode) {
    app.navigation.focusLearn();
    void app.learning.fetchNewQuestion(node.topic, campaignApplicationTarget(node.id), { kind: 'campaign' });
}

function coachFor(app: AppController, frontline: ReturnType<typeof battleFrontline>, application?: VisibleNode) {
    const advice = battleImprovement(app.kingdom.state, frontline.enemy, !!application);
    return {
        ...advice,
        frontline,
        improve: () => void followAdvice(app, advice, application),
        previous: app.previousBattle
    };
}

async function followAdvice(app: AppController, advice: Advice, application?: VisibleNode) {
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
        case 'application':
            return application && openCampaignApplication(app, application);
        case 'army':
            return prepareArmy(app, advice);
        case 'roster':
            return focusBattleEditor('army-collection');
        case 'collect':
        case 'farm':
            return prepareRecruitment(app, advice.destination);
        default:
            return app.navigation.navigateUpgrade({
                type: 'building',
                id: advice.destination
            });
    }
}

async function prepareArmy(app: AppController, { copy, slot }: Advice) {
    if (copy && slot !== undefined) {
        const slots = equipReinforcement(app.kingdom.state, copy, slot);
        await app.kingdom.act({
            type: 'army',
            slots
        });
        return;
    }

    focusBattleEditor(slot === undefined ? 'army-preparation' : `army-square-${slot}`);
}

function focusBattleEditor(id: string) {
    const editor = document.getElementById(id);
    editor?.focus({ preventScroll: true });
    editor?.scrollIntoView?.({ block: 'start' });
}

async function prepareRecruitment(app: AppController, destination: 'collect' | 'farm') {
    if (await app.kingdom.act(destination === 'collect' ? { type: 'collect-production' } : {
        type: 'building',
        id: 'farm'
    })) {
        app.navigation.navigateUpgrade({
            type: 'building',
            id: 'barracks'
        });
    }
}

function onboardingPrompt(app: AppController) {
    const { kingdom, goalPreference, learning, navigation } = app;
    const goal = goalPreference.goal;
    return goalPreference.loaded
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
}

export function BattleView({ app }: { app: AppController }) {
    const { kingdom, learning } = app;
    const { graph, day } = useCampaignDiscoveries(app);
    const { battle, cleared, discovered } = kingdom.state;
    const frontline = useMemo(() => battle?.result && battle.result !== 'victory' ? battleFrontline(battle) : undefined, [battle]);
    const application = graph && siegePracticeAvailable(cleared, discovered) && !learning.hasPendingReward
        && (!learning.currentQuestion || learning.isAnswered) ? campaignApplicationNode(graph) : undefined;
    return <div className="space-y-4">
        <BattlePanel
            state={kingdom.state}
            act={kingdom.act}
            unavailable={kingdom.unavailable}
            onLearn={() => app.learnForGoal()}
            firstArmyPrompt={onboardingPrompt(app)}
            coach={frontline ? coachFor(app, frontline, learning.learningBlocked ? undefined : application) : undefined}
            victoryRecap={battle && <ConquestCheckpoint stage={battle.stage} graph={graph} concept={learning.currentQuestion?.isCorrect ? learning.currentQuestion.concept : undefined} />}
            checkpoint={application ? <CampaignApplication node={application} blocked={!!learning.learningBlocked}
                onStart={() => openCampaignApplication(app, application)} /> : <DailyPractice app={app} graph={graph} day={day} />}
        />
    </div>;
}
