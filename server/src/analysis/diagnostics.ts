import {
	Expression,
	FunctionDecl,
	Program,
	ReturnStmt,
	SourceRange,
	Statement,
	TypeName,
	VarDecl,
} from '../language/ast';
import { ParseError } from '../language/parser';
import { LexError } from '../language/lexer';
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
		diagnostics.push({
			message: error.message,
			range: error.range,
			severity: 'error',
		});
	}

	for (const error of parseErrors) {
		diagnostics.push({
			message: error.message,
			range: error.range,
			severity: 'error',
		});
	}

	if (!program || !symbolTable) {
		return diagnostics;
	}

	diagnostics.push(...checkDuplicateFunctions(program));
	diagnostics.push(...checkSemanticIssues(program, symbolTable));

	return diagnostics;
}

function checkDuplicateFunctions(program: Program): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];
	const seen = new Map<string, FunctionDecl>();

	for (const fn of program.functions) {
		const previous = seen.get(fn.name);
		if (previous) {
			diagnostics.push({
				message: `Duplicate function definition '${fn.name}'`,
				range: fn.nameRange,
				severity: 'error',
			});
		} else {
			seen.set(fn.name, fn);
		}
	}

	return diagnostics;
}

function checkSemanticIssues(program: Program, symbolTable: SymbolTable): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];

	for (const fn of program.functions) {
		diagnostics.push(...checkBlock(fn.body, fn, program, symbolTable));
	}

	return diagnostics;
}

function checkBlock(
	block: { statements: Statement[] },
	enclosingFunction: FunctionDecl,
	program: Program,
	symbolTable: SymbolTable,
	locals: Map<string, TypeName> = new Map()
): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];
	const scopeLocals = new Map(locals);

	for (const stmt of block.statements) {
		diagnostics.push(...checkStatement(stmt, enclosingFunction, program, symbolTable, scopeLocals));
	}

	return diagnostics;
}

function checkStatement(
	stmt: Statement,
	enclosingFunction: FunctionDecl,
	program: Program,
	symbolTable: SymbolTable,
	locals: Map<string, TypeName>
): AnalysisDiagnostic[] {
	switch (stmt.kind) {
		case 'Block':
			return checkBlock(stmt, enclosingFunction, program, symbolTable, new Map(locals));
		case 'VarDecl':
			return checkVarDecl(stmt, enclosingFunction, program, symbolTable, locals);
		case 'AssignStmt':
			return checkAssign(stmt, enclosingFunction, program, symbolTable, locals);
		case 'ReturnStmt':
			return checkReturn(stmt, enclosingFunction);
		case 'IfStmt': {
			const diagnostics = [
				...checkExpression(stmt.condition, enclosingFunction, program, symbolTable, locals),
				...checkStatement(stmt.thenBranch, enclosingFunction, program, symbolTable, locals),
			];
			if (stmt.elseBranch) {
				diagnostics.push(
					...checkStatement(stmt.elseBranch, enclosingFunction, program, symbolTable, locals)
				);
			}
			return diagnostics;
		}
		case 'WhileStmt':
			return [
				...checkExpression(stmt.condition, enclosingFunction, program, symbolTable, locals),
				...checkStatement(stmt.body, enclosingFunction, program, symbolTable, locals),
			];
		case 'ExprStmt':
			return checkExpression(stmt.expression, enclosingFunction, program, symbolTable, locals);
		default:
			return [];
	}
}

function checkVarDecl(
	stmt: VarDecl,
	enclosingFunction: FunctionDecl,
	program: Program,
	symbolTable: SymbolTable,
	locals: Map<string, TypeName>
): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];

	if (locals.has(stmt.name)) {
		diagnostics.push({
			message: `Duplicate variable definition '${stmt.name}'`,
			range: stmt.nameRange,
			severity: 'error',
		});
	}

	if (stmt.type === 'void') {
		diagnostics.push({
			message: "Variables cannot have type 'void'",
			range: stmt.typeRange,
			severity: 'error',
		});
	}

	if (stmt.initializer) {
		diagnostics.push(
			...checkExpression(stmt.initializer, enclosingFunction, program, symbolTable, locals)
		);
	}

	locals.set(stmt.name, stmt.type);
	return diagnostics;
}

