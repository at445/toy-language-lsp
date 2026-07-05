export interface SourceRange {
	start: number;
	end: number;
}

export type ShapeDim = number | 'dynamic';

export interface TensorType {
	kind: 'TensorType';
	rank: 'unranked' | 'ranked';
	shape: ShapeDim[];
	range: SourceRange;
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
	returnType?: TensorType;
	body: Block;
	range: SourceRange;
}

export interface Parameter {
	kind: 'Parameter';
	name: string;
	nameRange: SourceRange;
	tensorType?: TensorType;
	range: SourceRange;
}

export interface Block {
	kind: 'Block';
	statements: Statement[];
	range: SourceRange;
}

export type Statement = VarDecl | ReturnStmt | ExprStmt;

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

export function defaultUnrankedTensorType(range: SourceRange): TensorType {
	return {
		kind: 'TensorType',
		rank: 'unranked',
		shape: [],
		range,
	};
}

export function effectiveTensorType(type: TensorType | undefined, fallbackRange: SourceRange): TensorType {
	return type ?? defaultUnrankedTensorType(fallbackRange);
}

export function formatTensorType(type: TensorType | undefined, fallbackRange?: SourceRange): string {
	const resolved = type ?? (fallbackRange ? defaultUnrankedTensorType(fallbackRange) : undefined);
	if (!resolved) {
		return 'tensor<*xf64>';
	}
	if (resolved.rank === 'unranked') {
		return 'tensor<*xf64>';
	}
	if (resolved.shape.length === 0) {
		return 'tensor<f64>';
	}
	const rendered = resolved.shape.map((dim) => (dim === 'dynamic' ? '?' : String(dim))).join('x');
	return `tensor<${rendered}xf64>`;
}

export function describeTensorType(type: TensorType | undefined, fallbackRange: SourceRange): string {
	const resolved = effectiveTensorType(type, fallbackRange);
	if (!type) {
		return `${formatTensorType(resolved)} (default unranked)`;
	}
	if (resolved.rank === 'unranked') {
		return `${formatTensorType(resolved)} (unranked)`;
	}
	if (resolved.shape.some((dim) => dim === 'dynamic')) {
		return `${formatTensorType(resolved)} (dynamic shape)`;
	}
	return `${formatTensorType(resolved)} (static shape)`;
}
