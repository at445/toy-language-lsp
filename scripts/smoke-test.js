const fs = require('fs');
const path = require('path');
const { analyzeDocument } = require('../server/out/analysis/analyze');
const { findDefinitionRange } = require('../server/out/analysis/scope');
const { formatTensorType } = require('../server/out/language/ast');
const { getTensorTypeAtOffset } = require('../server/out/analysis/diagnostics');

const samplePath = path.join(__dirname, '..', 'examples', 'sample.toy');
const reshapePath = path.join(__dirname, '..', 'examples', 'reshape.toy');
const sample = fs.readFileSync(samplePath, 'utf8');
const reshape = fs.readFileSync(reshapePath, 'utf8');

const sampleAnalysis = analyzeDocument(sample);
console.log('sample diagnostics:', sampleAnalysis.diagnostics.length);

const reshapeAnalysis = analyzeDocument(reshape);
console.log('reshape diagnostics:', reshapeAnalysis.diagnostics.length);

const matTypeOffset = reshape.indexOf('<2, 3>');
const tensorType = getTensorTypeAtOffset(reshapeAnalysis.program, matTypeOffset + 1);
console.log('TensorType at <2, 3>:', formatTensorType(tensorType));

const factorialRef = sample.indexOf('b =');
const bInit = sample.indexOf('b');
const definition = findDefinitionRange(reshapeAnalysis.program, reshape.indexOf('return mat') + 'return '.length, 'mat');
console.log('Definition of mat:', definition);

const badAnalysis = analyzeDocument('def main() { var x = unknown; }');
console.log('Bad file diagnostics:', badAnalysis.diagnostics.map((d) => d.message));

const shapeMismatch = analyzeDocument('def main() { var x<2> = 1; }');
console.log('Explicit reshape annotation parses with diagnostics:', shapeMismatch.diagnostics.length);
