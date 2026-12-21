import React from 'react';
import {
    Shuffle,
    Atom,
    Binary,
    FlaskConical,
    Dna,
    Cpu,
    Globe,
    Brain,
    Landmark,
    ArrowRight,
    Layers,
    LucideIcon,
} from 'lucide-react';
import { TOPICS, TopicName } from '../../types';
import { KNOWLEDGE_RESOURCES } from '../../game/economy';

interface TopicSelectionPromptProps {
    onSelectTopic: (topic?: string) => void;
    isLoading?: boolean;
}

interface TopicMeta {
    title: TopicName;
    icon: LucideIcon;
    description: string;
    bgLight: string;
    borderLight: string;
    textColor: string;
    iconBg: string;
    hoverBorder: string;
}

const TOPIC_METADATA: Record<TopicName, TopicMeta> = {
    Physics: {
        title: 'Physics',
        icon: Atom,
        description: 'Forces, motion, quantum rules, relativity & thermodynamics',
        bgLight: 'bg-indigo-50/70',
        borderLight: 'border-indigo-200/80',
        textColor: 'text-indigo-900',
        iconBg: 'bg-indigo-100 text-indigo-700',
        hoverBorder: 'hover:border-indigo-400',
    },
    'Mathematics & Logic': {
        title: 'Mathematics & Logic',
        icon: Binary,
        description: 'First principles, proofs, calculus & abstract structures',
        bgLight: 'bg-amber-50/70',
        borderLight: 'border-amber-200/80',
        textColor: 'text-amber-900',
        iconBg: 'bg-amber-100 text-amber-800',
        hoverBorder: 'hover:border-amber-400',
    },
    Chemistry: {
        title: 'Chemistry',
        icon: FlaskConical,
        description: 'Atomic bonds, molecular reactions, kinetics & entropy',
        bgLight: 'bg-emerald-50/70',
        borderLight: 'border-emerald-200/80',
        textColor: 'text-emerald-900',
        iconBg: 'bg-emerald-100 text-emerald-700',
        hoverBorder: 'hover:border-emerald-400',
    },
    Life: {
        title: 'Life',
        icon: Dna,
        description: 'Animals, plants, fungi, anatomy, medicine & ecology',
        bgLight: 'bg-teal-50/70',
        borderLight: 'border-teal-200/80',
        textColor: 'text-teal-900',
        iconBg: 'bg-teal-100 text-teal-700',
        hoverBorder: 'hover:border-teal-400',
    },
    'Computer Science': {
        title: 'Computer Science',
        icon: Cpu,
        description: 'Algorithms, computation, architectures & complexity',
        bgLight: 'bg-cyan-50/70',
        borderLight: 'border-cyan-200/80',
        textColor: 'text-cyan-900',
        iconBg: 'bg-cyan-100 text-cyan-700',
        hoverBorder: 'hover:border-cyan-400',
    },
    'Earth & Space': {
        title: 'Earth & Space',
        icon: Globe,
        description: 'Planetary mechanics, cosmology, geology & climate',
        bgLight: 'bg-sky-50/70',
        borderLight: 'border-sky-200/80',
        textColor: 'text-sky-900',
        iconBg: 'bg-sky-100 text-sky-700',
        hoverBorder: 'hover:border-sky-400',
    },
    'Mind & Behavior': {
        title: 'Mind & Behavior',
        icon: Brain,
        description: 'Cognition, neuroscience, psychology & decision-making',
        bgLight: 'bg-purple-50/70',
        borderLight: 'border-purple-200/80',
        textColor: 'text-purple-900',
        iconBg: 'bg-purple-100 text-purple-700',
        hoverBorder: 'hover:border-purple-400',
    },
    'Society & History': {
        title: 'Society & History',
        icon: Landmark,
        description: 'Civilizations, institutions, economics & historical shifts',
        bgLight: 'bg-orange-50/70',
        borderLight: 'border-orange-200/80',
        textColor: 'text-orange-950',
        iconBg: 'bg-orange-100 text-orange-800',
        hoverBorder: 'hover:border-orange-400',
    },
};

export const TopicSelectionPrompt: React.FC<TopicSelectionPromptProps> = ({
    onSelectTopic,
    isLoading = false,
}) => {
    return (
        <div className="space-y-3 px-3.5 pb-3.5 sm:px-4 sm:pb-4 animate-fade-in">
            <div
                role="button"
                tabIndex={0}
                onClick={() => !isLoading && onSelectTopic(undefined)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!isLoading) {
                            onSelectTopic(undefined);
                        }
                    }
                }}
                aria-label="Select random topic"
                aria-disabled={isLoading}
                className={`group bg-gradient-to-r from-brand-600 via-indigo-600 to-purple-600 text-white rounded-2xl p-3.5 sm:p-4 shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer relative overflow-hidden ${
                    isLoading ? 'opacity-60 cursor-not-allowed pointer-events-none' : ''
                }`}
            >
                <div className="absolute top-0 right-0 w-48 h-full bg-white/10 opacity-30 transform skew-x-12 translate-x-12 group-hover:translate-x-6 transition-transform duration-500 pointer-events-none" />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 relative z-10">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shrink-0">
                            <Shuffle className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-sm sm:text-base font-black tracking-tight text-white">
                                    Surprise Me (Random)
                                </h2>
                                <span className="px-1.5 py-0.5 rounded-md bg-white/20 text-white text-[10px] font-bold uppercase tracking-wider">
                                    Mixed loot
                                </span>
                            </div>
                            <p className="text-xs text-white/85 leading-snug">
                                Explore a random available concept to build understanding across domains.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center sm:justify-end shrink-0">
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-slate-900 font-bold text-xs shadow-sm group-hover:bg-brand-50 group-hover:text-brand-700 transition-colors">
                            <span>Choose Random</span>
                            <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition-transform" />
                        </span>
                    </div>
                </div>
            </div>

            <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-brand-600" />
                        <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                            Topics: Choose a Subject
                        </span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">8 Knowledge Domains</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {TOPICS.map((topic) => {
                        const meta = TOPIC_METADATA[topic];
                        const Icon = meta.icon;
                        const resource = KNOWLEDGE_RESOURCES.find(item => item.topic === topic)!;

                        return (
                            <button
                                key={topic}
                                type="button"
                                disabled={isLoading}
                                onClick={() => onSelectTopic(topic)}
                                aria-label={`Choose topic ${topic}`}
                                className={`group text-left p-2.5 sm:p-3 rounded-xl border ${meta.borderLight} ${meta.bgLight} hover:bg-white ${meta.hoverBorder} hover:shadow-sm transition-all duration-150 flex flex-col justify-between gap-2 cursor-pointer ${
                                    isLoading ? 'opacity-60 cursor-not-allowed' : ''
                                }`}
                            >
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <div className={`w-7 h-7 rounded-lg ${meta.iconBg} flex items-center justify-center`}>
                                            <Icon className="w-4 h-4" />
                                        </div>
                                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all" />
                                    </div>

                                    <div>
                                        <h3 className={`font-bold text-xs sm:text-[13px] leading-tight ${meta.textColor} group-hover:text-brand-600 transition-colors`}>
                                            {topic}
                                        </h3>
                                        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug line-clamp-2">
                                            {meta.description}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 group-hover:text-brand-600 transition-colors">
                                    <span aria-hidden="true">{resource.symbol}</span>
                                    <span className="truncate">Primary resource: {resource.name}</span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
