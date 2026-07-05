import {
	Block,
	Expression,
	FunctionDecl,
	Program,
	SourceRange,
	Statement,
	TensorType,
	VarDecl,
} from '../language/ast';
import { ParseError } from '../language/parser';
import { LexError } from '../language/lexer';
import { BUILTIN_CALLS } from '../language/tokens';
import { SymbolTable, lookupFunction } from './symbols';

export interface AnalysisDiagnostic {
	message: string;
	range: SourceRange;
	severity: 'error' | 'warning';
}

export function collectDiagnostics(
	program: Program | undefined,
	symbolTable: SymbolTable | undefined,
	lexErrors: LexError[],
	parseErrors: ParseError[]
): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];

	for (const error of lexErrors) {
		diagnostics.push({ message: error.message, range: error.range, severity: 'error' });
	}
	for (const error of parseErrors) {
		diagnostics.push({ message: error.message, range: error.range, severity: 'error' });
	}

	if (!program || !symbolTable) {
		return diagnostics;
	}

	diagnostics.push(...checkDuplicateFunctions(program));
	for (const fn of program.functions) {
		diagnostics.push(...checkFunctionSignature(fn));
		diagnostics.push(...checkBlock(fn.body, fn, symbolTable, new Map()));
	}

	return diagnostics;
}

function checkDuplicateFunctions(program: Program): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];
	const seen = new Set<string>();
	for (const fn of program.functions) {
		if (seen.has(fn.name)) {
			diagnostics.push({
				message: `Duplicate function definition '${fn.name}'`,
				range: fn.nameRange,
				severity: 'error',
			});
		}
		seen.add(fn.name);
	}
	return diagnostics;
}

function checkFunctionSignature(fn: FunctionDecl): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];
	const seen = new Set<string>();
	for (const param of fn.params) {
		if (seen.has(param.name)) {
			diagnostics.push({
				message: `Duplicate parameter '${param.name}'`,
				range: param.nameRange,
				severity: 'error',
			});
		}
		seen.add(param.name);
	}
	return diagnostics;
}

function checkBlock(
	block: Block,
	enclosingFunction: FunctionDecl,
	symbolTable: SymbolTable,
	locals: Map<string, VarDecl>
): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];
	const scopeLocals = new Map(locals);

	for (const stmt of block.statements) {
		diagnostics.push(...checkStatement(stmt, enclosingFunction, symbolTable, scopeLocals));
	}

	return diagnostics;
}

function checkStatement(
	stmt: Statement,
	enclosingFunction: FunctionDecl,
	symbolTable: SymbolTable,
	locals: Map<string, VarDecl>
): AnalysisDiagnostic[] {
	switch (stmt.kind) {
		case 'VarDecl':
			return checkVarDecl(stmt, enclosingFunction, symbolTable, locals);
		case 'ReturnStmt':
			if (stmt.value) {
				return checkExpression(stmt.value, enclosingFunction, symbolTable, locals);
			}
			return [];
		case 'ExprStmt':
			return checkExpression(stmt.expression, enclosingFunction, symbolTable, locals);
	}
}

function checkVarDecl(
	stmt: VarDecl,
	enclosingFunction: FunctionDecl,
	symbolTable: SymbolTable,
	locals: Map<string, VarDecl>
): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];

	if (locals.has(stmt.name)) {
		diagnostics.push({
			message: `Duplicate variable definition '${stmt.name}'`,
			range: stmt.nameRange,
			severity: 'error',
		});
	}

	diagnostics.push(...checkExpression(stmt.initializer, enclosingFunction, symbolTable, locals));
	locals.set(stmt.name, stmt);
	return diagnostics;
}

function checkExpression(
	expr: Expression,
	enclosingFunction: FunctionDecl,
	symbolTable: SymbolTable,
	locals: Map<string, VarDecl>
): AnalysisDiagnostic[] {
	switch (expr.kind) {
		case 'IdentifierExpr': {
			if (locals.has(expr.name)) {
				return [];
			}
			const param = enclosingFunction.params.find((candidate) => candidate.name === expr.name);
			if (param) {
				return [];
			}
			if (lookupFunction(symbolTable, expr.name)) {
				return [];
			}
			return [{
				message: `Undefined identifier '${expr.name}'`,
				range: expr.nameRange,
				severity: 'error',
			}];
		}
		case 'BinaryExpr':
			return [
				...checkExpression(expr.left, enclosingFunction, symbolTable, locals),
				...checkExpression(expr.right, enclosingFunction, symbolTable, locals),
			];
		case 'CallExpr': {
			const diagnostics = expr.args.flatMap((arg) =>
				checkExpression(arg, enclosingFunction, symbolTable, locals)
			);
			if (!BUILTIN_CALLS.has(expr.callee) && !lookupFunction(symbolTable, expr.callee)) {
				diagnostics.push({
					message: `Undefined function '${expr.callee}'`,
					range: expr.calleeRange,
					severity: 'error',
				});
			}
			if (expr.callee === 'print' && expr.args.length !== 1) {
				diagnostics.push({
					message: 'print() expects exactly one argument',
					range: expr.range,
					severity: 'error',
				});
			}
			if (expr.callee === 'transpose' && expr.args.length !== 1) {
				diagnostics.push({
					message: 'transpose() expects exactly one argument',
					range: expr.range,
					severity: 'error',
				});
			}
			return diagnostics;
		}
		case 'TensorLiteralExpr':
			return expr.elements.flatMap((element) =>
				checkExpression(element, enclosingFunction, symbolTable, locals)
			);
		case 'NumberExpr':
			return [];
	}
}

export function findIdentifierAtOffset(text: string, offset: number): { name: string; range: SourceRange } | undefined {
	const match = /[A-Za-z_][A-Za-z0-9_]*/g;
	let result: { name: string; range: SourceRange } | undefined;
	let token: RegExpExecArray | null;
	while ((token = match.exec(text)) !== null) {
		const start = token.index;
		const end = start + token[0].length;
		if (offset >= start && offset <= end) {
			result = { name: token[0], range: { start, end } };
		}
	}
	return result;
}

export function getTensorTypeAtOffset(program: Program, offset: number): TensorType | undefined {
	for (const fn of program.functions) {
		if (fn.returnType && containsOffset(fn.returnType.range, offset)) {
			return fn.returnType;
		}

		for (const param of fn.params) {
			if (param.tensorType && containsOffset(param.tensorType.range, offset)) {
				return param.tensorType;
			}
		}

		if (offset < fn.range.start || offset > fn.range.end) {
			continue;
		}

		const type = findTensorTypeInBlock(fn.body, offset);
		if (type) {
			return type;
		}
	}
	return undefined;
}

function containsOffset(range: SourceRange, offset: number): boolean {
	return offset >= range.start && offset <= range.end;
}

function findTensorTypeInBlock(block: Block, offset: number): TensorType | undefined {
	for (const stmt of block.statements) {
		if (stmt.kind !== 'VarDecl' || !stmt.tensorType) {
			continue;
		}
		if (offset >= stmt.tensorType.range.start && offset <= stmt.tensorType.range.end) {
			return stmt.tensorType;
		}
	}
	return undefined;
}
