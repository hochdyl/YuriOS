import { defineConfig } from "@playwright/test";

const YURIOS = "http://localhost:5173";

export default defineConfig({
	testIgnore: "tests/system/**",
	fullyParallel: true,
	forbidOnly: true,
	use: { baseURL: YURIOS },
	webServer: { command: "npx vite", url: YURIOS, reuseExistingServer: true },
});
