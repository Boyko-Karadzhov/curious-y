import type { JourneyView } from '../../../supabase/functions/_shared/journey';
import { dailyTarget, pickDailyApplication } from '../../../supabase/functions/_shared/dailyApplication';
import { KNOWLEDGE_RESOURCES } from '../../game/economy';
import { goalTitle, nextGoalTopic } from '../../lib/kingdom/goals';
import type { AppController } from '../hooks/useAppController';

function mostRecentIdea(graph?: JourneyView) {
    return graph?.nodes.flatMap(node => Object.values(node.progress).map(progress => ({
        title: node.title,
        stamp: progress.lastSuccessAt ?? ''
    }))).filter(idea => idea.stamp).sort((a, b) => b.stamp.localeCompare(a.stamp))[0]?.title;
}

export function FirstConquestRecap({ graph, concept }: {
    graph?: JourneyView;
    concept?: string
}) {
    const idea = concept ?? mostRecentIdea(graph);
    return <section aria-label="First conquest recap" className="mt-3 rounded-xl bg-slate-800 px-3 py-2 text-left text-xs text-slate-100">
        <p className="font-bold text-amber-200">Your first conquest</p>
        {idea && <p className="mt-1">You explored <strong>{idea}</strong>.</p>}
        <p className="mt-1">Your learning built a Recruitment Hall. Your army captured its first territory and earned 10 daily Gold tribute.</p>
        <p className="mt-1 text-slate-300">Progress saved. Come back tomorrow to apply an idea in a new example.</p>
    </section>;
}

export function DailyPractice({ app, day, graph }: {
    app: AppController;
    day: string;
    graph?: JourneyView;
}) {
    const { goal } = app.goalPreference;
    const topic = goal ? nextGoalTopic(app.kingdom.state, goal) : undefined;
    const node = graph && pickDailyApplication(graph, day, topic);
    if (!node || app.learning.hasPendingReward || app.learning.currentQuestion && !app.learning.isAnswered
        || app.kingdom.unavailable || !app.kingdom.state.cleared) {
        return null;
    }

    const connected = !!goal && (node.topic === topic || node.topics?.includes(topic ?? ''));
    const resource = KNOWLEDGE_RESOURCES.find(item => item.topic === (connected ? topic : node.topic));
    const start = () => {
        app.navigation.focusLearn();
        void app.learning.fetchNewQuestion(node.topic, dailyTarget(node.id), {
            kind: 'daily',
            goal: connected ? goal : undefined
        });
    };

    return <section aria-label="Daily practice" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
        <div><h2 className="font-bold">Apply an idea you learned</h2><p className="text-sm">{node.title} · One question{resource && ` · Earn ${resource.name}`}{connected && ` toward ${goalTitle(goal)}`}</p></div>
        <button type="button" disabled={!!app.learning.learningBlocked} onClick={start} className="min-h-11 rounded-xl bg-amber-700 px-4 text-sm font-bold text-white hover:bg-amber-800 disabled:opacity-50">Try today’s example</button>
    </section>;
}
