import { Hover, MarkupContent, Position } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Program, formatTensorType } from '../language/ast';
import { getTensorTypeAtOffset } from '../analysis/diagnostics';
import { findVarDeclAtOffset } from '../analysis/scope';

export function findHover(
	document: TextDocument,
	program: Program,
	position: Position
): Hover | null {
	const offset = document.offsetAt(position);
	const tensorType = getTensorTypeAtOffset(program, offset);
	if (tensorType) {
		return {
			contents: {
				kind: 'markdown',
				value: `**TensorType** \`${formatTensorType(tensorType)}\``,
			} satisfies MarkupContent,
		};
	}

	const varDecl = findVarDeclAtOffset(program, offset);
	if (varDecl?.tensorType) {
		return {
			contents: {
				kind: 'markdown',
				value: `**var ${varDecl.name}** → \`${formatTensorType(varDecl.tensorType)}\``,
			} satisfies MarkupContent,
		};
	}

	return null;
}
