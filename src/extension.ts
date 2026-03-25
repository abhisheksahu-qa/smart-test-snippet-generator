import * as vscode from 'vscode';

// This function runs when extension is activated
export function activate(context: vscode.ExtensionContext) {

    const disposable = vscode.commands.registerCommand('smartSnippet.generate', () => {

        const editor = vscode.window.activeTextEditor;

        if (!editor) {
            return;
        }

        const selection = editor.selection;
        const text = editor.document.getText(selection);

        // Simple rule: convert page.click('Login') to role-based locator
        const match = text.match(/page\.click\(['"](.*)['"]\)/);

        if (match) {
            const label = match[1];

            const newText = `await page.getByRole('button', { name: '${label}' }).click();`;

            editor.edit(editBuilder => {
                editBuilder.replace(selection, newText);
            });
        } else {
            vscode.window.showInformationMessage('No valid Playwright click found');
        }

    });

    context.subscriptions.push(disposable);
}

// Required deactivate function
export function deactivate() {}