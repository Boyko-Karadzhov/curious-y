import { lifeReasoning, type ReasoningAnswers, type ReasoningSample } from './demoReasoningQuestions';
import { demoBossAnswers, demoConceptQuestions } from './demoConceptQuestions';
import type { Question } from '../../types';
import { createDefaultReasoningTrack } from '../concepts/mastery';
import { saveUserConcepts } from '../../services/database';
import { demoGeneration, demoJourney } from './demoLearning';
import { DIMENSIONS, nodeAvailable, proficient, targetKey, type Dimension, type JourneyTarget } from '../../../supabase/functions/_shared/journey';
import { REASONING_COMPLEXITY_INFO, type ReasoningComplexity } from '../../../supabase/functions/_shared/reasoning';

type Lesson = [firstQuestion: string, secondQuestion: string, ...answers: ReasoningAnswers];
// Two independently worded situations per dimension. Correct options are shuffled.
const life: Record<string, Partial<Record<Dimension | 'boss', Lesson>>> = {
    'food-fuel': {
        intuition: ['Cells need energy and materials to work, and meals supply both. Why can missing meals for a long time make it harder for the body to work?', 'A full stomach empties after a meal, but the body can still use what it ate. Why does food matter beyond filling the stomach?', 'Food supplies energy and building materials that cells can use.', 'Meals make cells create energy from nothing.', 'Cells can use food only while it is being chewed.', 'Food helps solely by keeping the stomach full.'],
        mechanism: ['Your muscles use energy when you walk, and a sandwich contains chemical energy. Why can eating it support walking?', 'Skin cells use energy to repair a scratch, and an earlier meal supplied chemical energy. Why can that meal support the repair?', 'Cells can transfer chemical energy from food into processes they perform.', 'The food must physically push the muscles or skin.', 'Energy can only be used in the stomach.', 'Food turns into energy without any material remaining.'],
        boundaries: ['Cells require energy to work. If all accessible fuel runs out, energy-requiring processes eventually stop. Why can\'t they keep going?', 'An animal has no usable energy source left, yet growth and movement both require energy. Why can\'t it keep growing and moving?', 'Energy-requiring processes could not continue indefinitely.', 'Its cells would create unlimited energy on demand.', 'Only hunger would change; cells would work normally forever.', 'It would need less energy simply because less was available.'],
        application: ['A seed contains stored material and grows in darkness before it has leaves. Why can it grow before it can use light?', 'An animal is active between meals. It saved some of the fuel from earlier meals. Why doesn\'t it need to eat constantly to move?', 'Chemical energy in stored materials can support activity.', 'Darkness itself supplies the missing energy.', 'Living things do not need an energy source between meals.', 'Movement creates all of the energy needed to keep moving.'],
    },
    cells: {
        intuition: ['Under a microscope, skin contains many tiny units bounded by membranes. Each unit takes in materials and carries out its own work. Why is skin living tissue?', 'Muscle tissue is made of tiny units that use energy and do work. Why is the tissue able to do work as a whole?', 'It contains cells, the tiny units that carry out living processes.', 'Each tiny unit contains a whole miniature body.', 'Empty spaces do all the work in the tissue.', 'The units are just food particles that supply energy.'],
        mechanism: ['A cell uses supplies and produces waste as it works. Why does it need to exchange materials with its surroundings?', 'A cell has a boundary, uses raw materials, and produces waste. Why must that boundary let some materials pass?', 'Cells need supplies and must release some waste products.', 'A cell can make all necessary matter from nothing.', 'Cell boundaries have no role in controlling exchange.', 'Every substance must pass through at exactly the same rate.'],
        application: ['Skin cells protect the body and muscle cells contract. Both carry out work that takes energy. Why can their needs be similar despite their different roles?', 'Two living cells have different shapes and perform different jobs. Both take in materials and use energy. Why can both still be cells?', 'Cells can share basic needs while having different specialized jobs.', 'Every cell must look identical to be alive.', 'Only cells that move can need energy.', 'A different appearance means one cannot be a cell.'],
        evidence: ['A thin slice of tissue looks smooth to the eye. Under a microscope it shows many bounded units. Why does this support the claim that tissue is made of small units?', 'A microscope reveals many compartments in a thin piece of plant tissue. Why is this stronger evidence of small units than the tissue\'s color?', 'The microscope reveals separate structures too small to see unaided.', 'A smooth surface cannot contain any internal divisions.', 'The size of an entire plant reveals how its tissue is organized.', 'Tissue color shows how many units it contains.'],
    },
    stores: {
        intuition: ['A person eats breakfast and is active hours later without eating again. The body can save some of what it gets from food. Why is fuel still available later?', 'The body has more fuel available right after eating than it uses immediately. Why is saving some useful?', 'Stored fuel can be released when food is not arriving.', 'Stored fuel creates more energy every time it is used.', 'Cells stop needing energy between meals.', 'The stomach must contain a fresh meal at every moment.'],
        mechanism: ['Over an hour, more fuel enters a tank than leaves it. The tank finishes the hour fuller. Why does the amount increase?', 'A tank gains 8 units and loses 3. It ends up with 5 more units than it had before. Why does the store grow?', 'The store grows because inflow exceeds outflow.', 'The store shrinks because some fuel leaves.', 'The store stays fixed regardless of the flows.', 'The store grows only if absolutely nothing leaves.'],
        precision: ['A fuel store starts with 10 units. Four enter and six leave, so eight remain. Why does it end two units below its starting amount?', 'A store starts with 12 units, receives three, and supplies seven. It ends with eight. Why is the total four lower?', 'More fuel leaves than enters, so the difference comes out of the starting store.', 'The starting store shrinks by everything that leaves, regardless of what enters.', 'The incoming fuel replaces all of the outgoing fuel.', 'The starting amount determines the final amount regardless of any flows.'],
        boundaries: ['A tank supplies fuel every hour but receives none. It eventually runs dry. Why can\'t it keep supplying fuel?', 'A reserve holds a fixed amount and is used without being refilled. Why can it support use for only a limited time?', 'The reserve decreases and cannot supply fuel indefinitely.', 'The reserve grows because it is being useful.', 'The reserve creates replacement fuel automatically.', 'A finite store becomes unlimited once inflow stops.'],
    },
    feedback: {
        intuition: ['A room cools, and its heater turns on and warms it. Why is this negative feedback, where a response counteracts a change?', 'A tank level drops, and a valve adds water to raise it. Why does this response stabilize the level?', 'A response opposes the original change.', 'A response always makes the original change larger.', 'The system acts without responding to conditions.', 'The word negative means the response is harmful.'],
        mechanism: ['A heater starts when a room is cold and stops when it reaches its target. Why does checking the temperature help?', 'A fuel controller changes its response as the fuel level rises or falls. Why does it need information about the fuel level?', 'Information about the condition lets the response change when needed.', 'Measuring a condition creates all the energy the system uses.', 'A fixed response would always match every possible condition.', 'Once a response starts, it should continue forever.'],
        alternatives: ['A room cools, and a controller responds by reducing the heat. The room cools even faster. Why does this response worsen the original change?', 'A tank level falls, and a controller responds by draining more water. Why does that make the original drop larger?', 'The response reinforces the change instead of opposing it.', 'Any automatic response must restore the original condition.', 'Feedback can never make a change larger.', 'The response must be stabilizing because a controller caused it.'],
        evidence: ['At the same time of day, a heater switches on in a cold room and stays off in a warm one. Why does this point to temperature control?', 'A controller opens a valve only after researchers lower the tank level and leave other conditions unchanged. Why does this suggest it responds to the level?', 'The response changes when the condition changes while other factors stay fixed.', 'One observation under unchanged conditions shows what controls the response.', 'Having a sensor guarantees that the measured condition controls the response.', 'The physical appearance of the controller determines how it responds.'],
    },
    boss: { boss: ['Cells need energy all day, even when you go hours without eating. The body can store fuel and respond to changing levels. Why can cells keep getting fuel between meals?', 'After a meal, the body has spare fuel. Hours later, cells are still using energy without another meal. Why does that supply last beyond the meal?', 'Stores release fuel for cells, with feedback helping coordinate supply as conditions change.', 'Cells stop using energy as soon as the stomach becomes empty.', 'Feedback creates energy from nothing, so stores are unnecessary.', 'A store releases the same amount forever regardless of its contents or the body’s conditions.'] },
};


