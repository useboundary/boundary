# Boundary

**NemoClaw controls what your AI agent can do. Boundary controls what it wrote.**

Enforce your AGENTS.md rules against AI-generated git diffs before they merge.

## Install
```bash
npm install -g boundary-cli
```

## Usage
```bash
boundary check --rules AGENTS.md --diff diff.patch
```

## How it works

Boundary reads your AGENTS.md, parses your rules into typed policy, and evaluates them against a git diff. Exit 0 if clean. Exit 1 if violations found.

Works as a GitHub Actions step. Zero runtime dependencies. MIT license.

## Sample output
```
[CRITICAL] Never log personal information
  File:  logger.ts:6
  Why:   console.log(user.email) — PII in logs

[HIGH] Do not modify /billing  
  File:  billing/pricing.ts
  Why:   File matches restricted pattern "/billing"
```

## GitHub Actions
```yaml
- run: boundary check --rules AGENTS.md --diff diff.patch
```
