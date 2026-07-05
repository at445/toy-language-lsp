import { Location, Position, Range } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { Program } from '../language/ast';
import { findIdentifierAtOffset } from '../analysis/diagnostics';
import { findDefinitionRange } from '../analysis/scope';

export function findDefinition(
	document: TextDocument,
	program: Program,
	position: Position
): Location | undefined {
	const offset = document.offsetAt(position);
	const identifier = findIdentifierAtOffset(document.getText(), offset);
	if (!identifier) {
		return undefined;
	}

	const definitionRange = findDefinitionRange(program, offset, identifier.name);
	if (!definitionRange) {
		return undefined;
	}

	return Location.create(
		document.uri,
		Range.create(
			document.positionAt(definitionRange.start),
			document.positionAt(definitionRange.end)
		)
	);
}