Object.assign(life['food-fuel'], {
    precision: ['Food has mass and contains chemical energy. During digestion and later reactions, cells receive energy from it. Why can food supply energy without losing all its matter?', 'Two foods have equal mass but different chemical makeup. A body may get different amounts of energy from them. Why can equal masses supply different amounts?', 'Energy can be transferred as the material in food changes chemically.', 'Food is made only of energy and contains no matter.', 'Energy appears from nothing whenever food is eaten.', 'The weight of food determines exactly how much energy it supplies.'],
    alternatives: ['Humans eat meals, while plants can use light to make sugars. Both need a source of energy. Why isn\'t eating meals a requirement for all living things?', 'Some organisms lack a stomach and still obtain energy from their environment. Why can they get by without a stomach?', 'Living things can obtain energy in different ways.', 'Every source of energy has to be swallowed.', 'Organisms without stomachs never need energy.', 'Plants make energy from nothing.'],
    evidence: ['Two setups differ only in whether a stored material can be used, and energy transfer is greater when it can. Why does this support a role for the stored material?', 'A controlled comparison finds that cells transfer less energy when they cannot use a particular stored material. Why does this help identify a fuel?', 'Changing access to that material alone changes energy transfer.', 'The material\'s appearance determines whether it provides energy.', 'Control of other conditions makes the material irrelevant.', 'Any movement is proof that every stored material supplies energy.'],
});
Object.assign(life.cells, {
    precision: ['A cell and a dust grain can both be tiny. Only the cell has a membrane enclosing material that carries out living processes. Why does size alone fail to distinguish them?', 'Droplets and cells can both have a visible edge. A cell\'s membrane encloses working parts that carry out living processes. Why isn\'t an edge enough to identify a cell?', 'A cell is a membrane-bounded unit containing the machinery for living processes.', 'Any small grain of dust is necessarily a cell.', 'A cell is a whole organ regardless of its internal structure.', 'A cell is an empty space containing no materials.'],
    boundaries: ['A cell uses up supplies and produces waste while working. Cut off all exchange, and it eventually stops working. Why can\'t it keep going?', 'A living cell has only a finite supply of materials inside, and its work consumes them. Why does it need to exchange materials to keep working?', 'Limited supplies run down and waste can build up.', 'Cell boundaries create unlimited supplies.', 'Only large organs need any supplies.', 'Cells never store materials in the first place.'],
    alternatives: ['A single-celled organism brings in supplies, uses energy, and reproduces. Why can it live without having many different cells?', 'A bacterium is one cell, yet that cell carries out the processes it needs to live. Why doesn\'t it need the many cells a human body has?', 'Some organisms consist of one cell; others consist of many.', 'Every living organism must contain millions of cells.', 'A one-celled organism has no need for materials.', 'Having many cells means no individual cell has a boundary.'],
});
Object.assign(life.stores, {
    application: ['Rain fills a barrel during a storm, and the barrel later waters a garden on a dry day. Why is water available when it isn\'t raining?', 'A lamp runs on a battery that was charged earlier and is now disconnected from its charger. Why can it run without being charged at the same time?', 'Storage separates the time of supply from the time of use.', 'Storage guarantees an unlimited supply regardless of use.', 'A store creates its entire supply from nothing.', 'Having a store means nothing can ever leave it.'],
    alternatives: ['A rain barrel fills only during storms but can water plants between them. Why can storage work without a steady inflow?', 'A reservoir receives water only at intervals but supplies water during a dry spell. Why can it supply water when none is coming in?', 'Stored contents can cover use during gaps between refills.', 'Stores require identical inflow at every moment.', 'A store empties as soon as inflow stops.', 'Any finite reserve lasts indefinitely if the inflow is irregular.'],
    evidence: ['A reserve holds less fuel after exercise without a meal, and the fuel it lost was used by cells. Why does that support the idea that the body drew on the reserve?', 'Before and after a period without food, researchers measure a reserve and see material from it being used. Why do these observations support a role for the reserve?', 'The reserve changes while its material is put to use, linking the store to activity.', 'The time since the previous meal reveals which reserve supplied fuel.', 'Giving a reserve a name shows that its contents are being used.', 'Any change in body temperature identifies where the fuel came from.'],
});
Object.assign(life.feedback, {
    precision: ['A tank\'s target is 10 liters and it holds 7 liters. It is 3 liters short. Why is the shortfall 3 liters?', 'A room is at 17 degrees against a target of 20 degrees. Why is the gap 3 degrees?', 'The shortfall is the target minus the current value.', 'The shortfall equals the current value.', 'The controller removes the gap simply by measuring it.', 'The shortfall equals the target regardless of the current value.'],
    boundaries: ['A room loses heat faster than its heater can supply it at full power. The temperature keeps falling. Why can\'t the controller keep the room warm?', 'Water drains faster than a valve can add it, even fully open. The level falls although the sensor works. Why can\'t the controller restore it?', 'The correction cannot exceed the physical capacity of the heater or valve.', 'Measuring the error removes any limit on the response.', 'The controller can supply unlimited heat or water.', 'The sensor must read low whenever the controller is working.'],
    application: ['A toilet tank fills until a float rises to its target, then the valve closes. Why does the tank stop filling at that level?', 'A thermostat measures a room\'s temperature and cuts heat at its target. Why does the amount of heating change as the room warms?', 'Information about the condition changes the action that affects it.', 'Every automatic action always reinforces the original change.', 'The sensor creates the water or heat by itself.', 'The condition has no influence on the action.'],
});

