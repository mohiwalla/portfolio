import { expect, test } from "@playwright/test"

test("visitors can find current products and contact Kamal", async ({ page, isMobile }) => {
	await page.goto("/")
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hey, I’m Kamal.")
	await page.getByRole("link", { name: "View my work" }).click()
	await expect(page.locator("#work-title")).toBeInViewport()
	const links = page.locator("article a")
	await expect(links).toHaveCount(4)
	expect(await links.evaluateAll((items) => items.map((a) => a.getAttribute("href")))).toEqual([
		"https://decillion.dev", "https://yap.mohiwalla.com/", "https://laddu.wtf/", "https://dino.mohiwalla.com/",
	])
	await page.getByText("Back to top").click()
	if (isMobile) {
		const toggle = page.getByRole("button", { name: "Open menu" })
		await toggle.tap()
		await expect(page.getByRole("navigation")).toBeVisible()
		await page.keyboard.press("Escape")
		await expect(toggle).toBeFocused()
		await toggle.tap()
	}
	await page.getByRole("link", { name: "Contact", exact: true }).click()
	await expect(page.locator("footer h2")).toBeInViewport()
	await expect(page.getByText("kamal@mohiwalla.com")).toHaveAttribute("href", "mailto:kamal@mohiwalla.com")
	if (isMobile) await expect(page.getByRole("navigation")).toBeHidden()
})

test("night mode survives a reload, including the illustration", async ({ page }) => {
	await page.goto("/")
	const theme = page.getByRole("button", { name: "Night mode" })
	await theme.click()
	await page.reload()
	await expect(theme).toHaveAttribute("aria-pressed", "true")
	await expect(page.locator(".landscape")).toHaveCSS("background-image", /night.*webp/)
	await theme.click()
	await expect(page.locator(".landscape")).toHaveCSS("background-image", /day.*webp/)
})

test("chess allows a retry, checkmate and reset", async ({ page, isMobile }) => {
	await page.goto("/#about")
	const status = page.locator(".puzzle [role=status]")
	const rook = page.getByRole("button", { name: /^e1, White rook/ })
	await rook.click()
	await page.getByRole("button", { name: /^e4,/ }).click()
	await expect(status).toContainText("Try again")
	await page.getByRole("button", { name: "Hint" }).click()
	await expect(rook).toHaveAttribute("aria-pressed", "true")
	if (isMobile) {
		await page.getByRole("button", { name: /^e8,/ }).tap()
	} else {
		await rook.focus()
		for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowUp")
		await page.keyboard.press("Enter")
	}
	await expect(status).toContainText("checkmate")
	await page.getByRole("button", { name: "Reset" }).click()
	await expect(rook).toBeVisible()
	await expect(status).toContainText("White to move")
})

test("an unknown path offers a working way home", async ({ page }) => {
	await page.goto("/missing")
	await page.getByRole("link", { name: "Back home" }).click()
	await expect(page.locator("#hello")).toBeVisible()
})

test("the portfolio fits narrow phones, tablets and laptops", async ({ page }) => {
	await page.goto("/")
	for (const width of [320, 375, 430, 600, 760, 768, 1024, 1280, 1920]) {
		await page.setViewportSize({ width, height: 800 })
		await page.evaluate(() => document.fonts.ready)
		expect(await page.evaluate(() => document.documentElement.scrollWidth), `At ${width}px`).toBe(width)
	}
})
