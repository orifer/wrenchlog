import { defineConfig, devices } from '@playwright/test';

// A pre-installed Chromium can be used instead of a downloaded one.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined;
const PORT = 4173;
export const SETUP_CODE = 'TEST-CDEF';
export const PASSWORD = 'test password 123';
const AUTH_STATE = 'test-results/.auth/state.json';

export default defineConfig({
	testDir: 'tests',
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'off'
	},
	webServer: {
		// A fresh, empty data folder for every run, served by the production build.
		command:
			"node -e \"require('fs').rmSync('test-data',{recursive:true,force:true})\" && pnpm run build && node build",
		port: PORT,
		reuseExistingServer: false,
		env: {
			PORT: String(PORT),
			ORIGIN: `http://localhost:${PORT}`,
			DATA_DIR: 'test-data',
			BODY_SIZE_LIMIT: 'Infinity',
			SETUP_CODE
		}
	},
	projects: [
		{
			// First start: sets the password once and keeps the login for the other projects.
			name: 'first-start',
			testMatch: /first-start\.setup\.ts/,
			use: { launchOptions: { executablePath } }
		},
		{
			name: 'phone',
			testMatch: /\.e2e\.ts/,
			dependencies: ['first-start'],
			use: { ...devices['Pixel 7'], storageState: AUTH_STATE, launchOptions: { executablePath } }
		},
		{
			name: 'desktop',
			testMatch: /\.e2e\.ts/,
			dependencies: ['first-start'],
			use: {
				...devices['Desktop Chrome'],
				storageState: AUTH_STATE,
				launchOptions: { executablePath }
			}
		},
		{
			// Tests that change app-wide settings (units, notifications), run after the
			// others so they can't change what those see.
			name: 'app-wide',
			testMatch: /\.serial\.ts/,
			dependencies: ['phone', 'desktop'],
			use: {
				...devices['Pixel 7'],
				storageState: AUTH_STATE,
				launchOptions: { executablePath }
			}
		}
	]
});
