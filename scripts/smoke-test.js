const fs = require('fs');
const path = require('path');
const { analyzeDocument } = require('../server/out/analysis/analyze');
const { findDefinitionRange } = require('../server/out/analysis/scope');

const samplePath = path.join(__dirname, '..', 'examples', 'sample.toy');
const text = fs.readFileSync(samplePath, 'utf8');
const analysis = analyzeDocument(text);

console.log('Diagnostics:', analysis.diagnostics.length);
for (const diagnostic of analysis.diagnostics) {
  console.log(`  - ${diagnostic.message}`);
}

const factorialRef = text.indexOf('factorial(5)');
const definition = findDefinitionRange(analysis.program, factorialRef, 'factorial');
console.log('Definition at factorial(5):', definition);

const nRef = text.indexOf('n <= 1');
const nDefinition = findDefinitionRange(analysis.program, nRef, 'n');
console.log('Definition at n <= 1:', nDefinition);

const badAnalysis = analyzeDocument('void bad() { int x = unknown; }');
console.log('Bad file diagnostics:', badAnalysis.diagnostics.map((d) => d.message));