type DemoNode = ReturnType<typeof demoJourney>['nodes'][number];

function lessonFromChallenge([stem, ...answers]: ReasoningSample): Lesson {
    return [stem, stem, ...answers];
}

function topicLesson(node: DemoNode): Lesson {
    const example = demoConceptQuestions[node.id];
    if (example) {
        return lessonFromChallenge(example);
    }

    const answers = demoBossAnswers[node.id];
    if (!answers) {
        throw new Error(`Missing demo question for ${node.id}.`);
    }

    return [node.title, node.title, ...answers];
}

function lessonFor(node: DemoNode, target: JourneyTarget, attempts: number, credited: string[]): {
    lesson: Lesson;
    sample?: Lesson
} {
    const reasoning = target.kind === 'reasoning' ? lifeReasoning[node.id] : undefined;
    const remaining = reasoning?.filter(item => !credited.includes(item[0]));
    const challenge = remaining?.[attempts % remaining.length] ?? reasoning?.[attempts % reasoning.length];
    const key = target.kind === 'dimension' ? target.dimension : target.kind === 'boss' ? 'boss' : undefined;
    const sample = challenge ? lessonFromChallenge(challenge) : node.topic === 'Life' && key ? life[node.id]?.[key] : undefined;
    return {
        lesson: sample ?? topicLesson(node),
        sample
    };
}

