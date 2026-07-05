import {
	BinaryExpr,
	Block,
	Expression,
	FunctionDecl,
	NumberExpr,
	Parameter,
	Program,
	ReturnStmt,
	SourceRange,
	Statement,
	TensorLiteralExpr,
	TensorType,
	VarDecl,
} from './ast';
import { Token, TokenKind } from './tokens';

export interface ParseError {
	message: string;
	range: SourceRange;
}

export interface ParseResult {
	program: Program | undefined;
	errors: ParseError[];
}

export function parse(tokens: Token[]): ParseResult {
	const parser = new Parser(tokens);
	return parser.parseProgram();
}

class Parser {
	private index = 0;
	readonly errors: ParseError[] = [];

	constructor(private readonly tokens: Token[]) {}

	parseProgram(): ParseResult {
		const start = this.current().range.start;
		const functions: FunctionDecl[] = [];

		while (!this.isAtEnd()) {
			try {
				const fn = this.parseDefinition();
				if (fn) {
					functions.push(fn);
				}
			} catch {
				this.synchronizeTopLevel();
			}
		}

		return {
			program: {
				kind: 'Program',
				functions,
				range: { start, end: this.previous().range.end },
			},
			errors: this.errors,
		};
	}

	private parseDefinition(): FunctionDecl | undefined {
		const start = this.current().range.start;
		this.consumeKeyword('def');
		const nameToken = this.consume(TokenKind.Identifier, 'Expected function name');
		this.consumePunctuation('(');

		const params: Parameter[] = [];
		if (!this.checkPunctuation(')')) {
			do {
				const param = this.parseParameter();
				if (!param) {
					return undefined;
				}
				params.push(param);
			} while (this.matchPunctuation(','));
		}

		this.consumePunctuation(')');

		let returnType: TensorType | undefined;
		if (this.matchOperator('->')) {
			returnType = this.parseTensorType();
			if (!returnType) {
				return undefined;
			}
		}

		const body = this.parseBlock();
		if (!body) {
			return undefined;
		}

		const end = body.range.end;
		return {
			kind: 'FunctionDecl',
			name: nameToken.lexeme,
			nameRange: nameToken.range,
			params,
			returnType,
			body,
			range: { start, end },
		};
	}

	private parseParameter(): Parameter | undefined {
		const nameToken = this.consume(TokenKind.Identifier, 'Expected parameter name');
		let tensorType: TensorType | undefined;
		if (this.checkPunctuation('<')) {
			tensorType = this.parseTensorType();
			if (!tensorType) {
				return undefined;
			}
		}

		return {
			kind: 'Parameter',
			name: nameToken.lexeme,
			nameRange: nameToken.range,
			tensorType,
			range: {
				start: nameToken.range.start,
				end: tensorType?.range.end ?? nameToken.range.end,
			},
		};
	}

	private parseBlock(): Block | undefined {
		const start = this.consumePunctuation('{').range.start;

		const statements: Statement[] = [];
		while (this.matchPunctuation(';')) {
			// swallow empty statements
		}

		while (!this.checkPunctuation('}') && !this.isAtEnd()) {
			const stmt = this.parseStatement();
			if (!stmt) {
				this.synchronizeStatement();
				continue;
			}
			statements.push(stmt);
			if (!this.matchPunctuation(';')) {
				this.error("Expected ';' after statement", this.current().range);
				this.synchronizeStatement();
			}
			while (this.matchPunctuation(';')) {
				// swallow empty statements
			}
		}

		const close = this.consumePunctuation('}');
		if (!close) {
			return undefined;
		}

		return {
			kind: 'Block',
			statements,
			range: { start, end: close.range.end },
		};
	}

	private parseStatement(): Statement | undefined {
		if (this.checkKeyword('var')) {
			return this.parseVarDecl();
		}
		if (this.checkKeyword('return')) {
			return this.parseReturnStmt();
		}

		const expr = this.parseExpression();
		if (!expr) {
			return undefined;
		}
		return {
			kind: 'ExprStmt',
			expression: expr,
			range: expr.range,
		};
	}

