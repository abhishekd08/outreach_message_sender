import fs from 'fs';
import path from 'path';

export type BrowserConfig = {
  headless: boolean;
  slowMo: number;
};

export type AgentConfig = {
  message: string;
  peopleToSkip: string[];
  searchUrl: string;
  resumePath: string;
  userDataDir: string;
  sentByMarker: string;
  browser: BrowserConfig;
};

function readConfigFile(projectRoot: string): { raw: string; source: string } {
  const primary = path.join(projectRoot, 'config.json');
  if (fs.existsSync(primary)) {
    return { raw: fs.readFileSync(primary, 'utf8'), source: primary };
  }
  throw new Error(
    `Missing config.json. Copy config.example.json to config.json in ${projectRoot}, or run: npm run setup`,
  );
}

export function loadConfig(projectRoot: string = process.cwd()): AgentConfig {
  const { raw, source } = readConfigFile(projectRoot);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`Invalid JSON in ${source}`);
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error(`Invalid config shape in ${source}`);
  }

  const c = parsed as Record<string, unknown>;

  const requireStr = (k: string): string => {
    const v = c[k];
    if (typeof v !== 'string' || !v.trim()) {
      throw new Error(`Config "${k}" must be a non-empty string (${source})`);
    }
    return v;
  };

  const message = requireStr('message');
  const searchUrl = requireStr('searchUrl');
  const resumePath = requireStr('resumePath');
  const userDataDirRel = requireStr('userDataDir');
  const sentByMarker = requireStr('sentByMarker');

  const peopleToSkipRaw = c.peopleToSkip;
  if (!Array.isArray(peopleToSkipRaw) || !peopleToSkipRaw.every((x) => typeof x === 'string')) {
    throw new Error(`Config "peopleToSkip" must be an array of strings (${source})`);
  }
  const peopleToSkip = peopleToSkipRaw as string[];

  const browserRaw = c.browser;
  if (typeof browserRaw !== 'object' || browserRaw === null) {
    throw new Error(`Config "browser" must be an object (${source})`);
  }
  const br = browserRaw as Record<string, unknown>;
  const headless = br.headless === true;
  const slowMo = typeof br.slowMo === 'number' && Number.isFinite(br.slowMo) ? br.slowMo : 0;

  const resumeAbsolute = path.isAbsolute(resumePath)
    ? resumePath
    : path.resolve(projectRoot, resumePath);

  const userDataDir = path.isAbsolute(userDataDirRel)
    ? userDataDirRel
    : path.resolve(projectRoot, userDataDirRel);

  return {
    message,
    peopleToSkip,
    searchUrl,
    resumePath: resumeAbsolute,
    userDataDir,
    sentByMarker,
    browser: { headless, slowMo },
  };
}
