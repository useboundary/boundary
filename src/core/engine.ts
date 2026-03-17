import { Rule, DiffFile, Violation, EvaluationResult } from "./types";

function matchesPathPattern(filePath: string, pattern: string): boolean {
  const norm = filePath.replace(/^\//, "");
  const pat = pattern.replace(/^\//, "");
  if (norm === pat) return true;
  if (norm.startsWith(pat + "/") || norm.startsWith(pat)) return true;
  const regexStr = pat
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "(.+)")
    .replace(/\*/g, "([^/]+)");
  try {
    const re = new RegExp(`^${regexStr}(/.*)?$`);
    return re.test(norm);
  } catch {
    return false;
  }
}

function evaluatePathRule(rule: Rule, file: DiffFile): Violation | null {
  if (!rule.pathPatterns || rule.pathPatterns.length === 0) return null;
  for (const pattern of rule.pathPatterns) {
    if (matchesPathPattern(file.path, pattern)) {
      return {
        rule_id: rule.rule_id,
        rule_text: rule.rule_text,
        severity: rule.severity,
        file_path: file.path,
        explanation: `File path "${file.path}" matches restricted pattern "${pattern}"`,
      };
    }
  }
  return null;
}

function evaluatePatternRule(rule: Rule, file: DiffFile): Violation[] {
  if (!rule.linePatterns || rule.linePatterns.length === 0) return [];
  const violations: Violation[] = [];
  for (const added of file.addedLines) {
    for (const regex of rule.linePatterns) {
      if (regex.test(added.content)) {
        const snippet = added.content.trim().slice(0, 120);
        violations.push({
          rule_id: rule.rule_id,
          rule_text: rule.rule_text,
          severity: rule.severity,
          file_path: file.path,
          line: added.lineNumber,
          explanation: `Line matches forbidden pattern: \`${snippet}\``,
        });
        break;
      }
    }
  }
  return violations;
}

interface SemanticHeuristic {
  matchesRuleText: (text: string) => boolean;
  linePatterns: RegExp[];
  explain: (snippet: string) => string;
}

const SEMANTIC_HEURISTICS: SemanticHeuristic[] = [
  {
    matchesRuleText: (t) => /sql/i.test(t) || /database\s+query/i.test(t),
    linePatterns: [/\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER)\b/i],
    explain: (s) => `Detected SQL-like query in added line: \`${s}\``,
  },
  {
    matchesRuleText: (t) => /\bpii\b/i.test(t) || /personal.?info/i.test(t) || /sensitive.?data/i.test(t),
    linePatterns: [/console\.(log|warn|error|info)\s*\(.*\b(email|phone|ssn|password|dob)\b/i],
    explain: (s) => `Possible PII exposure in log statement: \`${s}\``,
  },
];

function evaluateSemanticRule(rule: Rule, file: DiffFile): Violation[] {
  const violations: Violation[] = [];
  for (const heuristic of SEMANTIC_HEURISTICS) {
    if (!heuristic.matchesRuleText(rule.rule_text)) continue;
    for (const added of file.addedLines) {
      for (const pattern of heuristic.linePatterns) {
        if (pattern.test(added.content)) {
          const snippet = added.content.trim().slice(0, 120);
          violations.push({
            rule_id: rule.rule_id,
            rule_text: rule.rule_text,
            severity: rule.severity,
            file_path: file.path,
            line: added.lineNumber,
            explanation: heuristic.explain(snippet),
          });
          break;
        }
      }
    }
  }
  return violations;
}

export function evaluate(rules: Rule[], diffFiles: DiffFile[]): EvaluationResult {
  const violations: Violation[] = [];
  for (const file of diffFiles) {
    for (const rule of rules) {
      switch (rule.type) {
        case "path": {
          const v = evaluatePathRule(rule, file);
          if (v) violations.push(v);
          break;
        }
        case "pattern": {
          violations.push(...evaluatePatternRule(rule, file));
          break;
        }
        case "semantic": {
          violations.push(...evaluateSemanticRule(rule, file));
          break;
        }
      }
    }
  }
  return { violations, filesChecked: diffFiles.length, rulesApplied: rules.length };
}
