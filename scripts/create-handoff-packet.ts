import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

interface Options {
  includeAll: boolean;
  explicitFiles: string[];
  explicitDeletedFiles: string[];
  output?: string;
}

interface PathTransition {
  kind: 'copied' | 'renamed';
  from: string;
  to: string;
}

interface GitChanges {
  changed: string[];
  deleted: string[];
  transitions: PathTransition[];
}

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const requiredContextFiles = [
  '.nvmrc',
  'README.md',
  'package.json',
  'package-lock.json',
  'docs/PROJECT_CONTEXT.md',
  'docs/ARCHITECTURE.md',
  'docs/DECISIONS.md',
  'docs/PROMPT_LIBRARY.md',
  'docs/CHANGELOG.md',
  'docs/NEXT_STEPS.md',
  'docs/REVIEW_CHECKLIST.md',
  'docs/HANDOFF.md',
  'logs/latest-review-summary.md',
  'logs/test-output-latest.txt',
];

const excludedDirectories = new Set([
  '.cache',
  '.git',
  '.tmp',
  '.vite',
  '.vercel',
  'build',
  'coverage',
  'dist',
  'node_modules',
  'playwright-report',
  'test-results',
]);

function parseOptions(args: string[]): Options {
  const options: Options = {
    includeAll: false,
    explicitFiles: [],
    explicitDeletedFiles: [],
  };

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];

    if (argument === '--all') {
      options.includeAll = true;
      continue;
    }

    if (argument === '--file') {
      const file = args[index + 1];
      if (!file) {
        throw new Error('--file requires a project-relative path.');
      }
      options.explicitFiles.push(file);
      index += 1;
      continue;
    }

    if (argument === '--deleted') {
      const file = args[index + 1];
      if (!file) {
        throw new Error('--deleted requires a project-relative path.');
      }
      options.explicitDeletedFiles.push(file);
      index += 1;
      continue;
    }

    if (argument === '--output') {
      const output = args[index + 1];
      if (!output) {
        throw new Error('--output requires a ZIP path.');
      }
      options.output = output;
      index += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${argument}`);
  }

  if (
    options.includeAll &&
    (options.explicitFiles.length > 0 || options.explicitDeletedFiles.length > 0)
  ) {
    throw new Error('Use either --all or explicit --file/--deleted paths, not both.');
  }

  return options;
}

function normalizeProjectPath(input: string): string {
  const absolutePath = isAbsolute(input) ? resolve(input) : resolve(projectRoot, input);
  const rootPrefix = `${resolve(projectRoot)}${sep}`;

  if (absolutePath !== resolve(projectRoot) && !absolutePath.startsWith(rootPrefix)) {
    throw new Error(`Path is outside the project: ${input}`);
  }

  return relative(projectRoot, absolutePath).split(sep).join('/');
}

function isExcluded(projectPath: string): boolean {
  const parts = projectPath.split('/');
  const fileName = parts.at(-1) ?? '';

  return (
    parts.some((part) => excludedDirectories.has(part)) ||
    (parts[0] === 'logs' &&
      parts[1] === 'handoff-packets' &&
      fileName.endsWith('.zip')) ||
    (parts[0] === 'log' && fileName.endsWith('.zip')) ||
    fileName === '.env' ||
    fileName.startsWith('.env.') ||
    fileName === '.DS_Store' ||
    fileName.endsWith('.log') ||
    fileName.endsWith('.tsbuildinfo')
  );
}

function listProjectFiles(directory = projectRoot): string[] {
  const files: string[] = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = join(directory, entry.name);
    const projectPath = normalizeProjectPath(absolutePath);

    if (isExcluded(projectPath)) {
      continue;
    }

    if (entry.isDirectory()) {
      files.push(...listProjectFiles(absolutePath));
    } else if (entry.isFile()) {
      files.push(projectPath);
    }
  }

  return files.sort();
}

function readGitChanges(): GitChanges {
  const result = spawnSync(
    'git',
    ['status', '--porcelain=v1', '-z', '--untracked-files=all'],
    { cwd: projectRoot },
  );

  if (result.status !== 0) {
    throw new Error(
      'Cannot discover changed files without local Git metadata. Use repeated --file options (and --deleted for removed paths) or --all.',
    );
  }

  const records = result.stdout.toString('utf8').split('\0').filter(Boolean);
  const changed: string[] = [];
  const deleted: string[] = [];
  const transitions: PathTransition[] = [];

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    const status = record.slice(0, 2);
    const projectPath = normalizeProjectPath(record.slice(3));

    if (status.includes('R') || status.includes('C')) {
      const sourceRecord = records[index + 1];
      if (!sourceRecord) {
        throw new Error(`Missing source path for Git status ${status}.`);
      }

      const sourcePath = normalizeProjectPath(sourceRecord);
      const kind = status.includes('R') ? 'renamed' : 'copied';

      if (!isExcluded(projectPath)) {
        changed.push(projectPath);
      }
      transitions.push({ kind, from: sourcePath, to: projectPath });
      index += 1;
      continue;
    }

    if (status.includes('D')) {
      deleted.push(projectPath);
    } else if (!isExcluded(projectPath)) {
      changed.push(projectPath);
    }
  }

  return { changed, deleted, transitions };
}

function copyIntoStaging(projectPath: string, stagingDirectory: string): void {
  const source = resolve(projectRoot, projectPath);

  if (!existsSync(source) || !statSync(source).isFile() || isExcluded(projectPath)) {
    return;
  }

  const destination = resolve(stagingDirectory, projectPath);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}

function resolveOutput(output?: string): string {
  const defaultName = `${new Date().toISOString().slice(0, 10)}_review-packet.zip`;
  const projectPath = normalizeProjectPath(
    output ?? join('logs', 'handoff-packets', defaultName),
  );

  if (!projectPath.endsWith('.zip')) {
    throw new Error('The handoff output must end in .zip.');
  }

  return resolve(projectRoot, projectPath);
}

function createPacket(options: Options): void {
  let deletedFiles = options.explicitDeletedFiles.map(normalizeProjectPath);
  let pathTransitions: PathTransition[] = [];
  let selectedFiles: string[];

  if (options.includeAll) {
    selectedFiles = listProjectFiles();
  } else if (
    options.explicitFiles.length > 0 ||
    options.explicitDeletedFiles.length > 0
  ) {
    selectedFiles = options.explicitFiles.map(normalizeProjectPath);
  } else {
    const changes = readGitChanges();
    selectedFiles = changes.changed;
    deletedFiles = changes.deleted;
    pathTransitions = changes.transitions;
  }

  selectedFiles.push(...requiredContextFiles);
  selectedFiles = [...new Set(selectedFiles)]
    .filter((file) => !isExcluded(file))
    .filter((file) => existsSync(resolve(projectRoot, file)))
    .sort();

  if (selectedFiles.length === 0) {
    throw new Error('No files were selected for the handoff packet.');
  }

  const output = resolveOutput(options.output);
  mkdirSync(dirname(output), { recursive: true });
  const stagingDirectory = mkdtempSync(join(tmpdir(), 'geography-handoff-'));

  try {
    for (const file of selectedFiles) {
      copyIntoStaging(file, stagingDirectory);
    }

    const metadataDirectory = join(stagingDirectory, 'review-metadata');
    mkdirSync(metadataDirectory, { recursive: true });
    writeFileSync(
      join(metadataDirectory, 'included-files.txt'),
      `${selectedFiles.join('\n')}\n`,
    );
    writeFileSync(
      join(metadataDirectory, 'deleted-files.txt'),
      deletedFiles.length > 0 ? `${deletedFiles.sort().join('\n')}\n` : 'None\n',
    );
    writeFileSync(
      join(metadataDirectory, 'renamed-or-copied-files.txt'),
      pathTransitions.length > 0
        ? `${pathTransitions
            .map(({ kind, from, to }) => `${kind}: ${from} -> ${to}`)
            .sort()
            .join('\n')}\n`
        : 'None\n',
    );
    writeFileSync(
      join(metadataDirectory, 'file-tree.txt'),
      `${listProjectFiles().join('\n')}\n`,
    );

    rmSync(output, { force: true });
    const zipResult = spawnSync('zip', ['-q', '-r', output, '.'], {
      cwd: stagingDirectory,
      stdio: 'inherit',
    });

    if (zipResult.status !== 0) {
      throw new Error('The zip command failed.');
    }
  } finally {
    rmSync(stagingDirectory, { force: true, recursive: true });
  }

  console.log(`Created ${relative(projectRoot, output)}`);
  console.log(`Included ${selectedFiles.length} project files plus review metadata.`);
}

try {
  createPacket(parseOptions(process.argv.slice(2)));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
