import fs from 'node:fs';
import path from 'node:path';
import {defineConfig} from '@playwright/test';

function detectInstalledChromium(): string | undefined {
  if (process.env.CI) return undefined;
  const baseDir = '/ms-playwright';
  if (!fs.existsSync(baseDir)) return undefined;
  const entries = fs.readdirSync(baseDir).filter((d) => d.startsWith('chromium_headless_shell-'));
  for (const dir of entries) {
    const candidate = path.join(
      baseDir,
      dir,
      'chrome-headless-shell-linux64',
      'chrome-headless-shell',
    );
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

const executablePath = detectInstalledChromium();

export default defineConfig({
  testDir: './e2e',
  reporter: 'list',
  timeout: 120_000,
  expect: {
    timeout: 15_000,
  },
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    actionTimeout: 10_000,
    headless: true,
    viewport: {width: 1280, height: 800},
    launchOptions: {
      ...(executablePath ? {executablePath} : {}),
      args: [
        '--allow-loopback-in-peer-connection',
        '--disable-features=WebRtcHideLocalIpsWithMdns,NetworkServiceSandbox',
      ],
    },
  },
  webServer: {
    command: 'npx vite preview --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
