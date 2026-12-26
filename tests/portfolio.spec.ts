import { expect, test } from "@playwright/test"

test("visitors can find current products and contact Kamal", async ({ page, isMobile }) => {
	await page.goto("/")
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hey, I’m Kamal.")
	await page.getByRole("link", { name: "View my work" }).click()
	await expect(page.locator("#work-title")).toBeInViewport()
	const projects = [
		["Decillion", "https://decillion.dev", "Draft update", "Ready for Friday"],
		["Yap", "https://yap.mohiwalla.com/", "Try sample", "Send the prototype"],
		["Prox", "https://github.com/mohiwalla/prox", "Show 7 days", "Sample · 7 days"],
		["Dino 3D", "https://dino.mohiwalla.com/", "Switch camera", ""],
	]
	for (const [title, url, action, result] of projects) {
		await expect(page.locator("article h3")).toHaveText(title)
		await expect(page.locator("article a")).toHaveAttribute("href", url)
		await page.locator(".screen").getByRole("button", { name: action }).click()
		if (result) await expect(page.locator(".screen")).toContainText(result)
		else await expect(page.getByRole("img", { name: /Side view/ })).toBeVisible()
		await page.locator(".controls a").last().click()
	}
	await expect(page.locator("#lab-title")).toBeInViewport()
	await page.getByRole("button", { name: "Next experiment" }).click()
	await expect(page.locator(".experiment-detail a")).toHaveText("Meme Stash")
	const stack = (await page.locator(".prints").boundingBox())!
	await page.mouse.move(stack.x + stack.width * .8, stack.y + 80)
	await page.mouse.down()
	await page.mouse.move(stack.x + stack.width * .3, stack.y + 80, { steps: 5 })
	await expect(page.locator(".prints")).toHaveAttribute("data-drag", "next")
	const moving = await page.locator('.print[data-depth="0"]').boundingBox()
	expect(moving!.x).toBeLessThan(stack.x - stack.width * .25)
	await page.mouse.up()
	await expect(page.locator(".experiment-detail a")).toHaveText("Agentic Resume")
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

test("the cat responds and a deep-linked demo can open and close", async ({ page }) => {
	await page.goto("/")
	await page.getByRole("button", { name: "Pet the cat" }).click()
	await expect(page.locator(".cat")).toContainText("real founder")
	await page.goto("/#prox")
	await expect(page.locator("article h3")).toHaveText("Prox")
	await page.getByRole("button", { name: "Enlarge demo" }).click()
	const dialog = page.getByRole("dialog")
	await dialog.getByText("Show 7 days").click()
	await expect(dialog).toContainText("Sample · 7 days")
	await page.keyboard.press("Escape")
	await expect(dialog).toBeHidden()
	await expect(page.locator(".screen")).toContainText("Sample · 7 days")
})

test("sunset can be scrubbed and the camera reverses with scroll", async ({ page, isMobile }) => {
	if (isMobile) {
		await page.emulateMedia({ reducedMotion: "no-preference" })
		await page.goto("/")
		await expect(page.locator(".orb")).toHaveAttribute("style", /left/)
		await page.locator(".orb").tap()
		await expect(page.locator("html")).toHaveClass(/night/)
		await page.locator(".theme-button").tap()
		await expect(page.locator("html")).not.toHaveClass(/night/)
		return
	}
	await page.emulateMedia({ reducedMotion: "no-preference" })
	await page.goto("/")
	const orb = page.locator(".orb")
	await expect(orb).toHaveAttribute("style", /left/)
	const bounds = (await orb.boundingBox())!
	await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
	await page.mouse.down()
	await page.mouse.move(780, 435, { steps: 12 })
	await expect(page.locator(".sky")).toHaveCSS("background-color", /rgb\(2[34][0-9], 15/)
	await page.mouse.move(760, 660, { steps: 10 })
	await page.mouse.up()
	await expect(page.locator("html")).toHaveClass(/night/)
	await page.mouse.wheel(0, 510)
	await expect.poll(async () => (await page.locator(".device").boundingBox())!.width).toBeLessThan(1200)
	await page.mouse.wheel(0, -510)
	await expect.poll(async () => (await page.locator(".device").boundingBox())!.width).toBeGreaterThan(1435)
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

test("the sky recovers from an interrupted drag and the camera settles at either end", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" })
	await page.goto("/")
	await expect(page.locator(".orb")).toHaveAttribute("style", /left/)
	const orb = page.locator(".orb")
	const box = (await orb.boundingBox())!
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	await page.mouse.down()
	await page.mouse.move(box.x, box.y + 140, { steps: 6 })
	await orb.dispatchEvent("pointercancel")
	await page.mouse.up()
	await expect(page.locator(".sky")).toHaveCSS("background-color", "rgb(134, 198, 250)")
	const first = await page.locator("#work").evaluate(e => (e as HTMLElement).offsetTop)
	await page.evaluate(y => scrollTo({top: y * .55, behavior: "instant"}), first)
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(first)
	await page.evaluate(y => scrollTo({top: y * .73, behavior: "instant"}), first)
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
})

test("foreground moves as a unit, desk responds and night follows the demo", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" })
	await page.goto("/")
	const grove = page.locator("canvas.grove")
	await expect.poll(() => grove.evaluate(e => {
		const surface = e as HTMLCanvasElement
		const sky = document.querySelector(".landscape canvas") as HTMLCanvasElement
		if (surface.width !== sky.width || surface.height !== sky.height) return false
		const pixels = surface.getContext("2d")!.getImageData(0, 0, surface.width, surface.height).data
		return pixels.some(value => value !== 0)
	})).toBe(true)
	await page.mouse.move(60, 180)
	await expect.poll(() => grove.evaluate(e => new DOMMatrix(getComputedStyle(e).transform).m41)).toBeGreaterThan(0)
	await page.mouse.move(page.viewportSize()!.width - 15, 280)
	await expect.poll(() => grove.evaluate(e => new DOMMatrix(getComputedStyle(e).transform).m41)).toBeLessThan(0)
	await page.goto("/#dino")
	await expect(page.locator(".film")).toBeInViewport()
	await page.locator(".power").click()
	await expect(page.locator(".film")).toHaveCSS("background-image", /camera-dark/)
	await page.locator(".camera button").click()
	await expect(page.locator(".film")).toHaveCSS("background-position", "100% 100%")
	await page.locator(".keys").hover()
	await page.mouse.down()
	await expect(page.locator(".keys i")).toHaveCSS("background-image", /computer.webp/)
	await page.mouse.up()
})

test("agent example preserves typing and build notes open", async ({ page }) => {
	await page.goto("/#agents")
	await page.getByRole("button", {name: /Control My Browser/}).click()
	const pad = page.getByRole("textbox")
	await pad.fill("Still typing")
	await page.getByRole("button", {name: "Replay"}).click()
	await expect(page.locator('.todo [data-done=true]')).toHaveCount(3)
	await expect(pad).toHaveValue("Still typing")
	await page.getByRole("button", {name: /order that arrived twice/}).click()
	await expect(page.getByText(/Retrying blindly/)).toBeVisible()
})
