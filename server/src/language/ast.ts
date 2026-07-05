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
	name: string;
	nameRange: SourceRange;
	params: Parameter[];
	body: Block;
	range: SourceRange;
}

export interface Parameter {
	kind: 'Parameter';
	name: string;
	nameRange: SourceRange;
	range: SourceRange;
}

export interface Block {
	kind: 'Block';
	statements: Statement[];
	range: SourceRange;
}

export type Statement = VarDecl | ReturnStmt | ExprStmt;

export interface TensorType {
	kind: 'TensorType';
	shape: number[];
	range: SourceRange;
}

export interface VarDecl {
	kind: 'VarDecl';
	name: string;
	nameRange: SourceRange;
	tensorType?: TensorType;
	initializer: Expression;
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
	| NumberExpr
	| TensorLiteralExpr
	| BinaryExpr
	| CallExpr
	| IdentifierExpr;

export interface NumberExpr {
	kind: 'NumberExpr';
	value: number;
	range: SourceRange;
}

export interface TensorLiteralExpr {
	kind: 'TensorLiteralExpr';
	elements: Expression[];
	dims: number[];
	range: SourceRange;
}

export interface BinaryExpr {
	kind: 'BinaryExpr';
	operator: string;
	left: Expression;
	right: Expression;
	operatorRange: SourceRange;
	range: SourceRange;
}

export interface CallExpr {
	kind: 'CallExpr';
	callee: string;
	calleeRange: SourceRange;
	args: Expression[];
	range: SourceRange;
}

export interface IdentifierExpr {
	kind: 'IdentifierExpr';
	name: string;
	nameRange: SourceRange;
	range: SourceRange;
}

export function formatTensorType(type: TensorType | undefined, inferredDims?: number[]): string {
	const shape = type?.shape ?? inferredDims ?? [];
	if (shape.length === 0) {
		return 'tensor<f64>';
	}
	return `tensor<${shape.join('x')}xf64>`;
}
