import {
	Block,
	Expression,
	FunctionDecl,
	Parameter,
	Program,
	Statement,
	VarDecl,
} from '../language/ast';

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

export function collectVarDeclsInBlock(block: Block): VarDecl[] {
	const decls: VarDecl[] = [];
	for (const stmt of block.statements) {
		if (stmt.kind === 'VarDecl') {
			decls.push(stmt);
		}
	}
	return decls;
}

export function collectReferencesInExpression(expr: Expression, onIdentifier: (name: string) => void): void {
	switch (expr.kind) {
		case 'IdentifierExpr':
			onIdentifier(expr.name);
			break;
		case 'BinaryExpr':
			collectReferencesInExpression(expr.left, onIdentifier);
			collectReferencesInExpression(expr.right, onIdentifier);
			break;
		case 'CallExpr':
			for (const arg of expr.args) {
				collectReferencesInExpression(arg, onIdentifier);
			}
			break;
		case 'TensorLiteralExpr':
			for (const element of expr.elements) {
				collectReferencesInExpression(element, onIdentifier);
			}
			break;
		case 'NumberExpr':
			break;
	}
}

export function collectReferencesInStatement(stmt: Statement, onIdentifier: (name: string) => void): void {
	switch (stmt.kind) {
		case 'VarDecl':
			collectReferencesInExpression(stmt.initializer, onIdentifier);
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

export function forEachParameter(fn: FunctionDecl, visitor: (param: Parameter) => void): void {
	for (const param of fn.params) {
		visitor(param);
	}
}
