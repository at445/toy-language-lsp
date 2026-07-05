import { SourceRange } from './ast';
import { KEYWORDS, OPERATORS, PUNCTUATION, Token, TokenKind, TYPES } from './tokens';

export interface LexError {
	message: string;
	range: SourceRange;
}

export interface LexResult {
	tokens: Token[];
	errors: LexError[];
}

export function lex(source: string): LexResult {
	const tokens: Token[] = [];
	const errors: LexError[] = [];
	let index = 0;

	while (index < source.length) {
		const ch = source[index];

		if (ch === ' ' || ch === '\t' || ch === '\r') {
			index++;
			continue;
		}

		if (ch === '\n') {
			index++;
			continue;
		}

		if (ch === '/' && source[index + 1] === '/') {
			const start = index;
			index += 2;
			while (index < source.length && source[index] !== '\n') {
				index++;
			}
			continue;
		}

		const matchedOperator = OPERATORS.find((op) => source.startsWith(op, index));
		if (matchedOperator) {
			tokens.push(makeToken(TokenKind.Operator, matchedOperator, index, index + matchedOperator.length));
			index += matchedOperator.length;
			continue;
		}

		if (PUNCTUATION.has(ch)) {
			tokens.push(makeToken(TokenKind.Punctuation, ch, index, index + 1));
			index++;
			continue;
		}

		if (isDigit(ch)) {
			const start = index;
			while (index < source.length && isDigit(source[index])) {
				index++;
			}
			const lexeme = source.slice(start, index);
			tokens.push(makeToken(TokenKind.Integer, lexeme, start, index));
			continue;
		}

		if (isIdentifierStart(ch)) {
			const start = index;
			while (index < source.length && isIdentifierPart(source[index])) {
				index++;
			}
			const lexeme = source.slice(start, index);
			if (TYPES.has(lexeme)) {
				tokens.push(makeToken(TokenKind.Type, lexeme, start, index));
			} else if (lexeme === 'true' || lexeme === 'false') {
				tokens.push(makeToken(TokenKind.Boolean, lexeme, start, index));
			} else if (KEYWORDS.has(lexeme)) {
				tokens.push(makeToken(TokenKind.Keyword, lexeme, start, index));
			} else {
				tokens.push(makeToken(TokenKind.Identifier, lexeme, start, index));
			}
			continue;
		}

		errors.push({
			message: `Unexpected character '${ch}'`,
			range: { start: index, end: index + 1 },
		});
		index++;
	}

	tokens.push(makeToken(TokenKind.EOF, '', source.length, source.length));
	return { tokens, errors };
}

function makeToken(kind: TokenKind, lexeme: string, start: number, end: number): Token {
	return {
		kind,
		lexeme,
		range: { start, end },
	};
}

function isDigit(ch: string): boolean {
	return ch >= '0' && ch <= '9';
}

function isIdentifierStart(ch: string): boolean {
	return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isIdentifierPart(ch: string): boolean {
	return isIdentifierStart(ch) || isDigit(ch);
}
