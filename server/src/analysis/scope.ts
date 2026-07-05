import {
	Block,
	FunctionDecl,
	Parameter,
	Program,
	SourceRange,
	Statement,
	TensorType,
	VarDecl,
} from '../language/ast';

export function findDefinitionRange(
	program: Program,
	offset: number,
	name: string
): SourceRange | undefined {
	const enclosingFunction = findEnclosingFunction(program, offset);

	if (enclosingFunction) {
		if (enclosingFunction.name === name && containsOffset(enclosingFunction.nameRange, offset)) {
			return enclosingFunction.nameRange;
		}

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
	const bindings = collectVisibleBindings(block, offset);
	const binding = bindings.get(name);
	return binding?.nameRange;
}

function collectVisibleBindings(block: Block, offset: number): Map<string, VarDecl> {
	const bindings = new Map<string, VarDecl>();

	for (const stmt of block.statements) {
		if (stmt.range.start > offset) {
			break;
		}
		if (stmt.kind === 'VarDecl' && stmt.range.start <= offset) {
			bindings.set(stmt.name, stmt);
		}
	}

	return bindings;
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

export function findParameterAtOffset(program: Program, offset: number): Parameter | undefined {
	for (const fn of program.functions) {
		for (const param of fn.params) {
			if (containsOffset(param.nameRange, offset) || (param.tensorType && containsOffset(param.tensorType.range, offset))) {
				return param;
			}
		}
	}
	return undefined;
}

export function findFunctionAtOffset(program: Program, offset: number): FunctionDecl | undefined {
	for (const fn of program.functions) {
		const signatureEnd = fn.body.range.start;
		if (offset >= fn.range.start && offset < signatureEnd) {
			return fn;
		}
	}
	return undefined;
}

export function findReturnTypeAtOffset(program: Program, offset: number): TensorType | undefined {
	for (const fn of program.functions) {
		if (fn.returnType && containsOffset(fn.returnType.range, offset)) {
			return fn.returnType;
		}
	}
	return undefined;
}

export function findVarDeclAtOffset(program: Program, offset: number): VarDecl | undefined {
	for (const fn of program.functions) {
		if (!containsOffset(fn.range, offset)) {
			continue;
		}
		for (const stmt of fn.body.statements) {
			if (stmt.kind === 'VarDecl' && containsOffset(stmt.nameRange, offset)) {
				return stmt;
			}
		}
	}
	return undefined;
}
