import { defineConfig } from "@playwright/test"

const baseURL = "http://127.0.0.1:4193"
// The valley is real 3D. Use the graphics card when there is one; software rendering still passes, slowly.
const launchOptions = { args: ["--ignore-gpu-blocklist", "--use-angle=gl-egl"] }

export default defineConfig({
	testDir: "tests",
	timeout: 60_000,
	fullyParallel: true,
	workers: 3,
	use: { baseURL, reducedMotion: "reduce" },
	webServer: {
		command: "bun run build && bun run preview --host 127.0.0.1 --port 4193 --strictPort",
		url: baseURL,
		reuseExistingServer: true,
	},
	projects: [
		{ name: "desktop", use: { browserName: "chromium", channel: "chromium", launchOptions, viewport: { width: 1440, height: 900 } } },
		{ name: "phone", use: { browserName: "webkit", viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true } },
	],
})
