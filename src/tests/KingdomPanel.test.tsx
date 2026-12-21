import { seedRoster } from './fixtures/roster';
import { act as flush, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BattlePanel } from '../components/kingdom/BattlePanel';
import { KingdomPanel } from '../components/kingdom/KingdomPanel';
import { applyAction, battleSeconds, createBattle, newKingdom, settleBattle, type Action, type Kingdom } from '../lib/kingdom/game';
import { ResourceBar } from '../components/game/ResourceBar';
import { unclaimLegacyVictory } from './fixtures/legacyBattle';
import { battleImprovement } from '../lib/kingdom/battleDebrief';

const ready = () => seedRoster({
    ...newKingdom(),
    armySlots: ['militia', null, null, null, null] as ['militia', null, null, null, null],
    buildings: {
        ...newKingdom().buildings,
        barracks: 1,
    }
});

function focusChoice(slot: number, name: string) {
    return within(screen.getByRole('group', { name: `Army slot ${slot} recruitment focus` })).getByRole('button', { name });
}

function expectRecruitmentPreview(state: Kingdom, slot: number, name: string, setting: string) {
    const preview = createBattle(state);
    expect(focusChoice(slot, setting)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: `Army slot ${slot}: ${name}` })).toHaveAccessibleDescription(`Every ${battleSeconds(preview, preview.nextSpawn[slot - 1]!)}s`);
}

function expectLockedFocus(command: (action: Action) => Promise<boolean>) {
    const reserve = focusChoice(1, 'Reserve');
    expect(reserve).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(reserve);
    expect(command).toHaveBeenCalledTimes(1);
}

