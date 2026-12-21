import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { callGemini } from '../../supabase/functions/learning/gemini';

describe('Server Gemini requests', () => {
    const fetchMock = vi.fn();
    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => {
        vi.unstubAllGlobals(); vi.restoreAllMocks();
    });

    it('uses Flash-Lite for connection tests and structured questions', async () => {
        fetchMock.mockImplementation(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] })));
        await expect(callGemini('test-key', 'Reply with exactly: OK')).resolves.toBe('OK');
        const schema = {
            type: 'OBJECT',
            properties: { question: { type: 'STRING' } }
        };
        await callGemini('test-key', 'Create a question', schema);
        for (const [url, request] of fetchMock.mock.calls) {
            expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent');
            expect(request.headers['x-goog-api-key']).toBe('test-key');
        }

        expect(JSON.parse(fetchMock.mock.calls[1][1].body).generationConfig).toMatchObject({
            maxOutputTokens: 8192,
            responseMimeType: 'application/json',
            responseSchema: schema
        });
    });

    it.each([
        [404, 'configured Gemini model is unavailable'],
        [429, 'request limit or quota has been reached'],
        [503, 'temporarily unable'],
        [403, 'API key was rejected'],
        [400, 'could not process the learning request'],
    ])('explains Gemini HTTP %i without returning raw provider diagnostics', async (status, message) => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { message: 'Provider diagnostic' } }), { status }));
        await expect(callGemini('test-key', 'Hello')).rejects.toThrow(message);
    });

    it('uses the knowledge model with tuned thinking levels in one request', async () => {
        fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{}' }] } }] })));
        await expect(callGemini('test-key', 'Prepare a lesson', { type: 'OBJECT' }, true, 'knowledge')).resolves.toBe('{}');
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0][0]).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');
        expect(JSON.parse(fetchMock.mock.calls[0][1].body).generationConfig).toMatchObject({
            maxOutputTokens: 16384,
            thinkingConfig: { thinkingLevel: 'MEDIUM' }
        });

        fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{}' }] } }] })));
        await expect(callGemini('test-key', 'Write a question', { type: 'OBJECT' }, true, 'fast-knowledge')).resolves.toBe('{}');
        expect(fetchMock.mock.calls[1][0]).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent');
        expect(JSON.parse(fetchMock.mock.calls[1][1].body).generationConfig).toMatchObject({
            maxOutputTokens: 8192,
            thinkingConfig: { thinkingLevel: 'LOW' }
        });
    });

    it('reports a truncated response before parsing its incomplete JSON', async () => {
        fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
            candidates: [{
                finishReason: 'MAX_TOKENS',
                content: { parts: [{ text: '{"intuition":"unfinished' }] }
            }],
            usageMetadata: {
                thoughtsTokenCount: 7000,
                candidatesTokenCount: 1192
            }
        })));
        await expect(callGemini('test-key', 'Prepare a lesson', { type: 'OBJECT' }, true, 'knowledge'))
            .rejects.toThrow('stopped before finishing the learning material');
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    it('starts directly in JSON mode for a schema known to be unsupported', async () => {
        const schema = {
            type: 'OBJECT',
            properties: { dependencies: { type: 'ARRAY' } }
        };
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"dependencies":[]}' }] } }]})));
        await expect(callGemini('test-key', 'Create a dependency tree', schema, false)).resolves.toBe('{"dependencies":[]}');
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const request = JSON.parse(fetchMock.mock.calls[0][1].body);
        expect(request.generationConfig.responseMimeType).toBe('application/json');
        expect(request.generationConfig).not.toHaveProperty('responseSchema');
        expect(request.contents[0].parts[0].text).toContain(JSON.stringify(schema));
    });

    it.each(['API_KEY_INVALID', 'API_KEY_EXPIRED', 'API_KEY_SERVICE_BLOCKED'])('still identifies %s on HTTP 400 without retrying', async reason => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: {
            message: 'Authentication failure',
            details: [{
                '@type': 'type.googleapis.com/google.rpc.ErrorInfo',
                reason
            }],
        } }), { status: 400 }));
        await expect(callGemini('test-key', 'Create a question', { type: 'OBJECT' })).rejects.toThrow('API key was rejected');
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('does not retry unrelated invalid requests or suggest replacing their key', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { message: 'Invalid generationConfig.temperature' } }), { status: 400 }));
        await expect(callGemini('test-key', 'Create a question', { type: 'OBJECT' })).rejects.toThrow('learning service needs an update');
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('rejects an unsupported schema without a fallback request', async () => {
        fetchMock.mockImplementation(async () => new Response(JSON.stringify({ error: { message: 'Invalid response_schema' } }), { status: 400 }));
        await expect(callGemini('test-key', 'Create a question', { type: 'OBJECT' })).rejects.toThrow('could not process the learning request');
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('gives a recoverable error when Gemini exceeds the generation deadline', async () => {
        fetchMock.mockRejectedValue(new DOMException('Signal timed out.', 'TimeoutError'));
        await expect(callGemini('test-key', 'Create a question')).rejects.toThrow('progress is saved; please retry');
        expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    });

    it('redacts the supplied API key from provider diagnostics', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { message: 'Invalid API key test-key' } }), { status: 400 }));
        await expect(callGemini('test-key', 'Hello')).rejects.toThrow();
        expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('test-key');
    });
});
