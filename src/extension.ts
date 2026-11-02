import * as vscode from 'vscode';
import { analyzeGaps, AnalysisResult, PotentialGap } from './gapAdvisor';

interface Session { htmlUri: vscode.Uri; html: string }

export function activate(context: vscode.ExtensionContext) {
  const diagnostics = vscode.languages.createDiagnosticCollection('smartTestGapAdvisor');
  const sessions = new Map<string, Session>();
  context.subscriptions.push(diagnostics);

  // Preserve the existing v0.0.4 command and its action conversions.
  context.subscriptions.push(vscode.commands.registerCommand('smartSnippet.generate', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) { vscode.window.showInformationMessage('Open a file and select a Playwright line first.'); return; }
    const selection = editor.selection;
    const text = editor.document.getText(selection).trim();
    if (!text) { vscode.window.showInformationMessage('Please select a supported Playwright line.'); return; }
    let newText = '';
    const clickMatch = text.match(/await\s+page\.click\(['"`](.+?)['"`]\);?/);
    if (clickMatch) { newText = `await page.getByRole('button', { name: '${clickMatch[1]}' }).click();`; }
    const fillMatch = text.match(/await\s+page\.fill\(['"`](.+?)['"`]\s*,\s*['"`](.+?)['"`]\);?/);
    if (fillMatch) { newText = `await page.getByLabel('${fillMatch[1]}').fill('${fillMatch[2]}');`; }
    const checkMatch = text.match(/await\s+page\.check\(['"`](.+?)['"`]\);?/);
    if (checkMatch) { newText = `await page.getByLabel('${checkMatch[1]}').check();`; }
    const hoverMatch = text.match(/await\s+page\.hover\(['"`](.+?)['"`]\);?/);
    if (hoverMatch) { newText = `await page.getByText('${hoverMatch[1]}').hover();`; }
    const locatorMatch = text.match(/await\s+page\.locator\(['"`](.+?)['"`]\);?/);
    if (locatorMatch) { newText = `const element = page.locator('${locatorMatch[1]}');`; }
    if (!newText) {
      vscode.window.showInformationMessage('No supported Playwright action found in the selected line.');
      return;
    }
    await editor.edit(editBuilder => editBuilder.replace(selection, newText));
  }));

  function refreshDiagnostic(doc: vscode.TextDocument, html: string): AnalysisResult {
    const result = analyzeGaps(html, doc.getText());
    const range = new vscode.Range(new vscode.Position(0, 0), new vscode.Position(0, 0));
    if (result.gaps.length) {
      const diagnostic = new vscode.Diagnostic(range,
        `Smart Test Gap Advisor: ${result.gaps.length} potential native HTML validation check(s) not recognized in this file. Run "Smart Snippet: Find Potential Test Gaps" to review.`,
        vscode.DiagnosticSeverity.Information);
      diagnostic.source = 'Smart Test Gap Advisor';
      diagnostics.set(doc.uri, [diagnostic]);
    } else {
      diagnostics.delete(doc.uri);
    }
    return result;
  }

  // After the engineer selects an HTML file, re-check the open test when it changes.
  context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(async event => {
    const ownSession = sessions.get(event.document.uri.toString());
    if (ownSession) { refreshDiagnostic(event.document, ownSession.html); }
    for (const [specKey, session] of sessions.entries()) {
      if (session.htmlUri.toString() === event.document.uri.toString()) {
        session.html = event.document.getText();
        const doc = vscode.workspace.textDocuments.find(item => item.uri.toString() === specKey);
        if (doc) { refreshDiagnostic(doc, session.html); }
      }
    }
  }));
  context.subscriptions.push(vscode.workspace.onDidCloseTextDocument(doc => {
    sessions.delete(doc.uri.toString());
    diagnostics.delete(doc.uri);
  }));

  context.subscriptions.push(vscode.commands.registerCommand('smartSnippet.findGaps', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor || !['typescript', 'javascript', 'typescriptreact', 'javascriptreact'].includes(editor.document.languageId)) {
      vscode.window.showInformationMessage('Open a Playwright JavaScript/TypeScript test file before running Gap Advisor.');
      return;
    }
    const files = await vscode.workspace.findFiles('**/*.{html,htm}', '**/{node_modules,dist,build,out,coverage}/**', 80);
    if (!files.length) {
      vscode.window.showWarningMessage('No local HTML form files were found. Add a static .html fixture to your workspace first.');
      return;
    }
    const session = sessions.get(editor.document.uri.toString());
    const options = files.map(uri => ({label: vscode.workspace.asRelativePath(uri), description: 'Local HTML source', uri}));
    const picked = await vscode.window.showQuickPick(options, {
      placeHolder: 'Choose the local HTML form to compare against this Playwright test'
    });
    if (!picked) { return; }
    const htmlDoc = await vscode.workspace.openTextDocument(picked.uri);
    const html = htmlDoc.getText();
    sessions.set(editor.document.uri.toString(), { htmlUri: picked.uri, html });
    const result = refreshDiagnostic(editor.document, html);
    if (!result.candidateCount) {
      vscode.window.showInformationMessage(`No supported native HTML validation rules found. Examined ${result.fieldsExamined} input(s).`);
      return;
    }
    if (!result.gaps.length) {
      vscode.window.showInformationMessage(`${result.candidateCount} supported validation rule(s) identified; all appear potentially covered in this test file. Review manually.`);
      return;
    }
    const choices: Array<vscode.QuickPickItem & { gap?: PotentialGap; all?: boolean }> = [
      { label: '$(eye) Preview all suggested checks', description: `${result.gaps.length} potential gaps`, all: true },
      ...result.gaps.map(gap => ({
        label: `$(lightbulb) ${gap.title}`,
        description: `HTML line ${gap.htmlLine}`,
        detail: `Evidence: ${gap.evidence} · source-backed locator candidate (not browser-verified)`,
        gap
      }))
    ];
    const selection = await vscode.window.showQuickPick(choices, {
      placeHolder: `${result.gaps.length} potential gaps in this file; select one for snippet options`
    });
    if (!selection) { return; }
    if (selection.all) {
      const report = [
        '// SMART TEST GAP ADVISOR — STATIC HTML ANALYSIS',
        `// HTML: ${picked.label}`,
        `// Potential missing checks: ${result.gaps.length}; possibly covered: ${result.possiblyCovered.length}; skipped inputs: ${result.skipped}`,
        '// The extension does not run a browser, confirm labels, or verify application rules.',
        '// Review each check before inserting it INSIDE an existing Playwright test.',
        '',
        ...result.gaps.flatMap(gap => [gap.code, ''])
      ].join('\n');
      await preview(report);
      return;
    }
    const gap = selection.gap;
    if (!gap) { return; }
    const action = await vscode.window.showQuickPick([
      { label: 'Preview suggested code', value: 'preview' },
      { label: 'Insert at cursor in original test', value: 'insert' }
    ], { placeHolder: `Review: ${gap.title}` });
    if (!action) { return; }
    if (action.value === 'preview') {
      await preview(gap.code);
    } else {
      const line = editor.document.lineAt(editor.selection.active.line);
      if (line.text.trim()) {
        vscode.window.showWarningMessage('Place your cursor on a blank line INSIDE an existing test, then run Gap Advisor again.');
        return;
      }
      const indent = line.text.match(/^\s*/)?.[0] || '';
      const formatted = gap.code.split('\n').join('\n' + indent);
      const pos = new vscode.Position(editor.selection.active.line, line.text.length);
      const ok = await editor.edit(editBuilder => editBuilder.insert(pos, formatted + '\n' + indent));
      if (ok) { vscode.window.showInformationMessage('Suggested check inserted. Review expected behavior and run your Playwright test.'); }
    }
  }));
}

async function preview(code: string): Promise<void> {
  const doc = await vscode.workspace.openTextDocument({ language: 'typescript', content: code });
  await vscode.window.showTextDocument(doc, { preview: false, viewColumn: vscode.ViewColumn.Beside });
}

export function deactivate() {}
