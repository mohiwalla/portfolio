import { defineConfig } from "@playwright/test"

const baseURL = "http://127.0.0.1:4193"

export default defineConfig({
	testDir: "tests",
	use: { baseURL, reducedMotion: "reduce" },
	webServer: {
		command: "bun run build && bun run preview --host 127.0.0.1 --port 4193 --strictPort",
		url: baseURL,
	},
	projects: [
		{ name: "desktop", use: { browserName: "chromium", viewport: { width: 1440, height: 900 } } },
		{ name: "phone", use: { browserName: "webkit", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
	],
})
