# Boundary

**NemoClaw controls what your AI agent can do. Boundary controls what it wrote.**

The missing layer in AI-generated code governance.

---

## The Problem

Jensen announced NemoClaw at GTC yesterday. It sandboxes AI agents at runtime — controls what they can access, what data they can see, what services they can call.

It doesn't control what they wrote.

When your OpenClaw agent opens a PR, NemoClaw's job is done. Everything in that diff is now your problem. Did it touch a restricted directory? Write raw SQL? Log user.email? Hardcode the Stripe key it found in your environment?

That's the gap. Boundary fills it.

---

## How It Works

Boundary reads your `AGENTS.md` (or `.cursorrules` or `.github/copilot-instructions.md`), parses your rules into typed policy, and evaluates them against a git diff before it merges.

- Exit `0` — clean, merges fine
- Exit `1` — violations found, PR blocked

Three rule types are supported:

| Type | Example rule | What it catches |
|------|-------------|-----------------|
| Path | `Do not modify /billing` | Any diff touching that directory |
| Pattern | `No raw SQL` | SELECT, INSERT, FROM in added lines |
| Semantic | `Never log PII` | `console.log(user.email)` |

---

## Install
```bash
cat > README.md << 'EOF'
# Boundary

**NemoClaw controls what your AI agent can do. Boundary controls what it wrote.**

The missing layer in AI-generated code governance.

---

## The Problem

Jensen announced NemoClaw at GTC yesterday. It sandboxes AI agents at runtime — controls what they can access, what data they can see, what services they can call.

It doesn't control what they wrote.

When your OpenClaw agent opens a PR, NemoClaw's job is done. Everything in that diff is now your problem. Did it touch a restricted directory? Write raw SQL? Log user.email? Hardcode the Stripe key it found in your environment?

That's the gap. Boundary fills it.

---

## How It Works

Boundary reads your `AGENTS.md` (or `.cursorrules` or `.github/copilot-instructions.md`), parses your rules into typed policy, and evaluates them against a git diff before it merges.

- Exit `0` — clean, merges fine
- Exit `1` — violations found, PR blocked

Three rule types are supported:

| Type | Example rule | What it catches |
|------|-------------|-----------------|
| Path | `Do not modify /billing` | Any diff touching that directory |
| Pattern | `No raw SQL` | SELECT, INSERT, FROM in added lines |
| Semantic | `Never log PII` | `console.log(user.email)` |

---

## Install
```bash
npm install -g boundary-cli
```

Requires Node 18+. Zero runtime dependencies.

---

## Usage
```bash
boundary check --rules AGENTS.md --diff diff.patch
```

Generate a diff from git:
```bash
git diff HEAD~1 > /tmp/changes.diff
boundary check --rules AGENTS.md --diff /tmp/changes.diff
```

JSON output for pipelines:
```bash
boundary check --rules AGENTS.md --diff diff.patch --format json
```

---

## Sample Output
```
Boundary — Policy Check
Files checked: 4  Rules applied: 9
────────────────────────────────────────────────────────────

 CRITICAL  Never log personal information
  Rule:  RULE-006
  File:  logger.ts:6
  Why:   Line matches forbidden pattern: console.log('User email:', user.email)

[HIGH] Do not modify /billing
  Rule:  RULE-001
  File:  billing/pricing.ts
  Why:   File path matches restricted pattern "/billing"

[HIGH] No raw SQL
  Rule:  RULE-004
  File:  db/query.ts:3
  Why:   Found "SELECT * FROM users WHERE active = true"

✗ 4 violations found.
```

---

## GitHub Actions

Add to `.github/workflows/boundary.yml`:
```yaml
name: Boundary Policy Check
on: pull_request
jobs:
  boundary-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm install -g boundary-cli
      - run: git diff origin/${{ github.base_ref }}...HEAD > /tmp/pr.diff
      - run: boundary check --rules AGENTS.md --diff /tmp/pr.diff
```

Exit code 1 = violations found = PR blocked.

---

## Writing Rules

Plain English in your existing `AGENTS.md`:
```markdown
# Repository Policy

- Do not modify /billing
- Never touch /auth
- No raw SQL
- Do not log PII
- No hardcoded secrets
- Never use eval()
```

No schema. No DSL. No new config format. If you already have an `AGENTS.md`, you're ready.

---

## NemoClaw vs Boundary

| Layer | Tool | What it controls |
|-------|------|-----------------|
| Runtime | NemoClaw / OpenShell | What the agent can access while running |
| Output | **Boundary** | What the agent wrote into your codebase |

Both layers are necessary. Neither replaces the other.

---

## Demo

90-second demo: [Watch on Loom](https://www.loom.com/share/f39eede8d1164b07bea17adb44a6a95c)

---

## License

MIT — free forever for individuals and open source projects.

---

## Status

v0.1.0 — early access. Built by a builder who felt the problem. Issues and PRs welcome.
