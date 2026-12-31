// Every line of the catalog installs a published version of a public repository of the organization: written the way
// Renovate reads it (the pattern of renovate.json, its only source), pinned to the commit of its version tag.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const FILE = '.claude-plugin/marketplace.json';
const text = readFileSync(FILE, 'utf8');
const plugins = JSON.parse(text).plugins;
const pattern = JSON.parse(readFileSync('renovate.json', 'utf8')).customManagers[0].matchStrings[0];
const lines = [...text.matchAll(new RegExp(pattern, 'g'))].map((m) => m.groups);
const errors = [];
if (!Array.isArray(plugins) || !plugins.length || lines.length !== plugins.length) {
  errors.push(`${plugins?.length ?? 0} plugin(s), ${lines.length} line(s) that Renovate can follow (url, path, ref, sha, in this order)`);
}
for (const p of plugins ?? []) {
  const { source, url, ref, sha } = p.source ?? {};
  if (source !== 'git-subdir' || !/^v\d+\.\d+\.\d+$/.test(ref) || !lines.some((l) => l.packageName === url && l.currentValue === ref && l.currentDigest === sha)) {
    errors.push(`${p.name}: not a published version (git-subdir, vX.Y.Z and its full commit)`);
    continue;
  }
  // an annotated tag has a second line, `^{}`: the commit it points to
  const tags = execFileSync('git', ['ls-remote', url, `refs/tags/${ref}`, `refs/tags/${ref}^{}`], { encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  if (tags.trim().split('\n').pop().split('\t')[0] !== sha) errors.push(`${p.name}: ${ref} is not on commit ${sha}`);
}
for (const e of errors) console.error(e);
if (errors.length) process.exit(1);
console.log(`${plugins.length} plugin(s), each at a published version`);
