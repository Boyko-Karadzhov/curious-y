import { supabase } from '../lib/supabase';
import { ChatMessage, Question } from '../types';
import { GameState, LearningReward } from '../game/economy';
import { learningPayloadFailure, learningRequestFailure, missingGeminiKey } from './learningErrors';
import type { Action, KingdomSnapshot } from '../lib/kingdom/game';
import { parseGoal, type ProgressionGoal } from '../lib/kingdom/goals';
import type { JourneyView, JourneyTarget } from '../../supabase/functions/_shared/journey';
import type { QuestionPreparation } from '../../supabase/functions/_shared/questionPreparation';
import { prepareWithRetry } from './questionPreparation';

type LearningAction =
  | { action: 'knowledge_graph' }
  | {
      action: 'journey_practice';
      topic?: string;
      targetNodeId?: string;
      generation?: number
      prepareOnly?: true
  }
  | ({
      action: 'journey_question';
      daily?: true
      campaign?: true
  } & JourneyTarget)
  | { action: 'key_status' }
  | {
      action: 'save_key';
      apiKey: string
  }
  | { action: 'delete_key' }
  | {
      action: 'validate_key';
      apiKey?: string
  }
  | {
      action: 'answer';
      questionId: string;
      selectedIndex: number
  }
  | { action: 'pending_reward' }
  | {
      action: 'collect_reward';
      questionId: string
  }
  | {
      action: 'chat';
      questionId: string;
      message: string
  }
  | {
      action: 'delete_question';
      questionId: string
  }
  | {
      action: 'reset';
      generation: number
  }
  | { action: 'kingdom' }
  | { action: 'goal' }
  | {
      action: 'set_goal';
      goal: ProgressionGoal | null;
      revision: number
  }
  | {
      action: 'kingdom_command';
      command: Exclude<Action, { type: 'answer' }>;
      requestId: string;
      generation: number
  };

async function invokeLearning<T>(body: LearningAction): Promise<T> {
    const { data, error } = await supabase.functions.invoke('learning', {body,});
    if (error) {
        throw await learningRequestFailure(error);
    }

    if (data?.error) {
        throw learningPayloadFailure(String(data.error));
    }

    return data as T;
}

const requireGeminiKey = (apiKey: string) => {
    const key = apiKey.trim();
    if (!key) {
        throw missingGeminiKey();
    }

    return key;
};

export const getServerGeminiKeyStatus = async () => {
    const data = await invokeLearning<{ configured: boolean }>({ action: 'key_status' });
    return data.configured;
};

export const saveServerGeminiKey = async (apiKey: string) => {
    const data = await invokeLearning<{ configured: true }>(
        {
            action: 'save_key',
            apiKey: requireGeminiKey(apiKey)
        },
    );
    return data.configured;
};

export const deleteServerGeminiKey = async () => {
    const data = await invokeLearning<{ configured: false }>({ action: 'delete_key' });
    return data.configured;
};

export const testServerGeminiKey = async (apiKey?: string) => {
    await invokeLearning<{ ok: true }>(
        {
            action: 'validate_key',
            ...(apiKey?.trim() ? { apiKey: requireGeminiKey(apiKey) } : {})
        },
    );
    return {
        success: true,
        message: 'Gemini connection verified.'
    };
};

export interface AnswerResult {
  journey?: JourneyView;
  milestones?: string[];
  collected: boolean;
  question: Question;
  stats: GameState;
  reward: LearningReward;
  kingdom: KingdomSnapshot;
}

export const getKnowledgeGraph = async () =>
    (await invokeLearning<{ journey: JourneyView }>({ action: 'knowledge_graph' })).journey;
type PracticeReply = {
    question?: Question;
    preparing?: boolean;
    topic?: string;
    generation?: number;
    targetNodeId?: string;
    progress?: QuestionPreparation;
};

type PreparationOptions = {
    current: () => boolean;
    report: (preparation: QuestionPreparation) => void;
};

const preparationOptions: PreparationOptions = {
    current: () => true,
    report: () => {}
};

