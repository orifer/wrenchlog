import { defineConfig, devices } from '@playwright/test';

// A pre-installed Chromium can be used instead of a downloaded one.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined;

export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: {
		baseURL: 'http://localhost:4173',
		trace: 'off'
	},
	webServer: {
		command: 'pnpm run build && pnpm run preview',
		port: 4173,
		reuseExistingServer: !process.env.CI
	},
	projects: [
		{
			name: 'phone',
			use: { ...devices['Pixel 7'], launchOptions: { executablePath } }
		},
		{
			name: 'desktop',
			use: { ...devices['Desktop Chrome'], launchOptions: { executablePath } }
		}
	]
});
