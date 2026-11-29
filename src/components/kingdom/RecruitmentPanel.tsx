import { useEffect, useRef, useState } from 'react';
import { Action, Kingdom, RecruitingBuilding, recruitmentCost, recruitmentOdds, formatOdds, canAfford, missingCost, RECRUITMENT, unitDefinition } from '../../lib/kingdom/game';
import { ResourceCost } from '../game/ResourceAmount';
import { AvailableActionIndicator } from './AvailableActionIndicator';
import { availableCastleAction } from '../../lib/kingdom/availability';
import { UnitPortrait } from './UnitPortrait';
import { EquipStarterArmy } from './EquipStarterArmy';
import { SpareUnitDecision } from './SpareUnitDecision';
import './recruitment.css';

export function RecruitmentPanel({ state, id, blocked, perform, onEquipped }: {
  state: Kingdom;
  id: RecruitingBuilding;
  blocked: boolean;
  perform: (action: Action) => Promise<boolean>;
  onEquipped?: () => void;
}) {
    const [busy,setBusy] = useState(false);
    const [result,setResult] = useState<Kingdom['lastResult']>(null);
    const seen = useRef(state.lastResult?.requestId);
    const pending = useRef(false);
    useEffect(() => {
        const committed = (event: Event) => {
            const r = (event as CustomEvent<NonNullable<Kingdom['lastResult']>>).detail;
            if (r.requestId === seen.current) {
                return;
            }

            seen.current = r.requestId;
            if (r.type === 'recruit' && r.building === id) {
                setResult(r);
            }
        };

        window.addEventListener('curious-y-roster-result',committed);
        return () => window.removeEventListener('curious-y-roster-result',committed);
    },[id]);
    const level = state.buildings[id], count = state.recruitCount[id], cost = recruitmentCost(id);
    const availableAction = level > 0 && !blocked && !busy ? availableCastleAction(state, id) : null;
    const recruit = async () => {
        if (blocked || pending.current) {
            return;
        }

        pending.current = true; setBusy(true);
        try {
            await perform({
                type:'recruit',
                id
            });
        } finally {
            pending.current=false; setBusy(false);
        }
    };

    return <section aria-label="Recruitment" className="mt-4 space-y-3 border-t border-slate-300 pt-4">
        <p className="text-sm">{count === 0 && id === 'barracks' ? 'Your first pack includes one melee, one ranged, and one swarm unit.' : 'Recruit three units. Equip spare copies in empty slots or use them for training.'}</p>
        <p className="text-sm">Recruitment cost <ResourceCost state={state} cost={cost} /></p>
        <button type="button" aria-description={availableAction ?? undefined} disabled={!availableAction} onClick={() => void recruit()} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 font-bold text-white disabled:opacity-40">{availableAction && <AvailableActionIndicator label={availableAction} />}{busy ? 'Recruiting…' : 'Recruit'}</button>
        {!canAfford(state,cost) && <p className="text-sm">Need <ResourceCost state={state} cost={missingCost(state, cost)} /> more. Collect Food from the Farm or trade at the Market.</p>}
        {state.battle && !state.battle.result && <p className="text-xs">Your battle uses its frozen army. New recruits and merges apply to the next battle.</p>}
        {result?.type === 'recruit' && result.building === id && <div key={result.requestId} role="status" aria-live="polite">
            {result.level > result.previousLevel && <p className="recruit-level font-bold text-emerald-700">Recruitment level {result.previousLevel} → {result.level}!</p>}
            <div className="flex gap-2">{result.recruits.map((r,i) => <div key={r.id} className={`recruit-reveal flex flex-1 flex-col items-center rounded-xl border p-2 ${r.discovered ? 'border-amber-500 bg-amber-100' : 'border-slate-300'}`} style={{animationDelay:`${i*60}ms`}}><UnitPortrait id={r.unitId} size={48}/><strong className="text-xs">{unitDefinition(r.unitId).name}</strong><span className="text-xs">Tier {unitDefinition(r.unitId).tier} · Level 1</span>{r.discovered && <span className="text-xs font-bold">New discovery!</span>}</div>)}</div>
            <p className="mt-3 text-sm font-bold">Three copies added to your collection. Prepare your army to equip them.</p>
        </div>}
        <EquipStarterArmy state={state} blocked={blocked || busy} perform={perform} onEquipped={onEquipped} />
        <SpareUnitDecision state={state} blocked={blocked || busy} perform={perform} />
        <RecruitmentOdds level={level} count={count} />
    </section>;
}

function RecruitmentOdds({ level, count }: {
    level: number;
    count: number
}) {
    const odds = recruitmentOdds(level);
    const next = level < RECRUITMENT.buildingCap ? recruitmentOdds(level + 1) : null;
    const actions = RECRUITMENT.actionsPerLevel;
    return <details className="rounded-lg border border-slate-300 px-3 text-sm">
        <summary className="cursor-pointer py-2 font-semibold">Recruitment odds and progress</summary>
        <p className="text-xs font-bold">{count} recruitment {count === 1 ? 'pack' : 'packs'} · {next ? `${count % actions}/${actions} toward level ${level + 1}` : 'Max level'}</p>
        {next && <progress className="w-full" aria-label="Building recruitment progress" value={count % actions} max={actions} />}
        <table className="my-3 w-full text-left text-xs"><caption className="pb-2 text-left">Tier odds per recruit. After the starter pack, each class is equally likely.</caption><thead><tr><th scope="col">Tier</th><th scope="col">Now</th>{next && <th scope="col">Level {level + 1}</th>}</tr></thead><tbody>{odds.map((chance, index) => <tr key={index}><th scope="row">{index + 1}</th><td>{formatOdds(chance)}</td>{next && <td>{formatOdds(next[index])}</td>}</tr>)}</tbody></table>
    </details>;
}
