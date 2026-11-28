import { useEffect, useState } from 'react';
import type { Battle } from '../../lib/kingdom/game';
import { battleOutcome, type BattleOutcome } from '../../lib/kingdom/battleDebrief';

type Attempts = {
    current: BattleOutcome;
    previous?: BattleOutcome
};

export function usePreviousBattle(battle: Battle | null): BattleOutcome | undefined {
    const [attempts, setAttempts] = useState<Attempts>();
    useEffect(() => {
        if (!battle?.result) {
            return;
        }

        const current = battleOutcome(battle);
        setAttempts(saved => {
            if (saved?.current.stage !== current.stage) {
                return { current };
            }

            return saved.current.damage === current.damage && saved.current.duration === current.duration
                ? saved : {
                    current,
                    previous: saved.current
                };
        });
    }, [battle]);
    return attempts?.current.stage === battle?.stage ? attempts?.previous : undefined;
}
