#!/usr/bin/env node
// Fast, zero-dependency staged secret & sensitive-file guard.
// Runs in `.githooks/pre-commit` alongside `gitleaks` so `.env.local` and API keys are
// always blocked even on machines where `gitleaks` has not been installed yet.
import { execFileSync } from 'node:child_process';

const FORBIDDEN_FILES = [
  /(^|\/)\.env$/i,
  /(^|\/)\.env\.local$/i,
  /(^|\/)\.env\.[^/]+\.local$/i,
  /(^|\/)\.env\.(development|production|staging|test)$/i,
  /\.(pem|key|p12|pfx|keystore)$/i,
  /(^|\/)id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
];

const ALLOWLIST_PATHS = [
  /^\.env\.example$/,
  /^scripts\/check-secrets\.mjs$/,
  /^\.gitleaks\.toml$/,
];

const SECRET_PATTERNS = [
  { name: 'Anthropic API key', regex: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/ },
  { name: 'OpenAI API key', regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/ },
  { name: 'AWS Access Key ID', regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: 'GitHub Token', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{22,}\b/ },
  { name: 'Google API key', regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'Slack token', regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  { name: 'Private key block', regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/ },
  {
    name: 'Populated ANTHROPIC_API_KEY / VITE_MML_API_KEY',
    regex: /^\+\s*(?:ANTHROPIC_API_KEY|VITE_MML_API_KEY)\s*=\s*["']?(?!your_|replace_|example|placeholder|<|\s*$)[^\s"'#]{12,}/,
  },
];

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
}

const stagedFiles = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR'])
  .split('\n')
  .map(s => s.trim())
  .filter(Boolean);

const issues = [];

for (const file of stagedFiles) {
  if (ALLOWLIST_PATHS.some(re => re.test(file))) continue;
  if (FORBIDDEN_FILES.some(re => re.test(file))) {
    issues.push(`Forbidden secret/env file staged: ${file}`);
  }
}

for (const file of stagedFiles) {
  if (ALLOWLIST_PATHS.some(re => re.test(file))) continue;
  let diff = '';
  try {
    diff = git(['diff', '--cached', '-U0', '--', file]);
  } catch {
    continue;
  }
  let lineNo = 0;
  for (const line of diff.split('\n')) {
    const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
    if (hunk) {
      lineNo = Number(hunk[1]) - 1;
      continue;
    }
    if (line.startsWith('+++') || !line.startsWith('+')) continue;
    lineNo++;
    for (const rule of SECRET_PATTERNS) {
      if (rule.regex.test(line)) {
        issues.push(`${file}:${lineNo} — potential ${rule.name}`);
      }
    }
  }
}

if (issues.length) {
  console.error('\n[secret-guard] Commit blocked — potential secrets or forbidden env files detected:\n');
  for (const issue of issues) console.error(`  - ${issue}`);
  console.error('\nRemove the secret/file from the staging area (`git reset HEAD <file>`) before committing.\n');
  process.exit(1);
}
