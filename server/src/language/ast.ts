export type TypeName = 'int' | 'void' | 'bool';

export interface SourceRange {
	start: number;
	end: number;
}

export interface Program {
	kind: 'Program';
	functions: FunctionDecl[];
	range: SourceRange;
}

export interface FunctionDecl {
	kind: 'FunctionDecl';
	type: TypeName;
	typeRange: SourceRange;
	name: string;
	nameRange: SourceRange;
	params: Parameter[];
	body: Block;
	range: SourceRange;
}

export interface Parameter {
	kind: 'Parameter';
	type: TypeName;
	typeRange: SourceRange;
	name: string;
	nameRange: SourceRange;
	range: SourceRange;
}

export interface Block {
	kind: 'Block';
	statements: Statement[];
	range: SourceRange;
}

export type Statement =
	| Block
	| VarDecl
	| AssignStmt
	| IfStmt
	| WhileStmt
	| ReturnStmt
	| ExprStmt;

export interface VarDecl {
	kind: 'VarDecl';
	type: TypeName;
	typeRange: SourceRange;
	name: string;
	nameRange: SourceRange;
	initializer?: Expression;
	range: SourceRange;
}

export interface AssignStmt {
	kind: 'AssignStmt';
	name: string;
	nameRange: SourceRange;
	value: Expression;
	range: SourceRange;
}

export interface IfStmt {
	kind: 'IfStmt';
	condition: Expression;
	thenBranch: Statement;
	elseBranch?: Statement;
	range: SourceRange;
}

export interface WhileStmt {
	kind: 'WhileStmt';
	condition: Expression;
	body: Statement;
	range: SourceRange;
}

export interface ReturnStmt {
	kind: 'ReturnStmt';
	value?: Expression;
	range: SourceRange;
}

export interface ExprStmt {
	kind: 'ExprStmt';
	expression: Expression;
	range: SourceRange;
}

export type Expression =
	| BinaryExpr
	| UnaryExpr
	| CallExpr
	| IdentifierExpr
	| LiteralExpr;

export interface BinaryExpr {
	kind: 'BinaryExpr';
	operator: string;
	left: Expression;
	right: Expression;
	operatorRange: SourceRange;
	range: SourceRange;
}

export interface UnaryExpr {
	kind: 'UnaryExpr';
	operator: string;
	operand: Expression;
	operatorRange: SourceRange;
	range: SourceRange;
}

export interface CallExpr {
	kind: 'CallExpr';
	callee: Expression;
	args: Expression[];
	range: SourceRange;
}

export interface IdentifierExpr {
	kind: 'IdentifierExpr';
	name: string;
	nameRange: SourceRange;
	range: SourceRange;
}

export interface LiteralExpr {
	kind: 'LiteralExpr';
	value: number | boolean;
	literalType: 'int' | 'bool';
	range: SourceRange;
}
