import { useEffect, useState } from 'react';
import type { JourneyView } from '../../../supabase/functions/_shared/journey';
import { demoKnowledgeGraph } from '../../lib/kingdom/demoLearning';
import { getKnowledgeGraph } from '../../services/backend';
import type { AppController } from './useAppController';

export function useCampaignDiscoveries(app: AppController) {
    const [graph, setGraph] = useState<JourneyView>();
    const { auth, kingdom, learning } = app;
    const account = auth.user?.id;
    const eligible = kingdom.state.cleared > 0 && !kingdom.unavailable;
    const day = new Date().toISOString().slice(0, 10);
    useEffect(() => {
        if (!account || !eligible) {
            return;
        }

        if (auth.isDemoUser) {
            setGraph(demoKnowledgeGraph(account));
            return;
        }

        let active = true;
        void getKnowledgeGraph().then(value => {
            if (active) {
                setGraph(value);
            }
        }).catch(() => {});
        return () => {
            active = false;
        };
    }, [account, eligible, auth.isDemoUser, learning.journeyRevision, day]);
    return {
        day,
        graph
    };
}
