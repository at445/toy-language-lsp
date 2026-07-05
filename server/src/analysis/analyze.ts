import { Program } from '../language/ast';
import { lex } from '../language/lexer';
import { parse } from '../language/parser';
import { buildSymbolTable, SymbolTable } from './symbols';
import { collectDiagnostics, AnalysisDiagnostic } from './diagnostics';

export interface DocumentAnalysis {
	program: Program | undefined;
	symbolTable: SymbolTable | undefined;
	diagnostics: AnalysisDiagnostic[];
}

export function analyzeDocument(text: string): DocumentAnalysis {
	const lexResult = lex(text);
	const parseResult = parse(lexResult.tokens);
	const symbolTable = parseResult.program ? buildSymbolTable(parseResult.program) : undefined;
	const diagnostics = collectDiagnostics(
		parseResult.program,
		symbolTable,
		lexResult.errors,
		parseResult.errors
	);

	return {
		program: parseResult.program,
		symbolTable,
		diagnostics,
	};
}
