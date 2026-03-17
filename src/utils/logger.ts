const NO_COLOR = process.env.NO_COLOR === "1" || process.env.TERM === "dumb";

const c = {
  reset: NO_COLOR ? "" : "\x1b[0m",
  bold: NO_COLOR ? "" : "\x1b[1m",
  dim: NO_COLOR ? "" : "\x1b[2m",
  red: NO_COLOR ? "" : "\x1b[31m",
  yellow: NO_COLOR ? "" : "\x1b[33m",
  cyan: NO_COLOR ? "" : "\x1b[36m",
  green: NO_COLOR ? "" : "\x1b[32m",
  magenta: NO_COLOR ? "" : "\x1b[35m",
  bgRed: NO_COLOR ? "" : "\x1b[41m",
};

export const colours = c;

export function severityColour(severity: string): string {
  switch (severity) {
    case "critical": return `${c.bgRed}${c.bold} CRITICAL ${c.reset}`;
    case "high": return `${c.red}${c.bold}[HIGH]${c.reset}`;
    case "medium": return `${c.yellow}${c.bold}[MEDIUM]${c.reset}`;
    case "low": return `${c.cyan}${c.bold}[LOW]${c.reset}`;
    default: return `[${severity.toUpperCase()}]`;
  }
}

export function log(msg: string): void { process.stdout.write(msg + "\n"); }
export function err(msg: string): void { process.stderr.write(msg + "\n"); }
export function divider(): void { log(`${c.dim}${"─".repeat(60)}${c.reset}`); }
export function header(text: string): void { log(`\n${c.bold}${c.cyan}${text}${c.reset}`); }
