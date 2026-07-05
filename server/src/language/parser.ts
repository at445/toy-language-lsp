import {
	Block,
	Expression,
	FunctionDecl,
	IfStmt,
	Parameter,
	Program,
	ReturnStmt,
	SourceRange,
	Statement,
	TypeName,
	VarDecl,
	WhileStmt,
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
				functions.push(this.parseFunctionDecl());
			} catch {
				this.synchronizeTopLevel();
			}
		}

		const end = this.previous().range.end;
		return {
			program: {
				kind: 'Program',
				functions,
				range: { start, end },
			},
			errors: this.errors,
		};
	}

	private parseFunctionDecl(): FunctionDecl {
		const start = this.current().range.start;
		const typeToken = this.consumeType('Expected return type');
		const nameToken = this.consume(TokenKind.Identifier, 'Expected function name');
		this.consumePunctuation('(');
		const params = this.parseParameterList();
		this.consumePunctuation(')');
		const body = this.parseBlock();
		const end = body.range.end;

		return {
			kind: 'FunctionDecl',
			type: typeToken.lexeme as TypeName,
			typeRange: typeToken.range,
			name: nameToken.lexeme,
			nameRange: nameToken.range,
			params,
			body,
			range: { start, end },
		};
	}

	private parseParameterList(): Parameter[] {
		const params: Parameter[] = [];
		if (this.checkPunctuation(')')) {
			return params;
		}

		do {
			const start = this.current().range.start;
			const typeToken = this.consumeType('Expected parameter type');
			const nameToken = this.consume(TokenKind.Identifier, 'Expected parameter name');
			params.push({
				kind: 'Parameter',
				type: typeToken.lexeme as TypeName,
				typeRange: typeToken.range,
				name: nameToken.lexeme,
				nameRange: nameToken.range,
				range: { start, end: nameToken.range.end },
			});
		} while (this.matchPunctuation(','));

		return params;
	}

	private parseBlock(): Block {
		const start = this.consumePunctuation('{').range.start;
		const statements: Statement[] = [];

		while (!this.checkPunctuation('}') && !this.isAtEnd()) {
			try {
				statements.push(this.parseStatement());
			} catch {
				this.synchronizeStatement();
			}
		}

		const close = this.consumePunctuation('}');
		return {
			kind: 'Block',
			statements,
			range: { start, end: close.range.end },
		};
	}

	private parseStatement(): Statement {
		if (this.checkPunctuation('{')) {
			return this.parseBlock();
		}
		if (this.checkKeyword('if')) {
			return this.parseIfStmt();
		}
		if (this.checkKeyword('while')) {
			return this.parseWhileStmt();
		}
		if (this.checkKeyword('return')) {
			return this.parseReturnStmt();
		}
		if (this.checkType()) {
			return this.parseVarDecl();
		}

		const expr = this.parseExpression();
		this.consumePunctuation(';');
		return {
			kind: 'ExprStmt',
			expression: expr,
			range: expr.range,
		};
	}

	private parseIfStmt(): IfStmt {
		const start = this.consumeKeyword('if').range.start;
		this.consumePunctuation('(');
		const condition = this.parseExpression();
		this.consumePunctuation(')');
		const thenBranch = this.parseStatement();
		let elseBranch: Statement | undefined;
		if (this.matchKeyword('else')) {
			elseBranch = this.parseStatement();
		}
		const end = (elseBranch ?? thenBranch).range.end;
		return {
			kind: 'IfStmt',
			condition,
			thenBranch,
			elseBranch,
			range: { start, end },
		};
	}

	private parseWhileStmt(): WhileStmt {
		const start = this.consumeKeyword('while').range.start;
		this.consumePunctuation('(');
		const condition = this.parseExpression();
		this.consumePunctuation(')');
		const body = this.parseStatement();
		return {
			kind: 'WhileStmt',
			condition,
			body,
			range: { start, end: body.range.end },
		};
	}

	private parseReturnStmt(): ReturnStmt {
		const start = this.consumeKeyword('return').range.start;
		let value: Expression | undefined;
		if (!this.checkPunctuation(';')) {
			value = this.parseExpression();
		}
		const end = this.consumePunctuation(';').range.end;
		return {
			kind: 'ReturnStmt',
			value,
			range: { start, end },
		};
	}

	private parseVarDecl(): VarDecl {
		const start = this.current().range.start;
		const typeToken = this.consumeType('Expected variable type');
		const nameToken = this.consume(TokenKind.Identifier, 'Expected variable name');
		let initializer: Expression | undefined;
		if (this.matchOperator('=')) {
			initializer = this.parseExpression();
		}
		const end = this.consumePunctuation(';').range.end;
		return {
			kind: 'VarDecl',
			type: typeToken.lexeme as TypeName,
			typeRange: typeToken.range,
			name: nameToken.lexeme,
			nameRange: nameToken.range,
			initializer,
			range: { start, end },
		};
	}

	private parseExpression(): Expression {
		return this.parseAssignment();
	}

	private parseAssignment(): Expression {
		const expr = this.parseLogicOr();
		if (this.matchOperator('=') && expr.kind === 'IdentifierExpr') {
			const operator = this.previous();
			const value = this.parseAssignment();
			return {
				kind: 'BinaryExpr',
				operator: '=',
				left: expr,
				right: value,
				operatorRange: operator.range,
				range: { start: expr.range.start, end: value.range.end },
			};
		}
		return expr;
	}

	private parseLogicOr(): Expression {
		let expr = this.parseLogicAnd();
		while (this.matchOperator('||')) {
			const operator = this.previous();
			const right = this.parseLogicAnd();
			expr = {
				kind: 'BinaryExpr',
				operator: '||',
				left: expr,
				right,
				operatorRange: operator.range,
				range: { start: expr.range.start, end: right.range.end },
			};
		}
		return expr;
	}

	private parseLogicAnd(): Expression {
		let expr = this.parseEquality();
		while (this.matchOperator('&&')) {
			const operator = this.previous();
			const right = this.parseEquality();
			expr = {
				kind: 'BinaryExpr',
				operator: '&&',
				left: expr,
				right,
				operatorRange: operator.range,
				range: { start: expr.range.start, end: right.range.end },
			};
		}
		return expr;
	}

	private parseEquality(): Expression {
		let expr = this.parseComparison();
		while (this.matchOperators(['==', '!='])) {
			const operator = this.previous();
			const right = this.parseComparison();
			expr = {
				kind: 'BinaryExpr',
				operator: operator.lexeme,
				left: expr,
				right,
				operatorRange: operator.range,
				range: { start: expr.range.start, end: right.range.end },
			};
		}
		return expr;
	}

	private parseComparison(): Expression {
		let expr = this.parseAddition();
		while (this.matchOperators(['<', '<=', '>', '>='])) {
			const operator = this.previous();
			const right = this.parseAddition();
			expr = {
				kind: 'BinaryExpr',
				operator: operator.lexeme,
				left: expr,
				right,
				operatorRange: operator.range,
				range: { start: expr.range.start, end: right.range.end },
			};
		}
		return expr;
	}

	private parseAddition(): Expression {
		let expr = this.parseMultiplication();
		while (this.matchOperators(['+', '-'])) {
			const operator = this.previous();
			const right = this.parseMultiplication();
			expr = {
				kind: 'BinaryExpr',
				operator: operator.lexeme,
				left: expr,
				right,
				operatorRange: operator.range,
				range: { start: expr.range.start, end: right.range.end },
			};
		}
		return expr;
	}

	private parseMultiplication(): Expression {
		let expr = this.parseUnary();
		while (this.matchOperators(['*', '/'])) {
			const operator = this.previous();
			const right = this.parseUnary();
			expr = {
				kind: 'BinaryExpr',
				operator: operator.lexeme,
				left: expr,
				right,
				operatorRange: operator.range,
				range: { start: expr.range.start, end: right.range.end },
			};
		}
		return expr;
	}

	private parseUnary(): Expression {
		if (this.matchOperators(['!', '-'])) {
			const operator = this.previous();
			const operand = this.parseUnary();
			return {
				kind: 'UnaryExpr',
				operator: operator.lexeme,
				operand,
				operatorRange: operator.range,
				range: { start: operator.range.start, end: operand.range.end },
			};
		}
		return this.parseCall();
	}

	private parseCall(): Expression {
		let expr = this.parsePrimary();
		while (this.matchPunctuation('(')) {
			const args = this.parseArgumentList();
			const close = this.consumePunctuation(')');
			expr = {
				kind: 'CallExpr',
				callee: expr,
				args,
				range: { start: expr.range.start, end: close.range.end },
			};
		}
		return expr;
	}

	private parseArgumentList(): Expression[] {
		const args: Expression[] = [];
		if (this.checkPunctuation(')')) {
			return args;
		}
		do {
			args.push(this.parseExpression());
		} while (this.matchPunctuation(','));
		return args;
	}

	private parsePrimary(): Expression {
		if (this.match(TokenKind.Integer)) {
			const token = this.previous();
			return {
				kind: 'LiteralExpr',
				value: Number(token.lexeme),
				literalType: 'int',
				range: token.range,
			};
		}
		if (this.match(TokenKind.Boolean)) {
			const token = this.previous();
			return {
				kind: 'LiteralExpr',
				value: token.lexeme === 'true',
				literalType: 'bool',
				range: token.range,
			};
		}
		if (this.match(TokenKind.Identifier)) {
			const token = this.previous();
			return {
				kind: 'IdentifierExpr',
				name: token.lexeme,
				nameRange: token.range,
				range: token.range,
			};
		}
		if (this.matchPunctuation('(')) {
			const expr = this.parseExpression();
			const close = this.consumePunctuation(')');
			return {
				...expr,
				range: { start: this.previous().range.start, end: close.range.end },
			};
		}

		const token = this.current();
		this.error('Expected expression', token.range);
		throw new Error('Expected expression');
	}

	private consumeType(message: string): Token {
		if (this.checkType()) {
			return this.advance();
		}
		this.error(message, this.current().range);
		throw new Error(message);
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

	private match(kind: TokenKind): boolean {
		if (this.check(kind)) {
			this.advance();
			return true;
		}
		return false;
	}

	private matchKeyword(keyword: string): boolean {
		if (this.checkKeyword(keyword)) {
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

	private matchOperator(value: string): boolean {
		if (this.checkOperator(value)) {
			this.advance();
			return true;
		}
		return false;
	}

	private matchOperators(values: string[]): boolean {
		for (const value of values) {
			if (this.checkOperator(value)) {
				this.advance();
				return true;
			}
		}
		return false;
	}

	private check(kind: TokenKind): boolean {
		return this.current().kind === kind;
	}

	private checkType(): boolean {
		return this.current().kind === TokenKind.Type;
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
			if (this.checkType()) {
				return;
			}
			this.advance();
		}
	}

	private synchronizeStatement(): void {
		this.advance();
		while (!this.isAtEnd()) {
			if (this.checkPunctuation(';') || this.checkPunctuation('}') || this.checkType() || this.checkKeyword('if') || this.checkKeyword('while') || this.checkKeyword('return')) {
				return;
			}
			this.advance();
		}
	}
}
