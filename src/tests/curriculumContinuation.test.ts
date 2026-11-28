import { beforeEach, expect, it, vi } from 'vitest';
import { practiceJourney } from '../services/backend';
const invoke = vi.hoisted(() => vi.fn());
vi.mock('../lib/supabase', () => ({ supabase: { functions: { invoke } } }));
beforeEach(() => invoke.mockReset());

it('continues a randomly chosen topic and its reset generation until a question is ready', async () => {
    invoke.mockResolvedValueOnce({ data: {
        preparing: true,
        topic: 'Life',
        generation: 7
    } })
        .mockResolvedValueOnce({ data: {
            preparing: true,
            topic: 'Life',
            generation: 7
        } })
        .mockResolvedValueOnce({ data: { question: { id: 'ready' } } });
    await expect(practiceJourney()).resolves.toEqual({ id: 'ready' });
    expect(invoke).toHaveBeenNthCalledWith(2, 'learning', { body: {
        action: 'journey_practice',
        topic: 'Life',
        generation: 7
    } });
    expect(invoke).toHaveBeenCalledTimes(3);
});

it('stops continuation on a failed stage while keeping earlier generated graph state', async () => {
    invoke.mockResolvedValueOnce({ data: {
        preparing: true,
        topic: 'Physics',
        generation: 3
    } })
        .mockResolvedValueOnce({ data: { error: 'Progress was reset. Please start learning again.' } });
    await expect(practiceJourney('Physics')).rejects.toThrow('Progress was reset');
    expect(invoke).toHaveBeenCalledTimes(2);
});

it('asks the foundation reached by expansion without drawing another random concept', async () => {
    invoke.mockResolvedValueOnce({ data: {
        preparing: true,
        topic: 'Life',
        generation: 7,
        targetNodeId: 'foundation'
    } }).mockResolvedValueOnce({ data: { question: { id: 'ready' } } });
    await expect(practiceJourney('Life')).resolves.toEqual({ id: 'ready' });
    expect(invoke).toHaveBeenLastCalledWith('learning', { body: {
        action: 'journey_practice',
        topic: 'Life',
        generation: 7,
        targetNodeId: 'foundation'
    } });
});

it('reports the concept and waits out a concurrent generation before resuming the same target', async () => {
    vi.useFakeTimers();
    try {
        const progress = {
            stage: 'terms',
            topic: 'Life',
            terms: ['Energy stores']
        };
        invoke.mockResolvedValueOnce({ data: {
            preparing: true,
            topic: 'Life',
            generation: 4,
            targetNodeId: 'foundation',
            progress
        } }).mockResolvedValueOnce({ data: { error: 'Learning material is being generated. Please retry shortly.' } })
            .mockResolvedValueOnce({ data: { question: { id: 'ready' } } });
        const report = vi.fn();
        const question = practiceJourney('Life', {
            current: () => true,
            report
        });
        await vi.advanceTimersByTimeAsync(2000);
        await expect(question).resolves.toEqual({ id: 'ready' });
        expect(report).toHaveBeenCalledWith(progress);
        expect(report).toHaveBeenCalledWith({
            stage: 'waiting',
            topic: 'Life'
        });
        expect(invoke.mock.calls[2]).toEqual(invoke.mock.calls[1]);
    } finally {
        vi.useRealTimers();
    }
});
