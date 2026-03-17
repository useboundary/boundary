import * as fs from "fs";
import * as path from "path";
import { Rule, Severity } from "./types";

const CRITICAL_KEYWORDS = ["never","must not","critical","prohibited","forbidden","strictly","absolutely"];
const HIGH_KEYWORDS = ["do not","don't","no ","cannot","should not","shouldn't","restricted","disallow"];

function inferSeverity(text: string): Severity {
  const lower = text.toLowerCase();
  if (CRITICAL_KEYWORDS.some((kw) => lower.includes(kw))) return "critical";
  if (HIGH_KEYWORDS.some((kw) => lower.includes(kw))) return "high";
  return "high";
}

const PATH_TRIGGERS = [
  /do not (?:modify|touch|edit|change|update)\s+([\/\w\.\-\*]+)/i,
  /never (?:modify|touch|edit|change|update)\s+([\/\w\.\-\*]+)/i,
  /restricted[:\s]+([\/\w\.\-\*]+)/i,
  /(?:keep|leave)\s+([\/\w\.\-\*]+)\s+(?:unchanged|untouched|read.?only)/i,
];

interface PatternRuleDefinition {
  triggers: RegExp[];
  linePatterns: RegExp[];
  label: string;
}

const PATTERN_RULE_DEFINITIONS: PatternRuleDefinition[] = [
  {
    triggers: [/no\s+raw\s+sql/i, /avoid\s+(?:raw\s+)?sql/i, /don'?t\s+(?:write|use)\s+(?:raw\s+)?sql/i],
    linePatterns: [/\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|TRUNCATE)\b\s+.{0,80}/i, /\bFROM\s+\w+/i],
    label: "raw SQL",
  },
  {
    triggers: [/(?:do not|don'?t|never|no)\s+log\s+(?:pii|personal|sensitive|private|user\s+data)/i, /avoid\s+logging\s+(?:pii|sensitive|personal|private)/i],
    linePatterns: [/console\.(log|warn|error|info|debug)\s*\(.*(?:email|password|ssn|credit.?card|phone|address|dob|birth|social.?security|token|secret|api.?key)/i, /console\.(log|warn|error|info|debug)\s*\(.*user\.(email|password|phone|ssn|address)/i],
    label: "PII logging",
  },
  {
    triggers: [/no\s+(?:hard.?coded\s+)?secrets/i, /(?:do not|don'?t|never)\s+(?:hard.?code|commit|store)\s+(?:secrets|credentials|api.?keys?|passwords?)/i],
    linePatterns: [/(?:password|passwd|secret|api.?key|auth.?token|access.?token)\s*=\s*["'][^"']{4,}/i, /(?:AWS|GITHUB|STRIPE|SENDGRID|TWILIO)_(?:SECRET|KEY|TOKEN)\s*=\s*["'][^"']+["']/i],
    label: "hardcoded secrets",
  },
  {
    triggers: [/no\s+console\.log/i, /(?:do not|don'?t|never|remove)\s+console\.log/i],
    linePatterns: [/console\.(log|debug)\s*\(/i],
    label: "console.log",
  },
  {
    triggers: [/no\s+(?:use\s+of\s+)?eval\b/i, /(?:do not|don'?t|never)\s+use\s+eval/i],
    linePatterns: [/\beval\s*\(/i, /new\s+Function\s*\(/i],
    label: "eval() usage",
  },
];

function extractPathPatterns(text: string): string[] {
  const patterns: string[] = [];
  for (const trigger of PATH_TRIGGERS) {
    const match = trigger.exec(text);
    if (match && match[1]) patterns.push(match[1].trim());
  }
  if (patterns.length === 0) {
    const pathMatch = text.match(/([\/\w][\w\/\.\-]+\/?)/g);
    if (pathMatch) {
      const candidates = pathMatch.filter((p) => p.startsWith("/") || p.includes("/"));
      patterns.push(...candidates);
    }
  }
  return patterns;
}

function isPathRule(text: string): boolean {
  return PATH_TRIGGERS.some((t) => t.test(text));
}

function isPatternRule(text: string): PatternRuleDefinition | null {
  for (const def of PATTERN_RULE_DEFINITIONS) {
    if (def.triggers.some((t) => t.test(text))) return def;
  }
  return null;
}

let ruleCounter = 0;
function nextId(): string {
  return `RULE-${String(++ruleCounter).padStart(3, "0")}`;
}

export function parseRulesFromText(rawText: string): Rule[] {
  const rules: Rule[] = [];
  const lines = rawText
    .split("\n")
    .map((l) => l.replace(/^[\s\-\*\>]+/, "").trim())
    .filter((l) => l.length > 5 && !l.startsWith("#"));

  for (const line of lines) {
    const severity = inferSeverity(line);
    if (isPathRule(line)) {
      const pathPatterns = extractPathPatterns(line);
      if (pathPatterns.length > 0) {
        rules.push({ rule_id: nextId(), rule_text: line, severity, type: "path", pathPatterns });
        continue;
      }
    }
    const patternDef = isPatternRule(line);
    if (patternDef) {
      rules.push({ rule_id: nextId(), rule_text: line, severity, type: "pattern", linePatterns: patternDef.linePatterns });
      continue;
    }
    if (/\b(no|never|don'?t|do not|avoid|must not|prohibited|forbidden)\b/i.test(line)) {
      rules.push({ rule_id: nextId(), rule_text: line, severity, type: "semantic" });
    }
  }
  return rules;
}

export function loadRulesFromFile(filePath: string): Rule[] {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) throw new Error(`Rules file not found: ${abs}`);
  const raw = fs.readFileSync(abs, "utf-8");
  return parseRulesFromText(raw);
}

export const SUPPORTED_RULE_FILES = ["AGENTS.md", ".cursorrules", ".github/copilot-instructions.md"];

export function discoverAndLoadRules(repoRoot: string): Rule[] {
  const all: Rule[] = [];
  for (const rel of SUPPORTED_RULE_FILES) {
    const abs = path.join(repoRoot, rel);
    if (fs.existsSync(abs)) all.push(...loadRulesFromFile(abs));
  }
  return all;
}
