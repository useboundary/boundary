#!/usr/bin/env node
import { loadRulesFromFile, discoverAndLoadRules } from "../core/rules";
import { parseDiffFromFile } from "../core/parser";
import { evaluate } from "../core/engine";
import { Violation } from "../core/types";
import { log, err, divider, header, severityColour, colours as c } from "../utils/logger";

interface CliOptions {
  rulesFile?: string;
  diffFile?: string;
  autoDiscover?: boolean;
  repoRoot?: string;
  format: "text" | "json";
  failOnSeverity: "critical" | "high" | "medium" | "low" | "none";
}

function parseArgs(argv: string[]): CliOptions {
  const args = argv.slice(2);
  const opts: CliOptions = { format: "text", failOnSeverity: "high" };
  let i = 0;
  while (i < args.length) {
    switch (args[i]) {
      case "check": i++; break;
      case "--rules": opts.rulesFile = args[++i]; i++; break;
      case "--diff": opts.diffFile = args[++i]; i++; break;
      case "--auto-discover": opts.autoDiscover = true; i++; break;
      case "--repo-root": opts.repoRoot = args[++i]; i++; break;
      case "--format": opts.format = args[++i] as "text" | "json"; i++; break;
      case "--fail-on": opts.failOnSeverity = args[++i] as CliOptions["failOnSeverity"]; i++; break;
      case "--help": case "-h": printHelp(); process.exit(0);
      default: i++;
    }
  }
  return opts;
}

function printHelp(): void {
  log(`
${c.bold}boundary${c.reset} — enforce repo rules against a git diff

USAGE
  boundary check --rules <file> --diff <patch-file> [options]

OPTIONS
  --rules <file>        Path to rules file (AGENTS.md, .cursorrules, etc.)
  --diff  <file>        Path to unified diff file (.patch)
  --auto-discover       Auto-discover rule files
  --format <fmt>        text (default) | json
  --fail-on <severity>  critical | high (default) | medium | low | none
  --help                Show this help
`);
}

const SEVERITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

function renderTextOutput(violations: Violation[], filesChecked: number, rulesApplied: number): void {
  header("Boundary — Policy Check");
  log(`${c.dim}Files checked: ${filesChecked}  Rules applied: ${rulesApplied}${c.reset}`);
  divider();
  if (violations.length === 0) {
    log(`\n${c.green}${c.bold}✓ No violations found.${c.reset}\n`);
    return;
  }
  const sorted = [...violations].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9));
  for (const v of sorted) {
    log("");
    log(`${severityColour(v.severity)} ${c.bold}${v.rule_text}${c.reset}`);
    log(`  ${c.dim}Rule:${c.reset}  ${c.magenta}${v.rule_id}${c.reset}`);
    log(`  ${c.dim}File:${c.reset}  ${c.cyan}${v.file_path}${v.line ? `:${v.line}` : ""}${c.reset}`);
    log(`  ${c.dim}Why:${c.reset}   ${v.explanation}`);
  }
  divider();
  log(`\n${c.red}${c.bold}✗ ${violations.length} violation${violations.length !== 1 ? "s" : ""} found.${c.reset}\n`);
}

function renderJsonOutput(violations: Violation[], filesChecked: number, rulesApplied: number): void {
  log(JSON.stringify({ summary: { filesChecked, rulesApplied, violationCount: violations.length, passed: violations.length === 0 }, violations }, null, 2));
}

function shouldFail(violations: Violation[], threshold: CliOptions["failOnSeverity"]): boolean {
  if (threshold === "none") return false;
  const thresholdRank = SEVERITY_ORDER[threshold] ?? 9;
  return violations.some((v) => (SEVERITY_ORDER[v.severity] ?? 9) <= thresholdRank);
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv);
  if (!opts.diffFile) { err(`${c.red}Error: --diff <file> is required.${c.reset}`); process.exit(2); }
  if (!opts.rulesFile && !opts.autoDiscover) { err(`${c.red}Error: provide --rules <file> or --auto-discover.${c.reset}`); process.exit(2); }

  let rules;
  try {
    if (opts.autoDiscover) {
      rules = discoverAndLoadRules(opts.repoRoot ?? process.cwd());
      if (rules.length === 0) { err(`${c.yellow}Warning: no rule files found.${c.reset}`); process.exit(0); }
    } else {
      rules = loadRulesFromFile(opts.rulesFile!);
    }
  } catch (e: any) { err(`${c.red}Error loading rules: ${e.message}${c.reset}`); process.exit(2); }

  let diffFiles;
  try {
    diffFiles = parseDiffFromFile(opts.diffFile);
  } catch (e: any) { err(`${c.red}Error parsing diff: ${e.message}${c.reset}`); process.exit(2); }

  const result = evaluate(rules, diffFiles);

  if (opts.format === "json") {
    renderJsonOutput(result.violations, result.filesChecked, result.rulesApplied);
  } else {
    renderTextOutput(result.violations, result.filesChecked, result.rulesApplied);
  }

  if (shouldFail(result.violations, opts.failOnSeverity)) process.exit(1);
}

main().catch((e) => { err(`Unhandled error: ${e.message}`); process.exit(2); });
