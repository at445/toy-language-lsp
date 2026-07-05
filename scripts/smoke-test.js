const fs = require('fs');
const path = require('path');
const { analyzeDocument } = require('../server/out/analysis/analyze');
const { findDefinitionRange } = require('../server/out/analysis/scope');
const { formatTensorType, effectiveTensorType } = require('../server/out/language/ast');
const { getTensorTypeAtOffset } = require('../server/out/analysis/diagnostics');

const samplePath = path.join(__dirname, '..', 'examples', 'sample.toy');
const reshapePath = path.join(__dirname, '..', 'examples', 'reshape.toy');
const functionTypesPath = path.join(__dirname, '..', 'examples', 'function_types.toy');

const sample = fs.readFileSync(samplePath, 'utf8');
const reshape = fs.readFileSync(reshapePath, 'utf8');
const functionTypes = fs.readFileSync(functionTypesPath, 'utf8');

const sampleAnalysis = analyzeDocument(sample);
console.log('sample diagnostics:', sampleAnalysis.diagnostics.length);

const reshapeAnalysis = analyzeDocument(reshape);
console.log('reshape diagnostics:', reshapeAnalysis.diagnostics.length);

const fnAnalysis = analyzeDocument(functionTypes);
console.log('function_types diagnostics:', fnAnalysis.diagnostics.length);

const matTypeOffset = reshape.indexOf('<2, 3>');
const tensorType = getTensorTypeAtOffset(reshapeAnalysis.program, matTypeOffset + 1);
console.log('TensorType at <2, 3>:', formatTensorType(tensorType));

const staticFn = fnAnalysis.program.functions.find((fn) => fn.name === 'static_matmul');
console.log(
	'static_matmul param a:',
	formatTensorType(effectiveTensorType(staticFn.params[0].tensorType, staticFn.params[0].range))
);
console.log('static_matmul return:', formatTensorType(staticFn.returnType));

const dynamicFn = fnAnalysis.program.functions.find((fn) => fn.name === 'dynamic_batch');
console.log('dynamic_batch return:', formatTensorType(dynamicFn.returnType));

const inferFn = fnAnalysis.program.functions.find((fn) => fn.name === 'infer');
console.log(
	'infer param x default:',
	formatTensorType(effectiveTensorType(inferFn.params[0].tensorType, inferFn.params[0].range))
);

const definition = findDefinitionRange(reshapeAnalysis.program, reshape.indexOf('return mat') + 'return '.length, 'mat');
console.log('Definition of mat:', definition);

const badAnalysis = analyzeDocument('def main() { var x = unknown; }');
console.log('Bad file diagnostics:', badAnalysis.diagnostics.map((d) => d.message));

const duplicateParam = analyzeDocument('def main(a, a) { return a; }');
console.log('Duplicate param:', duplicateParam.diagnostics.map((d) => d.message));