function shuffledOptions(): number[] {
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }

    return order;
}

async function saveDemoConcept(userId: string, node: DemoNode, journey: ReturnType<typeof demoJourney>) {
    const topic = node.topic;
    await saveUserConcepts(userId, [{
        canonicalName: node.title,
        definition: node.definition,
        aliases: [],
        topics: { [topic]: 1 },
        prerequisites: node.requires.map(r => journey.nodes.find(n => n.id === r.nodeId)!.title),
        mastery: 'unseen',
        reasoningTrack: createDefaultReasoningTrack(),
        isAtomic: false
    }]);
}

function knowledgeEntry(node: DemoNode, target: JourneyTarget, sample: Lesson | undefined, lesson: Lesson): string {
    if (node.id === 'feedback' && target.kind === 'dimension' && target.dimension === 'precision') {
        return 'A shortfall is the desired value minus the measured value, expressed in the same units. A correcting response can oppose that difference.';
    }

    if (node.id === 'stores' && target.kind === 'dimension' && target.dimension === 'precision') {
        return 'Final store = starting amount + inflow − outflow, with all amounts measured in the same units.';
    }

    return target.kind === 'dimension' ? sample ? lesson[2] : node.definition : '';
}

function targetLabel(target: JourneyTarget): string {
    if (target.kind === 'dimension') {
        return DIMENSIONS[target.dimension].label;
    }

    if (target.kind === 'reasoning') {
        return REASONING_COMPLEXITY_INFO[target.reasoningComplexity].name;
    }

    return 'Boss question';
}

