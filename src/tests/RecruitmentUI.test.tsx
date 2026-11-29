import {useState} from 'react';
import {act,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import {UnitRoster} from '../components/kingdom/UnitRoster';
import {RecruitmentPanel} from '../components/kingdom/RecruitmentPanel';
import {newKingdom,applyAction,type Kingdom,type Action} from '../lib/kingdom/game';
import { trainingSuggestion } from '../lib/kingdom/unitTraining';
function Harness({initial}:{initial:Kingdom}) {
    const [state,setState]=useState(initial);
    const perform=async(action:Action)=>{
        const next=applyAction(state,action,{
            requestId:crypto.randomUUID(),
            draws:[.5,.5,.5,0,0,0]
        });setState(next);if(action.type==='recruit'){
            window.dispatchEvent(new CustomEvent('curious-y-roster-result',{detail:next.lastResult}));
        }

        return true;
    };

    return <><RecruitmentPanel state={state} id="barracks" blocked={false} perform={perform}/><UnitRoster state={state} perform={perform}/><output data-testid="state">{JSON.stringify(state)}</output></>;
}

function equippedStarter() {
    const state = newKingdom();
    state.buildings.barracks = 1;
    const recruited = applyAction(state, {
        type: 'recruit',
        id: 'barracks'
    }, {
        requestId: 'starter-for-decisions',
        draws: [.5, .5, .5, 0, 0, 0]
    });
    const [militia, slinger, hatchling] = Object.keys(recruited.units);
    return applyAction(recruited, {
        type: 'army',
        slots: [militia, slinger, hatchling, null, null]
    });
}

const hallDecision = () => within(within(screen.getByRole('region', { name: 'Recruitment' })).getByRole('region', { name: 'Spare unit decision' }));
const savedRoster = () => JSON.parse(screen.getByTestId('state').textContent!) as Kingdom;

describe('Recruitment and deliberate merge interface',()=>{
    it('offers training after a duplicate pack and waits for explicit confirmation', async () => {
        render(<Harness initial={equippedStarter()} />);
        fireEvent.click(screen.getByRole('button', { name: 'Recruit' }));
        await screen.findAllByRole('button', { name: 'Review training' });
        expect(hallDecision().getByText(/Level 1 → 2 \(\+20 XP\)/)).toBeVisible();
        fireEvent.click(hallDecision().getByRole('button', { name: 'Review training' }));
        const editor = hallDecision().getByRole('region', { name: 'Merge copies' });
        expect(within(editor).getAllByRole('checkbox', { checked: true })).toHaveLength(2);
        expect(Object.keys(savedRoster().units)).toHaveLength(6);
        fireEvent.click(within(editor).getByRole('button', { name: 'Consume 2 selected copies & merge' }));
        await waitFor(() => expect(Object.keys(savedRoster().units)).toHaveLength(4));
        expect(editor).toHaveTextContent('Level 2');
    });

    it('keeps spares for later and lets a player equip one after revisiting', async () => {
        render(<Harness initial={equippedStarter()} />);
        fireEvent.click(screen.getByRole('button', { name: 'Recruit' }));
        await screen.findAllByRole('button', { name: 'Keep for later' });
        fireEvent.click(hallDecision().getByRole('button', { name: 'Keep for later' }));
        expect(hallDecision().queryByRole('button', { name: 'Review training' })).not.toBeInTheDocument();
        expect(Object.keys(savedRoster().units)).toHaveLength(6);
        fireEvent.click(hallDecision().getByRole('button', { name: 'Revisit spare copies' }));
        fireEvent.click(hallDecision().getByRole('button', { name: /^Equip Militia #/ }));
        await waitFor(() => expect(savedRoster().armySlots[3]).toBeTruthy());
        expect(Object.keys(savedRoster().units)).toHaveLength(6);
    });

    it('recommends only expendable same-tier copies when stronger and protected copies exist', () => {
        const state = equippedStarter();
        state.units.valuable = {
            unitId: 'spearman',
            investedXP: 0,
            locked: false
        };
        state.units.protected = {
            unitId: 'militia',
            investedXP: 0,
            locked: true
        };
        state.units.spare = {
            unitId: 'militia',
            investedXP: 0,
            locked: false
        };
        expect(trainingSuggestion(state, true)).toMatchObject({
            donors: ['spare'],
            xp: 10
        });
    });

    it('finds training for an unused class when equipped units have no donors', () => {
        const state = equippedStarter();
        state.units.medic = {
            unitId: 'medic',
            investedXP: 0,
            locked: false
        };
        state.units.backup = {
            unitId: 'medic',
            investedXP: 0,
            locked: false
        };
        expect(trainingSuggestion(state)).toMatchObject({
            recipient: 'medic',
            donors: ['backup']
        });
        expect(trainingSuggestion(state, true)).toBeUndefined();
    });

    it('reveals three independent copies, keeps duplicates and merges only selected donors',async()=>{
        const s=newKingdom();s.buildings.barracks=1;s.tokens.Life=s.tokens['Earth & Space']=30;render(<Harness initial={s}/>);
        const recruit=()=>fireEvent.click(screen.getByRole('button',{name:'Recruit'}));recruit();await screen.findAllByText('New discovery!');recruit();
        await waitFor(()=>expect(Object.keys(JSON.parse(screen.getByTestId('state').textContent!).units)).toHaveLength(6));
        fireEvent.click(within(screen.getByRole('group',{name:'Owned copies'})).getByRole('button',{name:/Militia · #1/}));
        const donors=screen.getAllByRole('checkbox');expect(donors).toHaveLength(3);fireEvent.click(donors[0]);fireEvent.click(donors[1]);
        fireEvent.click(screen.getByRole('button',{name:'Consume 2 selected copies & merge'}));
        await waitFor(()=>expect(Object.keys(JSON.parse(screen.getByTestId('state').textContent!).units)).toHaveLength(4));expect(screen.getByRole('region',{name:'Merge copies'})).toHaveTextContent('Level 2');
    });
    it('routes deficits, prevents double submission and does not replay a saved reveal',async()=>{
        const s=newKingdom();s.buildings.barracks=1;s.food=5;let finish!:(ok:boolean)=>void;const perform=vi.fn(()=>new Promise<boolean>(r=>finish=r));
        const view=render(<RecruitmentPanel state={s} id="barracks" blocked={false} perform={perform}/>);
        expect(screen.getByRole('button', { name: '3 Food' })).toHaveAccessibleDescription(/Food · 5 owned.*Farm/);
        s.food=8;view.rerender(<RecruitmentPanel state={s} id="barracks" blocked={false} perform={perform}/>);const button=screen.getByRole('button',{name:'Recruit'});fireEvent.click(button);fireEvent.click(button);expect(perform).toHaveBeenCalledOnce();await act(async()=>finish(false));
        const saved=applyAction(s,{
            type:'recruit',
            id:'barracks'
        },{
            requestId:'saved',
            draws:[.5,.5,.5,0,0,0]
        });view.rerender(<RecruitmentPanel state={saved} id="barracks" blocked={false} perform={perform}/>);expect(screen.queryByText('New discovery!')).not.toBeInTheDocument();
    });
    it('excludes equipped and protected donors from merge selection',()=>{
        const s=newKingdom();s.buildings.barracks=1;for(let i=0;i<4;i++){
            s.units['copy'+i]={
                unitId:'militia',
                investedXP:0,
                locked:i===2
            };
        }

        s.armySlots[0]='copy1';
        render(<UnitRoster state={s} perform={vi.fn()}/>);fireEvent.click(screen.getByRole('button',{name:/Militia · #1/}));expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    });
});
