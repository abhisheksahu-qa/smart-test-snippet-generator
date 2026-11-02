# Changelog

## 0.1.0 — Smart Test Gap Advisor

- Added **Smart Snippet: Find Potential Test Gaps** command for open Playwright JS/TS tests.
- Reads a selected local HTML file and suggests native-validation tests for `required`, `type=email`, and numeric `min`/`max` attributes.
- Shows source evidence and provides a preview or insert-at-cursor option.
- Shows one informational editor diagnostic, refreshing when the current test or linked HTML changes.
- Avoids claiming live-browser verification or comprehensive test-suite coverage.
- Retained all five existing action conversions.
- Repaired README formatting and added sample HTML/Playwright files and automated analyzer tests.

## 0.0.4

Added support for common Playwright actions:
- `page.click()`
- `page.fill()`
- `page.check()`
- `page.hover()`
- `page.locator()`

Updated README with clearer usage, problem statement, and before/after examples.

## 0.0.3

Updated banner and marketplace presentation.

## 0.0.2

Updated icon and banner support.

## 0.0.1

Initial version.
