import { defineConfig, devices } from '@playwright/test'

// Headless Chromium renders WebGL in software, so these run without a GPU.
const webgl = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']

/** Set E2E_URL to test a site that is already being served (skips the build). */
const externalUrl = process.env.E2E_URL

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  // One 3D browser at a time: running several is slower and can stall on small PCs.
  workers: 1,
  reporter: [['list']],
  use: {
    channel: 'chromium',
    baseURL: externalUrl ?? 'http://localhost:4174',
    // Camera moves cut instead of gliding: software rendering is too slow to wait for them.
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { args: webgl },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, launchOptions: { args: webgl } },
    },
  ],
  webServer: externalUrl ? undefined : {
    // Never the real booking list: the staff tests answer this address themselves.
    env: { VITE_BOOKINGS_URL: 'https://bookings.test/exec' },
    command: 'npx vite build && npx vite preview --port 4174 --strictPort',
    port: 4174,
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