function checkAssign(
	stmt: { name: string; nameRange: SourceRange; value: Expression },
	enclosingFunction: FunctionDecl,
	program: Program,
	symbolTable: SymbolTable,
	locals: Map<string, TypeName>
): AnalysisDiagnostic[] {
	const diagnostics = checkExpression(stmt.value, enclosingFunction, program, symbolTable, locals);
	const symbolType = locals.get(stmt.name) ?? lookupLocalOrGlobal(stmt.name, enclosingFunction, symbolTable)?.type;

	if (!symbolType) {
		diagnostics.push({
			message: `Undefined identifier '${stmt.name}'`,
			range: stmt.nameRange,
			severity: 'error',
		});
	}

	return diagnostics;
}

function checkReturn(stmt: ReturnStmt, enclosingFunction: FunctionDecl): AnalysisDiagnostic[] {
	const diagnostics: AnalysisDiagnostic[] = [];
	const returnType = enclosingFunction.type;

	if (returnType === 'void' && stmt.value) {
		diagnostics.push({
			message: "Void functions cannot return a value",
			range: stmt.range,
			severity: 'error',
		});
	}

	if (returnType !== 'void' && !stmt.value) {
		diagnostics.push({
			message: `Function '${enclosingFunction.name}' must return a value`,
			range: stmt.range,
			severity: 'error',
		});
	}

	return diagnostics;
}

function checkExpression(
	expr: Expression,
	enclosingFunction: FunctionDecl,
	program: Program,
	symbolTable: SymbolTable,
	locals: Map<string, TypeName>
): AnalysisDiagnostic[] {
	switch (expr.kind) {
		case 'IdentifierExpr': {
			if (locals.has(expr.name)) {
				return [];
			}
			const symbol = lookupLocalOrGlobal(expr.name, enclosingFunction, symbolTable);
			if (!symbol) {
				return [{
					message: `Undefined identifier '${expr.name}'`,
					range: expr.nameRange,
					severity: 'error',
				}];
			}
			return [];
		}
		case 'BinaryExpr':
			return [
				...checkExpression(expr.left, enclosingFunction, program, symbolTable, locals),
				...checkExpression(expr.right, enclosingFunction, program, symbolTable, locals),
			];
		case 'UnaryExpr':
			return checkExpression(expr.operand, enclosingFunction, program, symbolTable, locals);
		case 'CallExpr': {
			const diagnostics = [
				...checkExpression(expr.callee, enclosingFunction, program, symbolTable, locals),
			];
			for (const arg of expr.args) {
				diagnostics.push(...checkExpression(arg, enclosingFunction, program, symbolTable, locals));
			}
			if (expr.callee.kind === 'IdentifierExpr') {
				const fn = lookupFunction(symbolTable, expr.callee.name);
				if (!fn) {
					diagnostics.push({
						message: `Undefined function '${expr.callee.name}'`,
						range: expr.callee.nameRange,
						severity: 'error',
					});
				}
			}
			return diagnostics;
		}
		case 'LiteralExpr':
			return [];
	}
}

function lookupLocalOrGlobal(
	name: string,
	enclosingFunction: FunctionDecl,
	symbolTable: SymbolTable
): { type: TypeName; nameRange: SourceRange } | undefined {
	const param = enclosingFunction.params.find((candidate) => candidate.name === name);
	if (param) {
		return { type: param.type, nameRange: param.nameRange };
	}
	const fn = lookupFunction(symbolTable, name);
	if (fn) {
		return { type: fn.type, nameRange: fn.nameRange };
	}
	return undefined;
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
