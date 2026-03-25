![Smart Test Snippet Generator Banner](https://raw.githubusercontent.com/abhisheksahu-qa/smart-test-snippet-generator/main/images/banner.png)
![Smart Test Snippet Generator Banner](images/banner.png)
# Smart Test Snippet Generator

Simple VS Code extension to convert Playwright click into role-based locator.

## Example

Input:
await page.click('Login');

Output:
await page.getByRole('button', { name: 'Login' }).click();

## How to use

1. Select the line
2. Press Ctrl+Shift+P
3. Run: Generate Smart Snippet
