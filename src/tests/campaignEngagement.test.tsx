import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useInitialTreeWarmup } from '../app/hooks/useInitialTreeWarmup';
import { battleChange, battleImprovement, equipReinforcement } from '../lib/kingdom/battleDebrief';
import { applyAction, newKingdom, settleBattle, type Kingdom } from '../lib/kingdom/game';
import { prepareInitialTree } from '../services/backend';
import { learningPayloadFailure } from '../services/learningErrors';
import { pickDailyApplication } from '../../supabase/functions/_shared/dailyApplication';
import { knowledgeGraph, type JourneyNode } from '../../supabase/functions/_shared/journey';

vi.mock('../services/backend', () => ({ prepareInitialTree: vi.fn() }));

function learnedIdea(topic: string): JourneyNode {
    return {
        id: topic,
        topic,
        title: topic,
        kind: 'concept',
        requires: [],
        definition: 'An idea you have explored.',
        dimensions: {}
    };
}


describe('campaign session', () => {
    it('prepares both initial trees in the background without issuing a question', async () => {
        renderHook(() => useInitialTreeWarmup('account', true));
        await waitFor(() => expect(prepareInitialTree).toHaveBeenCalledTimes(2));
        expect(prepareInitialTree).toHaveBeenNthCalledWith(1, 'Life', expect.any(Function));
        expect(prepareInitialTree).toHaveBeenNthCalledWith(2, 'Earth & Space', expect.any(Function));
    });

    it('keeps parser details out of the player-facing retry', () => {
        const error = learningPayloadFailure('We could not prepare valid learning material (Bad escaped character in JSON at position 4329).');
        expect(error.message).toBe('The question couldn’t be prepared. Your progress is saved. Try again.');
    });

    it('turns an empty Food wallet into an affordable retry step', () => {
        const state = newKingdom();
        state.food = 0;
        state.tokens.Life = 5;
        expect(battleImprovement(state)).toMatchObject({
            label: 'Build Farm',
            cost: { Essence: 5 }
        });
        const built = applyAction(state, {
            type: 'building',
            id: 'farm'
        });
        expect(built.food).toBe(12);
        expect(battleImprovement(built).label).toBe('Recruit reinforcements');
    });

    it('requires additional Keep damage to credit a better retry', () => {
        const before = {
            stage: 9,
            duration: 26,
            damage: 0
        };
        const after = {
            ...before,
            duration: 56
        };
        expect(battleChange(after, before)).toBeNull();
        expect(battleChange({
            ...after,
            stage: 10
        }, before)).toBeNull();
    });

    it('reaches chapter 2 with Tier 1 recruits and the guaranteed Application upgrade', () => {
        let state = chapterStarter();
        for (let stage = 1; stage <= 10; stage++) {
            state = playChapterStage(state, stage);
        }

        expect(applyAction(state, {
            type: 'start',
            stage: 11
        }).battle?.stage).toBe(11);
    });

    it('prefers a past discovery that funds the goal and stops after an application that day', () => {
        const day = '2026-11-28';
        const intuition = {
            attempts: 1,
            successes: 1,
            firstSuccessAt: '2026-11-27T12:00:00Z'
        };
        const progress = {
            Life: { intuition },
            Physics: { intuition }
        };
        const nodes = [learnedIdea('Physics'), learnedIdea('Life')];
        const graph = knowledgeGraph({
            nodes,
            progress
        });
        expect(pickDailyApplication(graph, day, 'Life')?.id).toBe('Life');
        expect(pickDailyApplication(graph, '2026-11-27', 'Life')).toBeUndefined();
        const applied = {
            ...progress.Life,
            application: {
                attempts: 1,
                successes: 0,
                lastAttemptAt: `${day}T12:00:00Z`
            }
        };
        expect(pickDailyApplication(knowledgeGraph({
            nodes,
            progress: {
                ...progress,
                Life: applied
            }
        }), day, 'Life')).toBeUndefined();
    });
});

function chapterStarter(): Kingdom {
    const state = newKingdom();
    const roster = ['militia', 'slinger', 'hatchling', 'medic', 'medic'] as const;
    const ids = ['melee', 'range', 'swarm', 'healer-one', 'healer-two'] as const;
    roster.forEach((unitId, index) => {
        state.units[ids[index]] = {
            unitId,
            investedXP: 0,
            locked: false
        };
    });
    state.buildings.barracks = 1;
    state.recruitCount.barracks = 2;
    state.discovered = [...new Set(roster)];
    state.armySlots = [...ids];
    return state;
}

function playChapterStage(state: Kingdom, stage: number) {
    if (stage === 4) {
        const practiced = applyAction({
            ...state,
            castle: 2
        }, {
            type: 'answer',
            id: 'chapter-application',
            topic: 'Life',
            correct: true,
            application: true
        });
        expect(practiced.units['campaign-catapult']?.unitId).toBe('catapult');
        state = applyAction(practiced, {
            type: 'army',
            slots: equipReinforcement(practiced, 'campaign-catapult')
        });
    }

    const result = settleBattle(applyAction(state, {
        type: 'start',
        stage
    }));
    expect(result.battle?.result, `stage ${stage}`).toBe('victory');
    expect(result.battle?.rewardCollected).toBe(true);
    return result;
}
