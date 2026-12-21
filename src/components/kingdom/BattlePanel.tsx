import { UnitRoster } from './UnitRoster';
import { TOWERS, towerLevel } from '../../../supabase/functions/_shared/towers';
import React, { useState } from 'react';
import { ShieldAlert, Swords } from 'lucide-react';
import { Action, battleSeconds, battleSpeed, stageLabel, Kingdom, ALL_UNIT_IDENTITIES, reconcileUnits, createBattle, unitDamagePerSecond, type Battle } from '../../lib/kingdom/game';
import { Battlefield } from '../game/Battlefield';
import { BattleHud, type BattleCoach } from '../game/BattleHud';
import { ArmyPreparation } from './ArmyPreparation';
import { UnitPortrait } from './UnitPortrait';
import { HelpTip } from '../common/HelpTip';

interface Props {
    state: Kingdom;
    act: (action: Action) => Promise<boolean>;
    unavailable: boolean;
    onLearn: () => void;
    firstArmyPrompt?: React.ReactNode;
    coach?: BattleCoach;
    victoryRecap?: React.ReactNode;
    checkpoint?: React.ReactNode;
    onFinishSession?: () => void;
}

function TowerSnapshot({ preparation, active }: {
    preparation: Battle;
    active: boolean;
}) {
    if (!preparation.config.towers) {
        return <p aria-label="Battle tower snapshot" className="mt-1.5 text-[11px] text-slate-400">Legacy battle · no tower bonuses</p>;
    }

    const activeTowers = TOWERS
        .map(tower => ({
            tower,
            level: towerLevel(preparation.config.towers!.points[tower.key])
        }))
        .filter(item => item.level > 0);

    if (!activeTowers.length) {
        return (
            <p aria-label="Battle tower snapshot" className="mt-1.5 text-[11px] text-slate-400">
                {active ? 'Frozen at battle start' : 'Knowledge Towers'}: None unlocked yet — master concepts to power up your army.
            </p>
        );
    }

    return (
        <div aria-label="Battle tower snapshot" className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]">
            <span className="text-slate-400">{active ? 'Frozen towers:' : 'Active towers:'}</span>
            {activeTowers.map(({ tower, level }) => (
                <span key={tower.key} className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-slate-950/70 px-1.5 py-0.5 font-semibold text-slate-100">
                    <span aria-hidden="true" style={{ color: tower.color }}>{tower.symbol}</span>
                    <span>{tower.name.replace(' Tower', '')} Lv {level}</span>
                </span>
            ))}
        </div>
    );
}

function OpponentScouting({ preparation }: { preparation: Battle }) {
    return (
        <div className="mt-3 border-t border-white/10 pt-2.5 text-xs" aria-label="Opponent scouting">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h3 className="font-bold text-white">Opponent · Stage {stageLabel(preparation.stage)}</h3>
                <span className="text-[11px] text-slate-300">
                    {preparation.enemyMaxHp} castle HP · first recruit at {battleSeconds(preparation, preparation.config.enemy.firstSpawn)}s, then every {battleSeconds(preparation, preparation.config.enemy.spawnInterval)}s
                </span>
            </div>
            {!!preparation.config.castleDefense?.enemy && (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-sky-200">
                    <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" />
                    The enemy castle fires volleys at nearby units.
                </p>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5">
                {preparation.config.enemy.units.map((u, i) => {
                    const spec = ALL_UNIT_IDENTITIES.find(item => item.id === u.id)!;
                    const dps = Number((unitDamagePerSecond(u) * battleSpeed(preparation.config.rulesVersion)).toFixed(2));
                    return (
                        <div key={`${u.id}-${i}`} className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/60 px-2 py-1">
                            <UnitPortrait id={u.id} size={26} />
                            <div className="text-[11px] leading-tight">
                                <p className="font-bold text-slate-100">{spec.name}</p>
                                <p className="text-slate-400">{u.hp} HP · {dps} DPS · {spec.role}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function ChapterTracker({ nextStage }: { nextStage: number }) {
    const [chapter, encounter] = stageLabel(nextStage).split('-').map(Number);
    return (
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200" aria-label={`Chapter ${chapter}, ${encounter - 1} of 10 territories conquered`}>
            <span>Ch {chapter} · {encounter - 1}/10</span>
            <span aria-hidden="true" className="flex gap-0.5">
                {Array.from({ length: 10 }, (_, index) => (
                    <span
                        key={index}
                        className={`h-1.5 w-1.5 rounded-sm ${index < encounter - 1 ? 'bg-amber-300' : index === encounter - 1 ? 'border border-sky-300' : 'bg-slate-700'}`}
                    />
                ))}
            </span>
        </div>
    );
}

export const BattlePanel: React.FC<Props> = ({ state, act, unavailable, onLearn, firstArmyPrompt, coach, victoryRecap, checkpoint, onFinishSession }) => {
    state = reconcileUnits(state);
    const [busy, setBusy] = useState(false);
    const battle = state.battle;
    const active = !!battle && !battle.result;
    const preview = createBattle(state);
    const preparation = active ? battle : preview;
    const displayBattle = battle ?? preview;
    const perform = async (action: Action) => {
        setBusy(true);
        try {
            return await act(action);
        } finally {
            setBusy(false);
        }
    };

    const blocked = busy || unavailable;
    const header = (
        <>
            <h1 className="flex items-center gap-1.5 text-base font-extrabold text-white">
                <Swords className="h-4 w-4 text-amber-300" />
                Battle
            </h1>
            <ChapterTracker nextStage={preview.stage} />
        </>
    );

    return (
        <div className="space-y-3" aria-label="Battle management">
            <section id="kingdom-battle" tabIndex={-1} className="scroll-mt-4" aria-label="Battle">
                <Battlefield battle={displayBattle} running={active && (!!battle?.id || !unavailable)} header={header}>
                    <BattleHud
                        state={state}
                        battle={displayBattle}
                        preview={preview}
                        active={active}
                        blocked={blocked}
                        unavailable={unavailable}
                        perform={perform}
                        onLearn={onLearn}
                        firstArmyPrompt={firstArmyPrompt}
                        coach={coach}
                        victoryRecap={victoryRecap}
                        onFinishSession={onFinishSession}
                    />
                </Battlefield>
            </section>
            {checkpoint}

            <section id="army-preparation" tabIndex={-1} className="scroll-mt-4 rounded-2xl border border-white/10 bg-slate-900/95 p-3 sm:p-4 text-white" aria-label="Army preparation">
                <div className="flex items-center justify-between gap-2">
                    <div>
                        <h2 className="text-sm sm:text-base font-extrabold">Prepare your army</h2>
                        <p className="text-[11px] text-slate-400">
                            {active
                                ? 'Slots lock during combat and unlock once the result appears.'
                                : `Stage ${stageLabel(preview.stage)} · ${battleSeconds(preview, preview.config.maxSeconds)}s max · Equip up to 5 units`}
                        </p>
                    </div>
                    <HelpTip label="How army slots work">
                        <p>Equip up to five owned copies. Duplicate types are welcome; each slot deploys independently. At least one is required.</p>
                        <p>Unresolved fights end in a draw.</p>
                    </HelpTip>
                </div>
                <TowerSnapshot preparation={preparation} active={active} />
                <ArmyPreparation state={state} preparation={preparation} active={active} blocked={blocked} perform={perform} />
                <OpponentScouting preparation={preparation} />
            </section>
            <div id="army-collection" tabIndex={-1} className="scroll-mt-4">
                <UnitRoster state={state} perform={perform} blocked={blocked} />
            </div>
        </div>
    );
};
