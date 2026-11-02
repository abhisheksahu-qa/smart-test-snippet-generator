# Smart Test Snippet Generator v0.1.0 — Simple release guide

Your Marketplace item is **abhisheksahu-qa.smart-test-snippet-generator**. Version 0.1.0 updates that same extension; do NOT publish a new item under another name, because you want to retain your existing install and rating history.

## Step 1 — Back up the original

Keep your original `0.0.4.vsix` safe. This release uses the source recovered from that package.

## Step 2 — Install and verify the new VSIX

1. Download `smart-test-snippet-generator-0.1.0.vsix`.
2. Open VS Code → **Extensions** (`Ctrl+Shift+X`) → **…** → **Install from VSIX…**.
3. Select that file; reload VS Code if asked.
4. From the v0.1.0 source ZIP, open `examples/registration.spec.ts` and run **Smart Snippet: Find Potential Test Gaps** from the Command Palette (`Ctrl+Shift+P`).
5. Choose `examples/registration.html`. Verify five suggestions and preview a snippet.
6. Select the existing original **Generate Smart Snippet** command and test a simple `await page.fill('Email', 'test@example.com');` selection in a scratch file.
7. Only publish after you are satisfied that both features work in your VS Code.

**Important:** The included sample test is a code example, not a complete running Playwright application test. You can preview generated snippets without a Playwright server, but end-to-end validation requires your own running test application.

## Step 3 — Update your GitHub repository

Extract `smart-test-snippet-generator-v0.1.0-source.zip` and copy its project contents into your local cloned repository **without deleting your `.git` folder**.

In the VS Code terminal inside that repository, run:

```bash
npm install
npm run compile
npm test
git add .
git commit -m "Add Smart Test Gap Advisor in v0.1.0"
git push
```

The source archive includes the two new TypeScript files, `package.json` update, tests, sample HTML, corrected README, and CHANGELOG. Do not commit `node_modules` or private Marketplace credentials.

## Step 4 — Publish via the Marketplace (no PAT required when uploading manually)

1. Sign in to [Visual Studio Marketplace publisher management](https://marketplace.visualstudio.com/manage/publishers/).
2. Open publisher **abhisheksahu-qa** and locate **Smart Test Snippet Generator**.
3. Choose the existing extension's **Update** action (not **New Extension**).
4. Upload `smart-test-snippet-generator-0.1.0.vsix` and complete the update.
5. Verify the same public listing shows **0.1.0** and both commands appear in the README.

Alternatively, after installing `@vscode/vsce` and configuring Marketplace authentication, run `vsce publish` from the source folder. Microsoft documents both methods. Avoid placing PATs in files, screenshots, or chats.

## Step 5 — Build verifiable evidence of technical impact

- Keep dated screenshots of release versions, install history, and independent reviews.
- Ask volunteer automation engineers to try the extension on their own *permitted*, non-sensitive sample applications.
- Measure scenario discovery time and valid test cases generated **with and without** the Advisor using the same tasks.
- Save the anonymized comparison method, reproducible code, bug reports, GitHub issues, and external feedback.
- Do not treat installs or star ratings alone as proof of major significance for an EB-1A petition; discuss evidence strategy with your attorney.

## What was actually tested here

The offline TypeScript implementation was compiled with `tsc`, with a local temporary VS Code API type shim because this environment couldn't download npm packages. Eight analyzer tests passed. The VSIX was repackaged from the original VSIX structure and checked as an archive. **A real VS Code Extension Development Host execution, browser run, Marketplace upload, and production release have NOT been performed here.**