	private parseVarDecl(): VarDecl | undefined {
		const start = this.consumeKeyword('var').range.start;

		const nameToken = this.consume(TokenKind.Identifier, 'Expected variable name');

		let tensorType: TensorType | undefined;
		if (this.checkPunctuation('<')) {
			tensorType = this.parseTensorType();
			if (!tensorType) {
				return undefined;
			}
		}

		if (!this.matchOperator('=')) {
			this.error("Expected '=' in variable declaration", this.current().range);
			return undefined;
		}

		const initializer = this.parseExpression();
		if (!initializer) {
			return undefined;
		}

		return {
			kind: 'VarDecl',
			name: nameToken.lexeme,
			nameRange: nameToken.range,
			tensorType,
			initializer,
			range: { start, end: initializer.range.end },
		};
	}

	private parseTensorType(): TensorType | undefined {
		const start = this.consumePunctuation('<').range.start;

		if (this.checkPunctuation('>')) {
			const close = this.consumePunctuation('>');
			return {
				kind: 'TensorType',
				rank: 'unranked',
				shape: [],
				range: { start, end: close.range.end },
			};
		}

		const shape: Array<number | 'dynamic'> = [];
		while (!this.checkPunctuation('>') && !this.isAtEnd()) {
			if (this.checkPunctuation('?')) {
				shape.push('dynamic');
				this.advance();
			} else if (this.check(TokenKind.Number)) {
				shape.push(Number(this.advance().lexeme));
			} else {
				this.error("Expected '?' or number in tensor shape", this.current().range);
				return undefined;
			}

			if (this.checkPunctuation(',')) {
				this.advance();
			} else if (!this.checkPunctuation('>')) {
				this.error("Expected ',' or '>' in tensor shape", this.current().range);
				return undefined;
			}
		}

		const close = this.consumePunctuation('>');
		return {
			kind: 'TensorType',
			rank: 'ranked',
			shape,
			range: { start, end: close.range.end },
		};
	}

	private parseReturnStmt(): ReturnStmt | undefined {
		const start = this.consumeKeyword('return').range.start;

		let value: Expression | undefined;
		if (!this.checkPunctuation(';') && !this.checkPunctuation('}')) {
			value = this.parseExpression();
		}

		const end = value?.range.end ?? this.previous().range.end;
		return {
			kind: 'ReturnStmt',
			value,
			range: { start, end },
		};
	}

	private parseExpression(): Expression | undefined {
		return this.parseBinary(0);
	}

	private parseBinary(minPrecedence: number): Expression | undefined {
		let left = this.parsePrimary();
		if (!left) {
			return undefined;
		}

		while (true) {
			const precedence = getOperatorPrecedence(this.current());
			if (precedence < minPrecedence) {
				break;
			}

			const operator = this.advance();
			const right = this.parseBinary(precedence + 1);
			if (!right) {
				return undefined;
			}

			left = {
				kind: 'BinaryExpr',
				operator: operator.lexeme,
				left,
				right,
				operatorRange: operator.range,
				range: { start: left.range.start, end: right.range.end },
			} satisfies BinaryExpr;
		}

		return left;
	}

	private parsePrimary(): Expression | undefined {
		if (this.check(TokenKind.Number)) {
			const token = this.advance();
			return {
				kind: 'NumberExpr',
				value: Number(token.lexeme),
				range: token.range,
			} satisfies NumberExpr;
		}

		if (this.check(TokenKind.Identifier)) {
			return this.parseIdentifierExpr();
		}

		if (this.checkPunctuation('(')) {
			this.advance();
			const expr = this.parseExpression();
			if (!expr) {
				return undefined;
			}
			if (!this.consumePunctuation(')')) {
				return undefined;
			}
			return expr;
		}

		if (this.checkPunctuation('[')) {
			return this.parseTensorLiteral();
		}

		this.error('Expected expression', this.current().range);
		return undefined;
	}

	private parseIdentifierExpr(): Expression | undefined {
		const token = this.consume(TokenKind.Identifier, 'Expected identifier');

		if (!this.checkPunctuation('(')) {
			return {
				kind: 'IdentifierExpr',
				name: token.lexeme,
				nameRange: token.range,
				range: token.range,
			};
		}

		this.advance();
		const args: Expression[] = [];
		if (!this.checkPunctuation(')')) {
			do {
				const arg = this.parseExpression();
				if (!arg) {
					return undefined;
				}
				args.push(arg);
			} while (this.matchPunctuation(','));
		}

		const close = this.consumePunctuation(')');
		if (!close) {
			return undefined;
		}

		return {
			kind: 'CallExpr',
			callee: token.lexeme,
			calleeRange: token.range,
			args,
			range: { start: token.range.start, end: close.range.end },
		};
	}

