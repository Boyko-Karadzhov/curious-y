import type { Kingdom } from '../../lib/kingdom/game';

export function unclaimLegacyVictory(state: Kingdom): Kingdom {
    const battle = state.battle!;
    const paidGold = battle.paidGold!;
    return {
        ...state,
        gold: state.gold - paidGold,
        lifetimeGold: state.lifetimeGold - paidGold,
        battle: {
            ...battle,
            paidGold: 0,
            rewardCollected: false
        }
    };
}
