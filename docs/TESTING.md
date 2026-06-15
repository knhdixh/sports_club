# Testing Guide

## Overview
This project uses `vitest` for unit testing and `playwright` for end-to-end testing.

## Running Tests

### Unit Tests
To run unit tests:
```bash
bun test
# or
bun run test
```

To run unit tests in watch mode:
```bash
bun run test:watch
```

### End-to-End Tests
To run E2E tests:
```bash
bun run test:e2e
```

## Test Structure
- `__tests__/`: Contains all unit tests.
- `tests/`: Contains all E2E tests (if applicable).

## Writing Tests
- Use `describe` and `it`/`test` from `vitest`.
- Mock external dependencies where necessary.
- Ensure tests cover both success and error cases.
