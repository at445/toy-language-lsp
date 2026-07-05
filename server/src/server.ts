import {
	createConnection,
	Diagnostic,
	DiagnosticSeverity,
	DocumentDiagnosticReport,
	DocumentDiagnosticReportKind,
	InitializeResult,
	ProposedFeatures,
	TextDocumentPositionParams,
	TextDocumentSyncKind,
	TextDocuments,
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { analyzeDocument, DocumentAnalysis } from './analysis/analyze';
import { AnalysisDiagnostic } from './analysis/diagnostics';
import { findDefinition } from './features/definition';
import { findHover } from './features/hover';

const connection = createConnection(ProposedFeatures.all);
const documents = new TextDocuments(TextDocument);
const analysisCache = new Map<string, DocumentAnalysis>();

connection.onInitialize((): InitializeResult => ({
	capabilities: {
		textDocumentSync: TextDocumentSyncKind.Incremental,
		definitionProvider: true,
		hoverProvider: true,
		diagnosticProvider: {
			interFileDependencies: false,
			workspaceDiagnostics: false,
		},
	},
}));

documents.onDidChangeContent((change) => {
	updateAnalysis(change.document);
});

connection.languages.diagnostics.on(async (params) => {
	const document = documents.get(params.textDocument.uri);
	if (!document) {
		return {
			kind: DocumentDiagnosticReportKind.Full,
			items: [],
		} satisfies DocumentDiagnosticReport;
	}

	const analysis = getAnalysis(document);
	return {
		kind: DocumentDiagnosticReportKind.Full,
		items: analysis.diagnostics.map((item) => toDiagnostic(document, item)),
	} satisfies DocumentDiagnosticReport;
});

connection.onDefinition((params: TextDocumentPositionParams) => {
	const document = documents.get(params.textDocument.uri);
	if (!document) {
		return null;
	}

	const analysis = getAnalysis(document);
	if (!analysis.program) {
		return null;
	}

	return findDefinition(document, analysis.program, params.position);
});

connection.onHover((params) => {
	const document = documents.get(params.textDocument.uri);
	if (!document) {
		return null;
	}

	const analysis = getAnalysis(document);
	if (!analysis.program) {
		return null;
	}

	return findHover(document, analysis.program, params.position);
});

documents.listen(connection);
connection.listen();

function updateAnalysis(document: TextDocument): void {
	analysisCache.set(document.uri, analyzeDocument(document.getText()));
}

function getAnalysis(document: TextDocument): DocumentAnalysis {
	const cached = analysisCache.get(document.uri);
	if (cached) {
		return cached;
	}
	const analysis = analyzeDocument(document.getText());
	analysisCache.set(document.uri, analysis);
	return analysis;
}

function toDiagnostic(document: TextDocument, item: AnalysisDiagnostic): Diagnostic {
	return {
		message: item.message,
		severity: item.severity === 'error' ? DiagnosticSeverity.Error : DiagnosticSeverity.Warning,
		range: {
			start: document.positionAt(item.range.start),
			end: document.positionAt(item.range.end),
		},
		source: 'toylang',
	};
}
