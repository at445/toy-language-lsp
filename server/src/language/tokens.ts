import { SourceRange } from './ast';

export enum TokenKind {
	EOF = 'EOF',
	Identifier = 'Identifier',
	Integer = 'Integer',
	Type = 'Type',
	Keyword = 'Keyword',
	Boolean = 'Boolean',
	Operator = 'Operator',
	Punctuation = 'Punctuation',
}

export interface Token {
	kind: TokenKind;
	lexeme: string;
	range: SourceRange;
}

export const KEYWORDS = new Set([
	'if',
	'else',
	'while',
	'return',
	'true',
	'false',
]);

export const TYPES = new Set(['int', 'void', 'bool']);

export const PUNCTUATION = new Set([
	'(',
	')',
	'{',
	'}',
	'[',
	']',
	',',
	';',
]);

export const OPERATORS = [
	'==',
	'!=',
	'<=',
	'>=',
	'&&',
	'||',
	'<',
	'>',
	'+',
	'-',
	'*',
	'/',
	'=',
	'!',
];
