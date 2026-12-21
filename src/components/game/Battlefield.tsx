import { memo, ReactNode, useEffect, useRef } from 'react';
import { Battle, battleSeconds, UNITS } from '../../lib/kingdom/game';
import { BattleRenderer } from '../../lib/kingdom/battleRenderer';
import { Maximize, Minimize, Smartphone } from 'lucide-react';
import { useBattleExpansion } from './useBattleExpansion';
import { KeepVisual } from '../kingdom/KeepVisual';
import { battleTheme } from '../../lib/kingdom/battleArt';
import { CastleVolleyArrows } from './CastleVolleyArrows';

/** React owns accessible status; the canvas owns presentation between snapshots. */
export const Battlefield = memo(function Battlefield({ battle, running, header, children }: {
    battle: Battle;
    running: boolean;
    header?: ReactNode;
    children?: ReactNode;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const renderer = useRef<BattleRenderer>();
    const theme = battleTheme(battle.stage);
    const { container, toggle, expanded, expand, collapse } = useBattleExpansion();
    useEffect(() => {
        if (!canvas.current || typeof CanvasRenderingContext2D === 'undefined') {
            return;
        }

        const context = canvas.current.getContext('2d');
        if (!context) {
            return;
        }

        renderer.current = new BattleRenderer(canvas.current, context);
        return () => {
            renderer.current?.dispose();
            renderer.current = undefined;
        };
    }, []);
    useEffect(() => {
        renderer.current?.update(battle, running);
    }, [battle, running]);

    return (
        <div ref={container} className={`battle-view${expanded ? ' battle-view-expanded' : ''}`} role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined} aria-label={expanded ? 'Expanded battle' : undefined}>
            <div className="battle-view-toolbar flex min-h-8 flex-wrap items-center justify-between gap-2 pb-1.5">
                {expanded
                    ? <span className="battle-rotate-hint mr-auto flex items-center gap-2 text-xs text-slate-200"><Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />Turn your phone for a wider view</span>
                    : header && <div className="flex flex-wrap items-center gap-2.5">{header}</div>}
                <button ref={toggle} type="button" onClick={() => expanded ? collapse() : void expand()} aria-expanded={expanded} className="ml-auto flex min-h-8 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-slate-800/90 px-2.5 text-xs font-bold text-white hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
                    {expanded ? <Minimize className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize className="h-3.5 w-3.5" aria-hidden="true" />}
                    {expanded ? 'Exit expanded view' : 'Expand battle'}
                </button>
            </div>
            <div className="battlefield relative isolate h-[340px] sm:h-[350px] overflow-hidden rounded-2xl border border-emerald-800/30 shadow-xl" role="group" aria-label="Battlefield" data-theme={theme.id}>
                <div className="absolute inset-0" role="img" aria-label={`Battlefield: ${battle.fighters.filter(f => f.side === 'player').length} allied units and ${battle.fighters.filter(f => f.side === 'enemy').length} enemies. Your castle ${Math.ceil(battle.playerHp)} HP, enemy castle ${Math.ceil(battle.enemyHp)} HP. Army: ${battle.config.slots.map(u => u ? UNITS.find(spec => spec.id === u.id)!.name : 'Empty').join(', ')}.${running ? ` ${Math.max(0, Math.ceil(battleSeconds(battle, battle.config.maxSeconds - battle.elapsed)))} seconds left.` : ''}`}>
                    <div className="battle-sky absolute inset-x-0 top-0 h-[65%]" />
                    <div className="battle-hills absolute inset-x-0 bottom-44 h-[50%]" />
                    <div className="battle-ground absolute inset-x-0 bottom-0 h-44" />
                    <div className="battle-path absolute inset-x-0 bottom-20 h-16" />
                    {theme.background && <div className="battle-scenery absolute inset-0" aria-hidden="true" style={{ backgroundImage: `url("${theme.background}")` }} />}
                    <div className="battle-keep battle-keep-home"><KeepVisual compact level={battle.config.keepLevel ?? Math.max(1, Math.min(5, Math.round((battle.playerMaxHp - 240) / 120) + 1))} /></div>
                    <div className="battle-keep battle-keep-enemy"><KeepVisual compact enemy level={1} stage={battle.stage} /></div>
                    <canvas ref={canvas} className="absolute inset-x-0 bottom-16 h-64 w-full" aria-hidden="true" />
                    {running && <CastleVolleyArrows battle={battle} />}
                </div>
                {children}
            </div>
        </div>
    );
});