	private parseTensorLiteral(): TensorLiteralExpr | undefined {
		const start = this.consumePunctuation('[').range.start;

		const elements: Expression[] = [];
		const dims: number[] = [];

		if (!this.checkPunctuation(']')) {
			do {
				if (this.checkPunctuation('[')) {
					const nested = this.parseTensorLiteral();
					if (!nested) {
						return undefined;
					}
					elements.push(nested);
				} else if (this.check(TokenKind.Number)) {
					const token = this.advance();
					elements.push({
						kind: 'NumberExpr',
						value: Number(token.lexeme),
						range: token.range,
					} satisfies NumberExpr);
				} else {
					this.error('Expected number or nested tensor literal', this.current().range);
					return undefined;
				}
			} while (this.matchPunctuation(','));
		}

		const close = this.consumePunctuation(']');
		if (!close) {
			return undefined;
		}

		if (elements.length === 0) {
			this.error('Tensor literal cannot be empty', { start, end: close.range.end });
			return undefined;
		}

		dims.push(elements.length);
		const nested = elements.filter((element): element is TensorLiteralExpr => element.kind === 'TensorLiteralExpr');
		if (nested.length > 0) {
			const firstDims = nested[0].dims;
			for (const element of nested) {
				if (element.dims.join(',') !== firstDims.join(',')) {
					this.error('Tensor literal must have uniform nested dimensions', element.range);
				}
			}
			dims.push(...firstDims);
		}

		return {
			kind: 'TensorLiteralExpr',
			elements,
			dims,
			range: { start, end: close.range.end },
		};
	}

	private consume(kind: TokenKind, message: string): Token {
		if (this.check(kind)) {
			return this.advance();
		}
		this.error(message, this.current().range);
		throw new Error(message);
	}

	private consumeKeyword(keyword: string): Token {
		if (this.checkKeyword(keyword)) {
			return this.advance();
		}
		this.error(`Expected '${keyword}'`, this.current().range);
		throw new Error(`Expected '${keyword}'`);
	}

	private consumePunctuation(value: string): Token {
		if (this.checkPunctuation(value)) {
			return this.advance();
		}
		this.error(`Expected '${value}'`, this.current().range);
		throw new Error(`Expected '${value}'`);
	}

	private matchOperator(value: string): boolean {
		if (this.checkOperator(value)) {
			this.advance();
			return true;
		}
		return false;
	}

	private matchPunctuation(value: string): boolean {
		if (this.checkPunctuation(value)) {
			this.advance();
			return true;
		}
		return false;
	}

	private check(kind: TokenKind): boolean {
		return this.current().kind === kind;
	}

	private checkKeyword(keyword: string): boolean {
		return this.current().kind === TokenKind.Keyword && this.current().lexeme === keyword;
	}

	private checkPunctuation(value: string): boolean {
		return this.current().kind === TokenKind.Punctuation && this.current().lexeme === value;
	}

	private checkOperator(value: string): boolean {
		return this.current().kind === TokenKind.Operator && this.current().lexeme === value;
	}

	private advance(): Token {
		if (!this.isAtEnd()) {
			this.index++;
		}
		return this.previous();
	}

	private current(): Token {
		return this.tokens[this.index];
	}

	private previous(): Token {
		return this.tokens[this.index - 1];
	}

	private isAtEnd(): boolean {
		return this.current().kind === TokenKind.EOF;
	}

	private error(message: string, range: SourceRange): void {
		this.errors.push({ message, range });
	}

	private synchronizeTopLevel(): void {
		this.advance();
		while (!this.isAtEnd()) {
			if (this.checkKeyword('def')) {
				return;
			}
			this.advance();
		}
	}

	private synchronizeStatement(): void {
		this.advance();
		while (!this.isAtEnd()) {
			if (this.checkPunctuation(';') || this.checkPunctuation('}') || this.checkKeyword('var') || this.checkKeyword('return')) {
				return;
			}
			this.advance();
		}
	}
}

function getOperatorPrecedence(token: Token): number {
	if (token.kind !== TokenKind.Operator) {
		return -1;
	}
	switch (token.lexeme) {
		case '+':
		case '-':
			return 20;
		case '*':
		case '/':
			return 40;
		case '@':
			return 50;
		default:
			return -1;
	}
}
