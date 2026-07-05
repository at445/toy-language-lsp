import {
	Block,
	FunctionDecl,
	Program,
	SourceRange,
	Statement,
	VarDecl,
} from '../language/ast';

export function findDefinitionRange(
	program: Program,
	offset: number,
	name: string
): SourceRange | undefined {
	const enclosingFunction = findEnclosingFunction(program, offset);

	if (enclosingFunction) {
		for (const param of enclosingFunction.params) {
			if (param.name === name && containsOffset(param.nameRange, offset)) {
				return param.nameRange;
			}
		}

		const local = findLocalBinding(enclosingFunction.body, offset, name);
		if (local) {
			return local;
		}

		for (const param of enclosingFunction.params) {
			if (param.name === name) {
				return param.nameRange;
			}
		}
	}

	for (const fn of program.functions) {
		if (fn.name === name) {
			return fn.nameRange;
		}
	}

	return undefined;
}

function findLocalBinding(block: Block, offset: number, name: string): SourceRange | undefined {
	const visible = collectVisibleBindings(block, offset);
	const binding = visible.get(name);
	return binding?.nameRange;
}

function collectVisibleBindings(
	block: Block,
	offset: number
): Map<string, VarDecl> {
	const bindings = new Map<string, VarDecl>();

	for (const stmt of block.statements) {
		if (stmt.range.start > offset) {
			break;
		}

		if (stmt.kind === 'VarDecl') {
			if (stmt.range.start <= offset) {
				bindings.set(stmt.name, stmt);
			}
			continue;
		}

		if (stmt.kind === 'Block' && containsOffset(stmt.range, offset)) {
			return collectVisibleBindings(stmt, offset);
		}

		if (stmt.kind === 'IfStmt') {
			if (containsOffset(stmt.thenBranch.range, offset)) {
				return collectVisibleBindingsFromStatement(stmt.thenBranch, bindings, offset);
			}
			if (stmt.elseBranch && containsOffset(stmt.elseBranch.range, offset)) {
				return collectVisibleBindingsFromStatement(stmt.elseBranch, bindings, offset);
			}
		}

		if (stmt.kind === 'WhileStmt' && containsOffset(stmt.body.range, offset)) {
			return collectVisibleBindingsFromStatement(stmt.body, bindings, offset);
		}
	}

	return bindings;
}

function collectVisibleBindingsFromStatement(
	stmt: Statement,
	outerBindings: Map<string, VarDecl>,
	offset: number
): Map<string, VarDecl> {
	if (stmt.kind === 'Block') {
		const merged = new Map(outerBindings);
		for (const [name, decl] of collectVisibleBindings(stmt, offset)) {
			merged.set(name, decl);
		}
		return merged;
	}

	if (stmt.kind === 'IfStmt') {
		if (containsOffset(stmt.thenBranch.range, offset)) {
			return collectVisibleBindingsFromStatement(stmt.thenBranch, outerBindings, offset);
		}
		if (stmt.elseBranch && containsOffset(stmt.elseBranch.range, offset)) {
			return collectVisibleBindingsFromStatement(stmt.elseBranch, outerBindings, offset);
		}
	}

	if (stmt.kind === 'WhileStmt' && containsOffset(stmt.body.range, offset)) {
		return collectVisibleBindingsFromStatement(stmt.body, outerBindings, offset);
	}

	return outerBindings;
}

function findEnclosingFunction(program: Program, offset: number): FunctionDecl | undefined {
	for (const fn of program.functions) {
		if (containsOffset(fn.range, offset)) {
			return fn;
		}
	}
	return undefined;
}

function containsOffset(range: SourceRange, offset: number): boolean {
	return offset >= range.start && offset <= range.end;
}