export async function practiceJourney(topic?: string, options = preparationOptions): Promise<Question> {
    let cursor: Omit<Extract<LearningAction, { action: 'journey_practice' }>, 'action'> = {
        topic,
        generation: undefined,
        targetNodeId: undefined
    };
    options.report({
        stage: 'tree',
        topic
    });
    for (let stage = 0; stage < 4; stage++) {
        const result = await prepareWithRetry(() => invokeLearning<PracticeReply>({
            action: 'journey_practice',
            ...cursor
        }), {
            ...options,
            topic: cursor.topic
        });
        if (result.question) {
            return result.question;
        }

        if (!result.preparing || !result.topic) {
            throw new Error('Could not prepare your next question. Please retry.');
        }

        if (options.current() && result.progress) {
            options.report(result.progress);
        }

        cursor = {
            topic: result.topic,
            generation: result.generation,
            targetNodeId: result.targetNodeId
        };
    }

    throw new Error('Your generated learning material is saved. Continue learning to resume preparation.');
}

export const prepareInitialTree = async (topic: string, current: () => boolean) =>
    prepareWithRetry(() => invokeLearning<{ prepared: true }>({
        action: 'journey_practice',
        topic,
        prepareOnly: true
    }),
    {
        current,
        topic,
        report: preparationOptions.report
    });

export const prefetchPracticeQuestion = (topic: string) => practiceJourney(topic, preparationOptions);

export const generateJourneyQuestion = async (target: JourneyTarget, options = preparationOptions) =>
    (await prepareWithRetry(() => invokeLearning<{ question: Question }>({
        action: 'journey_question',
        ...target
    }), options)).question;

export const submitServerAnswer = (questionId: string, selectedIndex: number) =>
    invokeLearning<AnswerResult>({
        action: 'answer',
        questionId,
        selectedIndex
    });

export const getServerPendingReward = async () =>
    (await invokeLearning<{ question: Question | null }>({ action: 'pending_reward' })).question;
export const collectServerReward = async (questionId: string) =>
    (await invokeLearning<{ kingdom: KingdomSnapshot & { reward: LearningReward } }>({
        action: 'collect_reward',
        questionId
    })).kingdom;

export const sendServerChatMessage = async (questionId: string, message: string) => {
    const data = await invokeLearning<{ message: ChatMessage }>({
        action: 'chat',
        questionId,
        message
    });
    return data.message;
};

export const deleteServerQuestion = (questionId: string) =>
    invokeLearning<{ ok: true }>({
        action: 'delete_question',
        questionId
    });

export const getServerKingdom = async () => (await invokeLearning<{ kingdom: KingdomSnapshot }>({ action: 'kingdom' })).kingdom;
export interface GoalSnapshot {
    goal: ProgressionGoal | null;
    revision: number
}
function goalSnapshot(data: GoalSnapshot): GoalSnapshot {
    if (!data || !Object.prototype.hasOwnProperty.call(data, 'goal') || !Number.isSafeInteger(data.revision) || data.revision < 0) {
        throw new Error('Could not read your saved goal. Please retry.');
    }

    // A removed target becomes an empty preference; it never supplies state or money.
    return {
        goal: parseGoal(data.goal),
        revision: data.revision
    };
}

export const getServerGoal = async () => goalSnapshot(await invokeLearning<GoalSnapshot>({ action: 'goal' }));
export const setServerGoal = async (goal: ProgressionGoal | null, revision: number) =>
    goalSnapshot(await invokeLearning<GoalSnapshot>({
        action: 'set_goal',
        goal,
        revision
    }));
export const commandServerKingdom = async (command: Exclude<Action, { type: 'answer' }>, generation: number, requestId: string) =>
    (await invokeLearning<{ kingdom: KingdomSnapshot }>({
        action: 'kingdom_command',
        command,
        generation,
        requestId
    })).kingdom;
export const resetServerProgress = async () => {
    const current = await getServerKingdom();
    return invokeLearning<{
        stats: GameState;
        kingdom: KingdomSnapshot
    }>({
        action: 'reset',
        generation: current.generation
    });
};
