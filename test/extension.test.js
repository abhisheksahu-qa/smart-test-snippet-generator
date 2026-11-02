const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const fs = require('node:fs');
const path = require('node:path');

function extensionHarness() {
  const commands = new Map();
  const warnings = [];
  const infos = [];
  const opened = [];
  const picks = [];
  const diagnosticItems = [];
  const base = path.join(__dirname, '..', 'examples');
  const html = fs.readFileSync(path.join(base, 'registration.html'), 'utf8');
  const spec = fs.readFileSync(path.join(base, 'registration.spec.ts'), 'utf8');
  const htmlUri = { toString: () => 'file:///registration.html' };
  const specUri = { toString: () => 'file:///registration.spec.ts' };
  const specDoc = { languageId: 'typescript', uri: specUri, getText: () => spec, lineAt: () => ({ text: '' }) };
  const htmlDoc = { languageId: 'html', uri: htmlUri, getText: () => html };
  const editor = { document: specDoc, selection: { active: {line: 3,character:0} }, edit: async () => true };
  const mock = {
    commands: {registerCommand: (name, cb) => {commands.set(name, cb); return {dispose(){}};}},
    languages: {createDiagnosticCollection: () => ({dispose(){}, set(uri,ds){diagnosticItems.push(ds)}, delete(){}})},
    workspace: {
      textDocuments: [specDoc, htmlDoc], findFiles: async () => [htmlUri],
      asRelativePath: () => 'examples/registration.html',
      openTextDocument: async arg => arg === htmlUri ? htmlDoc : { languageId: 'typescript', getText: () => arg.content, uri: specUri },
      onDidChangeTextDocument: () => ({dispose(){}}), onDidCloseTextDocument: () => ({dispose(){}})
    },
    window: {
      activeTextEditor: editor,
      showInformationMessage: async msg => {infos.push(msg);},
      showWarningMessage: async msg => {warnings.push(msg);},
      showQuickPick: async options => { picks.push(options); return options[0]; },
      showTextDocument: async doc => {opened.push(doc); return editor;}
    },
    Position: class {constructor(line, character) {this.line=line; this.character=character;}},
    Range: class {constructor(start,end){this.start=start;this.end=end;}},
    Diagnostic: class {constructor(range,message,severity){this.range=range;this.message=message;this.severity=severity;}},
    DiagnosticSeverity: {Information: 2}, ViewColumn: {Beside:-2}
  };
  const origLoad=Module._load;
  Module._load=function(req, parent, isMain) { if (req==='vscode') return mock; return origLoad.apply(this,arguments); };
  let ext;
  try {delete require.cache[require.resolve('../out/extension.js')]; ext=require('../out/extension.js');}
  finally {Module._load=origLoad;}
  ext.activate({subscriptions:[]});
  return {commands,warnings,infos,opened,picks,diagnosticItems};
}

test('registers original and new commands', () => {
  const h=extensionHarness();
  assert.ok(h.commands.has('smartSnippet.generate'));
  assert.ok(h.commands.has('smartSnippet.findGaps'));
});

test('new command discovers and previews suggested gaps', async () => {
  const h=extensionHarness();
  await h.commands.get('smartSnippet.findGaps')();
  assert.equal(h.opened.length,1);
  assert.match(h.opened[0].getText(), /Potential missing checks: 5/);
  assert.match(h.opened[0].getText(), /invalid email format/);
  assert.equal(h.picks.length,2);
  assert.equal(h.picks[1].length,6); // 5 suggestions + Preview All
  assert.match(h.diagnosticItems[0][0].message, /5 potential/);
});