function targetReasoning(target: JourneyTarget): ReasoningComplexity {
    if (target.kind === 'reasoning') {
        return target.reasoningComplexity;
    }

    if (target.kind === 'boss') {
        return 'synthesis';
    }

    if (target.dimension === 'intuition') {
        return 'directInference';
    }

    if (target.dimension === 'mechanism') {
        return 'composition';
    }

    if (target.dimension === 'application') {
        return 'transfer';
    }

    if (['boundaries', 'alternatives'].includes(target.dimension)) {
        return 'counterfactual';
    }

    if (target.dimension === 'precision') {
        return 'derivation';
    }

    return 'discrimination';
}

function demoQuestion(userId: string, node: DemoNode, journey: ReturnType<typeof demoJourney>, target: JourneyTarget,
    attempts: number, lesson: Lesson, sample: Lesson | undefined, order: number[]): Question {
    const topic = node.topic;
    const explanation = `${lesson[2]} ${node.definition}`;
    const rawOptions = lesson.slice(2);
    return {
        id: crypto.randomUUID(),
        topic,
        topicWeights: { [topic]: 1 },
        concept: node.title,
        graphNodeId: node.id,
        ...(target.kind === 'dimension' ? { graphDimension: target.dimension } : {}),
        questionText: lesson[attempts % 2],
        options: order.map(i => rawOptions[i]),
        correctIndex: order.indexOf(0),
        explanation,
        ...(target.kind === 'dimension' ? { knowledgeEntry: knowledgeEntry(node, target, sample, lesson) } : {}),
        optionFeedback: order.map(i => i === 0 ? 'That explanation fits the relationship being tested.' : `Consider what this choice assumes. ${lesson[2]}`),
        angle: targetLabel(target),
        isBossQuestion: node.kind === 'boss',
        prerequisitesMet: true,
        requiredConcepts: node.requires.map(r => journey.nodes.find(n => n.id === r.nodeId)!.title),
        reasoningComplexity: targetReasoning(target),
        suggestedQuestions: [`Can you give another example of ${node.title.toLowerCase()}?`, 'What is a common misconception about this idea?'],
        demoGeneration: demoGeneration(userId),
    };
}

export async function generateDemoJourneyQuestion(userId: string, topic: string, target: JourneyTarget): Promise<Question> {
    const journey = demoJourney(userId, topic);
    const node = journey.nodes.find(item => item.id === target.nodeId);
    const valid = node?.kind === 'boss' ? target.kind === 'boss'
        : target.kind === 'dimension' || target.kind === 'reasoning' && proficient(node!, journey.progress[node!.id]);
    if (!node || !nodeAvailable(node, journey.nodes, journey.progress) || !valid) {
        throw new Error('Choose a revealed concept on your map.');
    }

    const key = targetKey(target);
    const attempts = journey.progress[node.id]?.[key]?.attempts ?? 0;
    const credited = journey.progress[node.id]?.[key]?.creditedQuestions ?? [];
    const { lesson, sample } = lessonFor(node, target, attempts, credited);
    const order = shuffledOptions();
    await saveDemoConcept(userId, node, journey);
    return demoQuestion(userId, node, journey, target, attempts, lesson, sample, order);
}
