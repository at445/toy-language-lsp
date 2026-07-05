import { SourceRange } from './ast';

export enum TokenKind {
	EOF = 'EOF',
	Identifier = 'Identifier',
	Number = 'Number',
	Keyword = 'Keyword',
	Operator = 'Operator',
	Punctuation = 'Punctuation',
}

export interface Token {
	kind: TokenKind;
	lexeme: string;
	range: SourceRange;
}

export const KEYWORDS = new Set(['def', 'var', 'return']);

export const PUNCTUATION = new Set([
	'(',
	')',
	'{',
	'}',
	'[',
	']',
	',',
	';',
	'<',
	'>',
	'?',
]);

export const OPERATORS = ['->', '@', '+', '-', '*', '/', '='];

export const BUILTIN_CALLS = new Set(['print', 'transpose']);
