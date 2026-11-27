export const BASIC_CONCEPT_RULE = `Each concept teaches one claim or relationship the learner can use to make one inference. Split independent claims into separate concepts, even when a textbook groups them under one heading. Add an edge only when the parent needs the child to explain or use its claim. Supply incidental facts in the example question. A leaf must be understandable using everyday experience and the facts given in its example. Stop at familiar ideas such as counting, comparison, cause and effect, and physical objects.`;

/* novel angles
export const ANGLES = [
    'First principles — explain from fundamental rules',
    'Counterintuitive mechanism — why reality differs from intuition',
    'Micro to macro — how lower-level behavior produces emergence',
    'Paradox — reconcile apparently conflicting facts',
    'Historical discovery — how evidence changed our understanding',
    'Boundary or failure case — where a model stops working and why',
    'Counterfactual — predict what changes under a different assumption',
    'Real-world design — apply an idea to solve a concrete problem',
];
*/

export const ANGLES = [
    'Focus on a surprising or counter-intuitive mechanism that challenges everyday assumptions.',
    'Focus on a deep underlying first principle or rigorous mathematical derivation.',
    'Focus on how microscopic molecular/atomic or foundational principles govern macroscopic observations.',
    'Focus on a pivotal historical discovery or thought experiment.',
    'Focus on a real-world technological or natural phenomenon explained by fundamental laws.',
    'Focus on resolving a classic paradox or widespread conceptual misconception in the field.'
];

export const randomItem = <T>(items: T[], random = Math.random): T => items[Math.min(Math.floor(random() * items.length), items.length - 1)];
