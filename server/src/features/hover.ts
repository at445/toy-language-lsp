import { Hover, MarkupContent, Position } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import {
	Program,
	describeTensorType,
	effectiveTensorType,
	formatTensorType,
} from '../language/ast';
import { getTensorTypeAtOffset } from '../analysis/diagnostics';
import {
	findFunctionAtOffset,
	findParameterAtOffset,
	findReturnTypeAtOffset,
	findVarDeclAtOffset,
} from '../analysis/scope';

export function findHover(
	document: TextDocument,
	program: Program,
	position: Position
): Hover | null {
	const offset = document.offsetAt(position);
	const tensorType = getTensorTypeAtOffset(program, offset);
	if (tensorType) {
		return markdownHover(`**TensorType** \`${formatTensorType(tensorType)}\``);
	}

	const fn = findFunctionAtOffset(program, offset);
	if (fn && offset >= fn.nameRange.start && offset <= fn.nameRange.end) {
		const params = fn.params
			.map((param) => {
				const type = effectiveTensorType(param.tensorType, param.range);
				return `\`${param.name}: ${formatTensorType(type)}\``;
			})
			.join(', ');
		const ret = fn.returnType
			? formatTensorType(fn.returnType)
			: 'inferred';
		return markdownHover(`**def ${fn.name}**(${params || ''}) -> \`${ret}\``);
	}

	const param = findParameterAtOffset(program, offset);
	if (param) {
		return markdownHover(
			`**param ${param.name}** → ${describeTensorType(param.tensorType, param.range)}`
		);
	}

	const returnType = findReturnTypeAtOffset(program, offset);
	if (returnType) {
		return markdownHover(`**return type** → ${describeTensorType(returnType, returnType.range)}`);
	}

	const varDecl = findVarDeclAtOffset(program, offset);
	if (varDecl?.tensorType) {
		return markdownHover(
			`**var ${varDecl.name}** → ${describeTensorType(varDecl.tensorType, varDecl.tensorType.range)}`
		);
	}

	if (varDecl) {
		return markdownHover(`**var ${varDecl.name}** → \`${formatTensorType(undefined, varDecl.range)}\` (inferred)`);
	}

	return null;
}

function markdownHover(value: string): Hover {
	return {
		contents: {
			kind: 'markdown',
			value,
		} satisfies MarkupContent,
	};
}
