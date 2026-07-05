import {
	Block,
	Expression,
	FunctionDecl,
	Parameter,
	Program,
	Statement,
	TypeName,
} from '../language/ast';

export type SymbolKind = 'Function' | 'Variable' | 'Parameter';

export interface Symbol {
	kind: SymbolKind;
	name: string;
	type: TypeName;
}

export interface SymbolTable {
	functions: Map<string, FunctionDecl>;
}

export function buildSymbolTable(program: Program): SymbolTable {
	const functions = new Map<string, FunctionDecl>();
	for (const fn of program.functions) {
		functions.set(fn.name, fn);
	}
	return { functions };
}

export function lookupFunction(table: SymbolTable, name: string): FunctionDecl | undefined {
	return table.functions.get(name);
}

function collectReferencesInBlock(block: Block, onIdentifier: (name: string) => void): void {
	for (const stmt of block.statements) {
		collectReferencesInStatement(stmt, onIdentifier);
	}
}

function collectReferencesInStatement(stmt: Statement, onIdentifier: (name: string) => void): void {
	switch (stmt.kind) {
		case 'Block':
			collectReferencesInBlock(stmt, onIdentifier);
			break;
		case 'VarDecl':
			if (stmt.initializer) {
				collectReferencesInExpression(stmt.initializer, onIdentifier);
			}
			break;
		case 'AssignStmt':
			onIdentifier(stmt.name);
			collectReferencesInExpression(stmt.value, onIdentifier);
			break;
		case 'IfStmt':
			collectReferencesInExpression(stmt.condition, onIdentifier);
			collectReferencesInStatement(stmt.thenBranch, onIdentifier);
			if (stmt.elseBranch) {
				collectReferencesInStatement(stmt.elseBranch, onIdentifier);
			}
			break;
		case 'WhileStmt':
			collectReferencesInExpression(stmt.condition, onIdentifier);
			collectReferencesInStatement(stmt.body, onIdentifier);
			break;
		case 'ReturnStmt':
			if (stmt.value) {
				collectReferencesInExpression(stmt.value, onIdentifier);
			}
			break;
		case 'ExprStmt':
			collectReferencesInExpression(stmt.expression, onIdentifier);
			break;
	}
}

function collectReferencesInExpression(expr: Expression, onIdentifier: (name: string) => void): void {
	switch (expr.kind) {
		case 'IdentifierExpr':
			onIdentifier(expr.name);
			break;
		case 'BinaryExpr':
			collectReferencesInExpression(expr.left, onIdentifier);
			collectReferencesInExpression(expr.right, onIdentifier);
			break;
		case 'UnaryExpr':
			collectReferencesInExpression(expr.operand, onIdentifier);
			break;
		case 'CallExpr':
			collectReferencesInExpression(expr.callee, onIdentifier);
			for (const arg of expr.args) {
				collectReferencesInExpression(arg, onIdentifier);
			}
			break;
		case 'LiteralExpr':
			break;
	}
}

export function forEachParameter(fn: FunctionDecl, visitor: (param: Parameter) => void): void {
	for (const param of fn.params) {
		visitor(param);
	}
}
