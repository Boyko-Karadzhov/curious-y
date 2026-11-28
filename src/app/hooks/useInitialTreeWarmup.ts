import { useEffect, useRef, useState } from 'react';
import { INITIAL_LEARNING_TOPICS } from '../../../supabase/functions/_shared/questionPreparation';
import { prepareInitialTree } from '../../services/backend';
import { PROGRESS_RESET } from '../../lib/kingdom/goals';

export function useInitialTreeWarmup(account: string | undefined, ready: boolean) {
    const completed = useRef(new Set<string>());
    const generation = useWarmupGeneration();
    useEffect(() => {
        if (!account || !ready) {
            return;
        }

        let running = false;
        let active = true;
        const current = () => active && document.visibilityState !== 'hidden';
        const start = () => {
            if (!running && current()) {
                running = true;
                void warmTrees(account, generation, completed.current, current).finally(() => {
                    running = false;
                });
            }
        };

        start();
        document.addEventListener('visibilitychange', start);
        return () => {
            active = false;
            document.removeEventListener('visibilitychange', start);
        };
    }, [account, generation, ready]);
}

async function warmTrees(account: string, generation: number, completed: Set<string>, current: () => boolean) {
    for (const topic of INITIAL_LEARNING_TOPICS) {
        const key = `${account}:${generation}:${topic}`;
        if (!current() || completed.has(key)) {
            continue;
        }

        try {
            await prepareInitialTree(topic, current);
            completed.add(key);
        } catch {
            // Foreground requests can resume or retry the tree when the player chooses the topic.
        }
    }
}

function useWarmupGeneration() {
    const [generation, setGeneration] = useState(0);
    useEffect(() => {
        const reset = () => setGeneration(current => current + 1);
        window.addEventListener(PROGRESS_RESET, reset);
        return () => window.removeEventListener(PROGRESS_RESET, reset);
    }, []);
    return generation;
}
