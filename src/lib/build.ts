/**
 * What this build is: the git commit it was made from (with "modified" if the working tree had uncommitted
 * changes) and when it was made. Worked out once per build, so the front page and /version.json always agree;
 * the front page compares the two to tell a visitor whether the page in front of them is the latest deploy.
 */
import { execSync } from 'node:child_process';

function git(cmd: string): string {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

/** The public repo the site is built from: the front page asks GitHub whether main has moved past this build. */
export const REPO = 'fiski/suroguo';

export type BuildInfo = { id: string; commit: string; modified: boolean; built: string };

const commit = git('rev-parse --short HEAD') || 'unknown';
const modified = git('status --porcelain') !== '';
const built = new Date().toISOString();

export const BUILD: BuildInfo = { id: `${commit}${modified ? '+' : ''}@${built}`, commit, modified, built };