describe('Battle controls', () => {
    it('updates both slot previews from recruitment focus and locks every setting during battle', async () => {
        const state = ready();
        state.armySlots[1] = 'slinger';
        const command = vi.fn(async (_action: Action) => true);
        const props = {
            act: command,
            unavailable: false,
            onLearn: vi.fn()
        };
        const view = render(<BattlePanel {...props} state={state} />);
        await flush(async () => {
            fireEvent.click(focusChoice(1, 'Priority'));
        });
        const focused = applyAction(state, command.mock.calls[0][0]);
        view.rerender(<BattlePanel {...props} state={focused} />);
        expectRecruitmentPreview(focused, 1, 'Militia', 'Priority');
        expectRecruitmentPreview(focused, 2, 'Slinger', 'Standard');
        view.rerender(<BattlePanel {...props} state={{
            ...focused,
            battle: createBattle(focused)
        }} />);
        expectLockedFocus(command);
    });

    it.each([
        ['Reserve', 'Give this slot a smaller share of the army’s recruits.'],
        ['Standard', 'Use this slot’s usual share as a starting point. Other slots can still shift its timing.'],
        ['Priority', 'Give this slot a larger share of the army’s recruits.']
    ])('describes the %s icon', (label, description) => {
        render(<BattlePanel state={ready()} act={vi.fn()} unavailable={false} onLearn={vi.fn()} />);
        expect(focusChoice(1, label)).toHaveAccessibleDescription(description);
    });

    it('reports fired volleys in the result and shows enemy defense in Chapter 2 scouting', () => {
        const state = ready();
        state.cleared = 10;
        const result = settleBattle(applyAction(state, {
            type: 'start',
            stage: 11
        }));
        render(<BattlePanel state={result} act={vi.fn()} unavailable={false} onLearn={vi.fn()} />);
        const volleys = result.battle!.castleVolleys!.player!.count;
        expect(screen.getByText(`Your castle fired ${volleys} volleys`)).toBeVisible();
        expect(screen.getByText('The enemy castle fires volleys at nearby units.')).toBeVisible();
    });

    it('assigns a healer to the fifth slot alongside all four attacking classes', async () => {
        const state = applyAction(seedRoster({
            ...newKingdom(),
            castle: 3,
            buildings: {
                ...newKingdom().buildings,
                barracks: 1,
                academy: 1
            }
        }),
        {
            type: 'army',
            slots: ['militia', 'slinger', 'hatchling', 'mangonel', null]
        });
        const command = vi.fn(async () => true);
        const props = {
            act: command,
            unavailable: false,
            onLearn: vi.fn()
        };
        const view = render(<BattlePanel {...props} state={state} />);
        fireEvent.click(screen.getByRole('button', { name: 'Army slot 5: Empty' }));
        fireEvent.click(within(screen.getByRole('group', { name: 'Available units' })).getByRole('button', { name: /^Herbalist · L/ }));
        const action = {
            type: 'army',
            slots: ['militia', 'slinger', 'hatchling', 'mangonel', 'herbalist']
        } as const;
        await waitFor(() => expect(command).toHaveBeenCalledWith(action));
        view.rerender(<BattlePanel {...props} state={applyAction(state, {
            type: 'army',
            slots: [...action.slots]
        })} />);
        expect(screen.getByRole('button', { name: 'Army slot 5: Herbalist' })).toBeInTheDocument();
    });

    it('shows the knowledge/economy branches, real specialties, goals and frozen paid Gold', () => {
        let state: Kingdom = {
            ...ready(),
            castle: 5,
            buildings: {
                ...ready().buildings,
                academy: 1,
                watchtower: 1
            }
        };
        const select = vi.fn(); const props = {
            act: vi.fn(async () => true),
            unavailable: false,
            onLearn: vi.fn(),
            onSelectGoal: select,
            serverBacked: true
        };
        const view = render(<KingdomPanel {...props} state={state} />);
        expect(screen.getByRole('group', { name: 'Interactive Castle map' })).toHaveTextContent('Forge');
        expect(screen.getAllByRole('img', { name: 'Keep level 5: Crown Keep' }).length).toBeGreaterThan(0);
        expect(screen.queryByRole('button', { name: /Library/ })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'War Academy · Level 1' }));
        expect(screen.getByRole('button',{name:/^Shield wall/})).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Build Library|Build Forge/ })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Watchtower · Level 1' }));
        fireEvent.click(screen.getByRole('button', { name: 'Set Watchtower goal' }));
        expect(select).toHaveBeenCalledWith({
            type: 'building',
            id: 'watchtower',
            level: 2
        });
        state = applyAction(state, {
            type: 'start',
            stage: 1
        });
    state.battle!.enemyHp = 0; state = applyAction(state, { type: 'tick' });
    state.buildings.watchtower = 5;
    state = applyAction(state, {
        type: 'collect-battle',
        stage: 1
    });
    view.rerender(<BattlePanel {...props} state={state} />);
    expect(screen.getByText('+60 Gold earned')).toBeInTheDocument();
    expect(screen.queryByText(/Treasury.*fixed at battle start/)).not.toBeInTheDocument();
    });
    it.each([false, true])('animates saved Gold in expanded=%s, skips failed saves, and locks collection until the coins arrive', async expanded => {
        let state = applyAction(ready(), {
            type: 'start',
            stage: 1
        });
    state.battle!.enemyHp = 0;
    state = unclaimLegacyVictory(applyAction(state, { type: 'tick' }));
    const command = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    let finish!: () => void;
    const finished = new Promise<void>(resolve => {
        finish = resolve;
    });
    const animated: HTMLElement[] = [];
    const original = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = function () {
        animated.push(this);
        return { finished } as unknown as Animation;
    };

    const content = () => <><ResourceBar state={state} /><BattlePanel state={state} act={command} unavailable={false} onLearn={vi.fn()} /></>;
    try {
        const view = render(content());
        if (expanded) {
            fireEvent.click(screen.getByRole('button', { name: 'Expand battle' }));
        }

        const collect = screen.getByRole('button', { name: 'Collect' });
        fireEvent.click(collect);
        fireEvent.click(collect);
        await waitFor(() => expect(collect).toBeEnabled());
        expect(command).toHaveBeenCalledTimes(1);
        expect(animated).toHaveLength(0);
        fireEvent.click(collect);
        fireEvent.click(collect);
        await waitFor(() => expect(document.querySelectorAll('.collect-resource-particle')).toHaveLength(7));
        if (expanded) {
            expect(document.querySelector('.battle-view-expanded')!.querySelectorAll('.collect-resource-particle')).toHaveLength(7);
        }

        expect(command).toHaveBeenCalledTimes(2);
        expect(animated.every(element => element.textContent === '🪙')).toBe(true);
        state = applyAction(state, {
            type: 'collect-battle',
            stage: 1
        });
        view.rerender(content());
        const next = screen.getByRole('button', { name: 'Next battle' });
        expect(next).toBeDisabled();
        await flush(async () => {
            finish();
        });
        expect(next).toBeEnabled();
        expect(animated.at(-1)).toBe(document.querySelector(expanded ? '[data-battle-gold]' : '[data-resource-gold]'));
        expect(document.querySelectorAll('.collect-resource-particle')).toHaveLength(0);
    } finally {
        finish();
        HTMLElement.prototype.animate = original;
    }
    });

    it('shows owned unit portraits and assigns on selection while keeping details open', async () => {
        const state = ready();
        const command = vi.fn(async () => true);
        const props = {
            act: command,
            unavailable: false,
            onLearn: vi.fn()
        };
        const view = render(<BattlePanel {...props} state={state} />);
        expect(screen.getByRole('status')).toHaveTextContent('Slinger, Hatchling, Herbalist, Mangonel available. Click empty square 2');
        expect(command).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Army slot 2: Empty' }));
        const choices = within(screen.getByRole('group', { name: 'Available units' }));
        expect(choices.getAllByRole('button')).toHaveLength(5);
        expect(choices.getByRole('button', { name: /^Slinger · L/ }).querySelector('img')).toHaveAttribute('src', '/assets/units/slinger-v2/portrait.png');
        const assigned = choices.getByRole('button', { name: /^Militia .*assigned/ });
        expect(assigned).toBeDisabled();
        expect(assigned).toHaveClass('disabled:grayscale');
        fireEvent.click(assigned);
        expect(command).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: /^Slinger · L/ }));
        expect(screen.getByRole('region', { name: 'Army slot 2 details' })).toHaveTextContent('32 HP');
        expect(screen.queryByRole('button', { name: /^Assign / })).not.toBeInTheDocument();
        await waitFor(() => expect(command).toHaveBeenCalledWith({
            type: 'army',
            slots: ['militia', 'slinger', null, null, null]
        }));
        view.rerender(<BattlePanel {...props} state={{
            ...state,
            armySlots: ['militia', 'slinger', null, null, null]
        }} />);
        expect(screen.getByRole('status')).toHaveTextContent('Hatchling, Herbalist, Mangonel available. Click empty square 3');
        expect(screen.getByRole('region', { name: 'Army slot 2 details' })).toHaveTextContent('32 HP');
        fireEvent.click(screen.getByRole('button', { name: /^Slinger · L/ }));
        expect(command).toHaveBeenCalledTimes(1);
    });

    it('shows undiscovered types in the discovery album without an unlock purchase', () => {
        render(<BattlePanel state={ready()} act={vi.fn(async()=>true)} unavailable={false} onLearn={vi.fn()}/>);
        fireEvent.click(screen.getByText(/Discovery album/));expect(screen.getByText('Spearman')).toBeInTheDocument();expect(screen.queryByRole('button',{name:/Unlock Spearman/})).not.toBeInTheDocument();
    });

    it('prepares empty slots, prevents duplicates, scouts opponents and locks during combat', async () => {
        let state = ready();
        const command = vi.fn(async () => true);
        const props = {
            act: command,
            unavailable: false,
            onLearn: vi.fn()
        };
        const view = render(<BattlePanel {...props} state={state} />);
        expect(screen.getByLabelText('Opponent scouting')).toHaveTextContent('140 castle HP');
        expect(screen.getByLabelText('Opponent scouting')).toHaveTextContent('Tier 1 melee');
        expect(screen.queryByRole('combobox', { name: 'Roster destination slot' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Army slot 2: Empty' }));
        expect(screen.getByRole('region', { name: 'Army slot 2 details' })).toHaveFocus();
        expect(screen.getByRole('button', { name: /^Militia .*assigned/ })).toBeDisabled();
        expect(within(screen.getByRole('group',{name:'Available units'})).queryByRole('button',{name:/Scout Rider/})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Army slot 1: Militia' }));
        expect(screen.getByRole('region', { name: 'Army slot 1 details' })).toHaveTextContent('65 HP');
        fireEvent.click(screen.getByRole('button', { name: 'Empty this slot' }));
        await waitFor(() => expect(command).toHaveBeenCalledWith({
            type: 'army',
            slots: [null, null, null, null, null]
        }));
        await waitFor(() => expect(screen.queryByRole('region', { name: 'Army slot 1 details' })).not.toBeInTheDocument());
        view.rerender(<BattlePanel {...props} state={{
            ...state,
            armySlots: [null, null, null, null, null]
        }} />);
        expect(screen.getByRole('button', { name: 'Start battle' })).toBeDisabled();
        expect(screen.getByRole('status')).toHaveTextContent('Click empty square 1');
        state = applyAction(state, {
            type: 'start',
            stage: 1
        }) as typeof state;
        view.rerender(<BattlePanel {...props} state={state} />);
        fireEvent.click(screen.getByRole('button', { name: 'Army slot 1: Militia' }));
        expect(screen.getByRole('region', { name: 'Army slot 1 details' })).toHaveTextContent('Finish or retreat');
        expect(screen.queryByRole('button', { name: 'Empty this slot' })).not.toBeInTheDocument();
        expect(screen.getByText(/90s left/)).toBeInTheDocument();
    });
    it('shows live unit counts and spawn progress on the battlefield without the old explanation', () => {
        let state = applyAction(ready(), {
            type: 'start',
            stage: 1
        });
        for (let i = 0; i < 36; i++) {
            state = applyAction(state, { type: 'tick' });
        }

        const props = {
            act: vi.fn(async () => true),
            unavailable: false,
            onLearn: vi.fn()
        };
        const view = render(<BattlePanel {...props} state={state} />);
        const field = screen.getByRole('group', { name: 'Battlefield' });
        expect(within(field).getByRole('group', { name: /Militia: 0 on field/ })).toBeInTheDocument();
        expect(within(field).getByRole('progressbar', { name: 'Militia spawn progress' })).toHaveAttribute('aria-valuenow', '50');
        expect(within(field).getByRole('group', { name: 'Unit spawns' }).querySelector('img')).toHaveAttribute('src', '/assets/units/militia-v2/portrait.png');
        expect(within(field).getByLabelText('Slot 2: Empty')).toBeInTheDocument();
        expect(within(field).getByRole('button', { name: 'Retreat' })).toBeInTheDocument();
        expect(screen.queryByText('Automatic battle')).not.toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        for (let i = 0; i < 36; i++) {
            state = applyAction(state, { type: 'tick' });
        }

        view.rerender(<BattlePanel {...props} state={state} />);
        expect(within(field).getByRole('group', { name: /Militia: 1 on field/ })).toBeInTheDocument();
        expect(within(field).getByRole('progressbar', { name: 'Militia spawn progress' })).toHaveAttribute('aria-valuenow', '0');
        view.rerender(<BattlePanel {...props} state={state} unavailable />);
        expect(within(field).getByRole('status')).toHaveTextContent('Reconnecting');
        expect(within(field).getByRole('progressbar', { name: 'Militia spawn progress' }).querySelector('.battle-spawn-ring')).toBeNull();
    });

    it('opens with Battle first, an idle battlefield, and a start overlay inside it', async () => {
        const act = vi.fn(async () => true);
        render(<BattlePanel state={ready()} act={act} unavailable={false} onLearn={vi.fn()} />);
        const panel = screen.getByLabelText('Battle management');
        expect(panel.firstElementChild).toBe(screen.getByRole('region', { name: 'Battle' }));
        const start = screen.getByRole('button', { name: 'Start battle' });
        const field = screen.getByRole('group', { name: 'Battlefield' });
        expect(field).toContainElement(start);
        expect(within(field).getByRole('dialog', { name: 'Ready for battle?' })).toContainElement(start);
        expect(within(field).getByRole('progressbar', { name: 'Your Castle' })).toHaveAttribute('aria-valuenow', '240');
        expect(screen.getAllByRole('button', { name: /Army slot/ })).toHaveLength(5);
        expect(screen.queryByText(/supply|tug-of-war|Battlefront/i)).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Castle management')).not.toBeInTheDocument();
        expect(act).not.toHaveBeenCalled();
        fireEvent.click(start);
        await waitFor(() => expect(act).toHaveBeenCalledWith({
            type: 'start',
            stage: 1
        }));
    });

    it('offers a stopping point and opens 2-1 after crediting the finale automatically', async () => {
        let state = applyAction({
            ...ready(),
            cleared: 9
        }, {
            type: 'start',
            stage: 10
        });
    state.battle!.enemyHp = 0;
    state = applyAction(state, { type: 'tick' });
    const act = vi.fn(async () => true);
    const finish = vi.fn();
    render(<BattlePanel state={state} act={act} unavailable={false} onLearn={vi.fn()} onFinishSession={finish} />);
    const chapter = within(screen.getByRole('dialog', { name: 'Chapter 1 complete!' }));
    expect(chapter.getByText('10 territories conquered · 100 daily Gold')).toBeVisible();
    expect(chapter.getByText('+150 Gold earned')).toBeVisible();
    expect(chapter.queryByRole('button', { name: 'Collect' })).not.toBeInTheDocument();
    fireEvent.click(chapter.getByRole('button', { name: 'Finish session' }));
    expect(finish).toHaveBeenCalledOnce();
    expect(act).not.toHaveBeenCalled();
    const next = chapter.getByRole('button', { name: 'Start stage 2-1' });
    fireEvent.click(next);
    await waitFor(() => expect(act).toHaveBeenCalledWith({
        type: 'start',
        stage: 11
    }));
    });

    it.each(['recruit', 'equip'] as const)('prioritizes %s advice when the saved defeat has reordered stat keys', action => {
        const state = applyAction(ready(), {
            type: 'start',
            stage: 1
        });
        state.battle!.result = 'defeat';
        const unit = state.battle!.config.slots[0]!;
        state.battle!.config.slots[0] = Object.fromEntries(Object.entries(unit).reverse()) as typeof unit;
        if (action === 'recruit') {
            state.units = { militia: state.units.militia };
        }

        const advice = battleImprovement(state);
        expect(advice.label).toBe(action === 'recruit' ? 'Recruit reinforcements' : 'Fill 4 empty slots');
        const improve = vi.fn();
        render(<BattlePanel state={state} act={vi.fn()} unavailable={false} onLearn={vi.fn()} coach={{
            ...advice,
            improve
        }} />);
        const result = within(screen.getByRole('dialog', { name: 'Defeat' }));
        const firstAction = result.getAllByRole('button')[0];
        expect(firstAction).toHaveAccessibleName(advice.label);
        fireEvent.click(firstAction);
        expect(improve).toHaveBeenCalledOnce();
    });

    it.each(['defeat', 'draw'] as const)('retries the same unbeaten stage after %s and reload', async result => {
        const state = applyAction({
            ...ready(),
            cleared: 10
        }, {
            type: 'start',
            stage: 11
        });
    state.battle!.result = result;
    const act = vi.fn(async () => true);
    const props = {
        state,
        act,
        unavailable: false,
        onLearn: vi.fn()
    };
    const swarm = render(<BattlePanel {...props} />);
    swarm.unmount();
    render(<BattlePanel {...props} />);
    expect(act).not.toHaveBeenCalled();
    const battle = screen.getByRole('region', { name: 'Battle' });
    const retry = within(battle).getByRole('button', { name: 'Retry' });
    expect(within(battle).getByRole('dialog')).toContainElement(retry);
    expect(within(battle).getByRole('group', { name: 'Battlefield' })).toContainElement(retry);
    fireEvent.click(retry);
    await waitFor(() => expect(act).toHaveBeenCalledWith({
        type: 'start',
        stage: 11
    }));
    });
});
