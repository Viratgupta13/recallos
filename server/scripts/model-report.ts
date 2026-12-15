// Prints what the classical ML layer learned: the logistic-regression risk
// model's weights and held-out accuracy, plus a subject-mapping demo.
// Run: npm run model:report
import { riskModel, simulateReviews, evaluate, FEATURE_NAMES } from '../src/lib/riskModel.js';
import { classifySubject } from '../src/lib/nlp/subjects.js';

const model = riskModel();
console.log('Forgetting-risk model: logistic regression on 3,000 simulated reviews (seed 42)\n');
console.log('Weights (standardized features; + raises risk, - lowers it):');
FEATURE_NAMES.forEach((name, i) => console.log(`  ${name.padEnd(26)} ${model.weights[i] >= 0 ? '+' : ''}${model.weights[i].toFixed(3)}`));
console.log(`  ${'bias'.padEnd(26)} ${model.bias.toFixed(3)}`);

const ev = evaluate(model, simulateReviews(2000, 7));
console.log(`\nHeld-out simulated reviews (n=${ev.n}): accuracy ${(ev.accuracy * 100).toFixed(1)}%, AUC ${ev.auc.toFixed(3)}`);

console.log('\nSubject mapping (TF-IDF cosine vs subject profiles):');
for (const text of [
  'TCP three way handshake uses SYN and ACK',
  'Normalization to 3NF removes transitive dependencies',
  'Round robin scheduling with a time quantum',
  'My favourite food is pizza',
]) {
  const m = classifySubject(text);
  console.log(`  "${text}" -> ${m.subject ?? '(no confident subject)'}  [cos ${m.confidence.toFixed(3)}]`);
}
