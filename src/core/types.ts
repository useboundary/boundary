export type RuleType = "path" | "pattern" | "semantic";
export type Severity = "low" | "medium" | "high" | "critical";

export interface Rule {
  rule_id: string;
  rule_text: string;
  severity: Severity;
  type: RuleType;
  pathPatterns?: string[];
  linePatterns?: RegExp[];
}

export interface DiffFile {
  path: string;
  addedLines: Array<{ lineNumber: number; content: string }>;
}

export interface Violation {
  rule_id: string;
  rule_text: string;
  severity: Severity;
  file_path: string;
  line?: number;
  explanation: string;
}

export interface EvaluationResult {
  violations: Violation[];
  filesChecked: number;
  rulesApplied: number;
}
