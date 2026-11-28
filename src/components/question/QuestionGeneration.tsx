import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Sparkles } from 'lucide-react';
import type { QuestionPreparation } from '../../../supabase/functions/_shared/questionPreparation';

const stageMessage: Record<QuestionPreparation['stage'], string> = {
    tree: 'Finding the ideas behind your question',
    terms: 'Developing the concepts',
    question: 'Writing and checking your question',
    waiting: 'Waiting for preparation already in progress',
    retrying: 'Retrying this step',
};

export function QuestionGeneration({ topic, isDemo, progress }: {
    topic: string | null;
    isDemo: boolean;
    progress?: QuestionPreparation
}) {
    const [takingLonger, setTakingLonger] = useState(false);
    const stageRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        stageRef.current?.focus({ preventScroll: true });
        stageRef.current?.scrollIntoView?.({
            behavior: reducedMotion ? 'auto' : 'smooth',
            block: 'start'
        });
        const timer = window.setTimeout(() => setTakingLonger(true), 12000);
        return () => window.clearTimeout(timer);
    }, []);

    return (
        <div ref={stageRef} tabIndex={-1} role="status" aria-live="polite" aria-label="Preparing your next question" className="scroll-mt-40 rounded-3xl border border-sky-400/20 bg-slate-900 p-6 text-slate-100 sm:p-8">
            <p className="flex items-center gap-2 text-sm font-bold text-amber-200"><Sparkles size={16} aria-hidden="true" />{progress?.topic ?? topic ?? 'Learn'}</p>
            <h2 className="mt-3 font-display text-2xl font-bold">Preparing your question</h2>
            <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-sky-200">
                <LoaderCircle className="shrink-0 motion-safe:animate-spin" size={17} aria-hidden="true" />
                {isDemo ? 'Choosing your next discovery' : stageMessage[progress?.stage ?? 'tree']}
                {progress?.stage === 'terms' && progress.focus ? ` · ${progress.focus}` : ''}
            </p>
            {!!progress?.terms?.length && <div className="mt-5 border-t border-slate-700 pt-4">
                <p className="text-sm font-bold">Concepts in this discovery</p>
                <ul className="mt-2 flex flex-wrap gap-2">{progress.terms.map(term => <li key={term} className="rounded-lg bg-slate-800 px-3 py-1.5 text-sm text-sky-100">{term}</li>)}</ul>
            </div>}
            {takingLonger && !isDemo && <p className="mt-4 text-sm text-slate-300">You can visit your Castle or Battle while this continues.</p>}
        </div>
    );
}
