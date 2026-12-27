import { expect, test, type Page } from "@playwright/test"

const chapters = [
	["work", "Decillion", "https://decillion.dev"],
	["yap", "Yap", "https://yap.mohiwalla.com/"],
	["prox", "Prox", "https://github.com/mohiwalla/prox"],
	["dino", "Dino 3D", "https://dino.mohiwalla.com/"],
] as const

async function arrive(page: Page, hash = "") {
	await page.goto("/" + (hash && "#" + hash))
	await expect(page.locator("html")).toHaveAttribute("data-valley", "ready", { timeout: 20_000 })
	await expect(page.locator("#splash")).toHaveCount(0)
	if (hash) await expect(page.locator(`#${hash} [data-chapter]`).first()).toHaveAttribute("data-on", "")
}

test("each project opens from its own link with a working way out", async ({ page }) => {
	for (const [id, title, href] of chapters) {
		await arrive(page, id)
		await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible()
		await expect(page.locator(`#${id} .out`)).toHaveAttribute("href", href)
		await page.goto("about:blank")
	}
})

test("a draft waits for approval before it is sent", async ({ page }) => {
	await arrive(page, "work")
	await page.getByRole("button", { name: "Draft the update" }).click()
	const approve = page.getByRole("button", { name: "Approve and send" })
	await expect(approve).toBeVisible({ timeout: 8000 })
	await expect(page.locator("#work .note")).toContainText("sign-off on the pricing page")
	await approve.click()
	await expect(page.locator("#work .note")).toContainText("Sent.")
})

test("holding the button types when it is released, by keyboard too", async ({ page }) => {
	await arrive(page, "yap")
	const hold = page.getByRole("button", { name: "Hold to yap" })
	await hold.focus()
	await page.keyboard.down("Enter")
	await expect(page.locator(".typed")).toHaveText("Listening…")
	await page.keyboard.up("Enter")
	await expect(page.locator(".typed")).toHaveText("Send the prototype to Mira.")
})

test("every constellation can be reached from the keyboard", async ({ page }) => {
	await arrive(page, "lab")
	const names = new Set<string>()
	const next = page.getByRole("button", { name: "Next side quest" })
	for (let i = 0; i < 11; i++) {
		names.add(await page.locator(".quest h3").innerText())
		await expect(page.locator(".quest .out")).toHaveAttribute("href", /^https:\/\//)
		await next.press("Enter")
	}
	expect(names.size).toBe(11)
	await expect(page.locator(".quest h3")).toHaveText("Fishpr")
})

test("a message typed at the desk goes into the email", async ({ page, isMobile }) => {
	await arrive(page, "contact")
	const box = page.getByLabel("What are you building?")
	if (isMobile) await box.fill("A tiny game")
	else await page.keyboard.type("A tiny game")
	await expect(box).toHaveValue("A tiny game")
	await expect(page.locator(".address a")).toHaveAttribute("href", "mailto:kamal@mohiwalla.com")
	await page.getByRole("link", { name: "Back to the hill" }).click()
	await expect(page.locator("#top .panel")).toHaveAttribute("data-on", "")
	expect(await page.evaluate(() => scrollY)).toBe(0)
})

test("the desk keys come back up flat after typing", async ({ page, isMobile }) => {
	test.skip(isMobile, "Uses a hardware keyboard")
	await arrive(page, "contact")
	const box = (await page.locator(".valley").boundingBox())!
	const keyboard = { x: box.width * .4, y: box.height * .72, width: box.width * .4, height: box.height * .18 }
	const look = () => page.screenshot({ clip: keyboard, animations: "disabled" })
	await page.waitForTimeout(600)
	const before = await look()
	await page.keyboard.down("Space")
	await page.waitForTimeout(300)
	expect(Buffer.compare(before, await look()), "Space visibly goes down").not.toBe(0)
	await page.keyboard.up("Space")
	await page.keyboard.type("hello there")
	await expect.poll(async () => Buffer.compare(before, await look()), { timeout: 5000 }).toBe(0)
})

test("night survives a reload and the cat can be petted", async ({ page }) => {
	await arrive(page)
	const dial = page.getByRole("button", { name: "Night mode" })
	await dial.click()
	await expect(page.locator("html")).toHaveAttribute("data-tone", "dark")
	await page.reload()
	await expect(page.locator("html")).toHaveAttribute("data-tone", "dark", { timeout: 20_000 })
	await expect(dial).toHaveAttribute("aria-pressed", "true")
	await page.getByRole("button", { name: "Pet the cat" }).press("Enter")
	await expect(page.getByText("The real founder.")).toBeVisible()
})

test("tapping Take over starts the run and stays on the page", async ({ page, isMobile }) => {
	test.skip(!isMobile, "Uses touch")
	await arrive(page, "dino")
	await page.getByRole("button", { name: "Take over" }).tap()
	await expect(page.getByRole("button", { name: "Duck" })).toBeVisible()
	expect(page.context().pages()).toHaveLength(1)
	expect(await page.evaluate(() => document.activeElement?.closest("a"))).toBeNull()
})

test("the menu opens, closes with Escape and travels", async ({ page, isMobile }) => {
	test.skip(!isMobile, "The links are always visible on wide screens")
	await arrive(page)
	const menu = page.getByRole("button", { name: "Open menu" })
	await menu.tap()
	await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible()
	await page.keyboard.press("Escape")
	await expect(menu).toBeFocused()
	await menu.tap()
	await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Contact" }).tap()
	await expect(page.locator(".desk")).toHaveAttribute("data-on", "")
})

test("the page reads top to bottom when WebGL is missing", async ({ page }) => {
	await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
	await page.goto("/")
	await expect(page.locator("html")).toHaveAttribute("data-valley", "flat", { timeout: 20_000 })
	for (const [, title] of chapters) await expect(page.getByRole("heading", { level: 2, name: title })).toHaveCSS("opacity", "1")
	const overlap = await page.evaluate(() => {
		const boxes = Array.from(document.querySelectorAll(".panel, .desk")).map(e => e.getBoundingClientRect())
		return boxes.some((box, i) => i > 0 && box.top < boxes[i - 1].bottom - 1)
	})
	expect(overlap).toBe(false)
	await page.getByRole("button", { name: "Draft the update" }).click()
	await expect(page.getByRole("button", { name: "Approve and send" })).toBeVisible({ timeout: 8000 })
})

test("a blocked analytics script does not remove the splash early", async ({ page }) => {
	await page.route("**/beacon.min.js", route => route.abort())
	// Cloudflare adds this tag in production, so the test has to add it here.
	await page.route("/", async route => {
		const response = await route.fetch()
		await route.fulfill({ response, body: (await response.text()).replace("</body>", '<script defer src="https://static.cloudflareinsights.com/beacon.min.js"></script></body>') })
	})
	await page.addInitScript(() => {
		new MutationObserver(changes => {
			for (const change of changes) for (const node of change.removedNodes)
				if ((node as Element).id === "splash") document.documentElement.dataset.openedOn = document.documentElement.dataset.valley ?? "nothing"
		}).observe(document, { childList: true, subtree: true })
	})
	const blocked = page.waitForEvent("requestfailed", request => request.url().includes("beacon"))
	await page.goto("/")
	await blocked
	await expect(page.locator("html")).toHaveAttribute("data-opened-on", "ready", { timeout: 20_000 })
})

test("a script that fails to load never leaves the splash up", async ({ page }) => {
	await page.route("**/assets/index-*.js", route => route.abort())
	await page.goto("/")
	await expect(page.locator("#splash")).toHaveCount(0, { timeout: 4000 })
})

test("words stay inside the window from small phones to wide monitors", async ({ page, isMobile }) => {
	await arrive(page, "yap")
	const sizes = isMobile ? [[320, 568], [360, 640], [390, 664], [430, 800], [768, 1024]] : [[1024, 700], [1280, 720], [1440, 900], [1920, 1080], [2560, 1300]]
	for (const [width, height] of sizes) {
		await page.setViewportSize({ width, height })
		const outside = await page.evaluate(() => Array.from(document.querySelectorAll(".copy")).flatMap(copy => {
			const panel = copy.closest<HTMLElement>(".panel")!
			const shift = new DOMMatrix(getComputedStyle(panel).transform).m42
			const box = copy.getBoundingClientRect()
			const top = box.top - shift, bottom = box.bottom - shift
			return top < 60 || bottom > innerHeight || box.left < 0 || box.right > innerWidth ? [`${copy.closest("section")!.id} ${Math.round(top)}-${Math.round(bottom)}/${innerHeight}`] : []
		}))
		expect(outside, `${width} by ${height}`).toEqual([])
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
	}
})

test("an unknown address offers a way home", async ({ page }) => {
	await page.goto("/missing")
	await page.getByRole("link", { name: "Back home" }).click()
	await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hey, I’m Kamal.")
})

test.describe("with motion", () => {
	test.use({ reducedMotion: "no-preference" })
	test.skip(({ isMobile }) => isMobile, "Uses a mouse and wheel")

	test("the splash turns into the logo and the cat on the trail", async ({ page }) => {
		await page.goto("/", { waitUntil: "commit" })
		await expect(page.locator("#splash .face")).toBeVisible()
		// Nothing half-loaded shows through while it is up.
		expect(await page.evaluate(() => {
			const top = document.elementFromPoint(innerWidth / 2, 40)
			return Boolean(top?.closest("#splash"))
		})).toBe(true)
		await page.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 15_000 })
		await expect(page.locator("html")).toHaveAttribute("data-valley", "ready")
		await expect(page.locator(".wordmark img")).toBeVisible()
		await expect(page.locator(".walker")).toBeVisible()
	})

	/** A hard trackpad flick: a quick push, then over a second of fading momentum. */
	const flick = (page: Page, direction = 1) => page.evaluate(async direction => {
		const target = document.elementFromPoint(700, 600)!
		const send = async (size: number) => {
			target.dispatchEvent(new WheelEvent("wheel", { deltaY: size * direction, bubbles: true, cancelable: true }))
			await new Promise(done => setTimeout(done, 16))
		}
		for (const size of [6, 30, 80, 140, 160]) await send(size)
		for (let size = 150; size > 1; size *= .955) await send(size)
	}, direction)
	const place = (page: Page) => page.evaluate(() => {
		const chapters = Array.from(document.querySelectorAll<HTMLElement>(".chapter"))
		return chapters.find(chapter => Math.abs(chapter.offsetTop - scrollY) < 2)?.id ?? "between"
	})

	test("one flick is one flight, however hard, and it takes its time", async ({ page }) => {
		await arrive(page)
		const start = Date.now()
		await flick(page)
		await expect.poll(() => place(page), { timeout: 15_000 }).toBe("work")
		expect(Date.now() - start).toBeGreaterThan(3000)
		await expect(page.locator("#work .panel")).toHaveAttribute("data-on", "")
		// The tail of the flick must not start another flight.
		await page.waitForTimeout(700)
		expect(await place(page)).toBe("work")
		// Changing your mind halfway turns the camera round.
		await page.keyboard.press("PageDown")
		await page.waitForTimeout(1500)
		expect(await place(page)).toBe("between")
		await flick(page, -1)
		await expect.poll(() => place(page), { timeout: 15_000 }).toBe("work")
	})

	test("a gentle scroll and a dragged scrollbar still end at a place", async ({ page }) => {
		await arrive(page)
		await page.mouse.move(700, 600)
		for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 5)
		await expect.poll(() => place(page), { timeout: 15_000 }).toBe("work")
		await page.evaluate(() => scrollTo(0, (document.getElementById("yap")!.offsetTop + document.getElementById("prox")!.offsetTop) / 2))
		await expect.poll(() => place(page), { timeout: 15_000 }).toBe("prox")
	})

	test("scrolling on from the desk loops back to the hill", async ({ page }) => {
		await arrive(page, "contact")
		await flick(page)
		await expect.poll(() => place(page), { timeout: 15_000 }).toBe("top")
		await expect(page.locator("#top .panel")).toHaveAttribute("data-on", "")
		await flick(page)
		await expect.poll(() => place(page), { timeout: 15_000 }).toBe("work")
	})

	test("the sun can be pulled down, and a cancelled drag puts it back", async ({ page }) => {
		await arrive(page)
		const sun = page.locator(".sun")
		await expect.poll(async () => (await sun.boundingBox())!.x).toBeGreaterThan(300)
		const box = (await sun.boundingBox())!
		const x = box.x + box.width / 2, y = box.y + box.height / 2
		await page.mouse.move(x, y)
		await page.mouse.down()
		await page.mouse.move(x, y + 90, { steps: 4 })
		await sun.dispatchEvent("pointercancel")
		await page.mouse.up()
		await expect(page.locator("html")).toHaveAttribute("data-tone", "light")
		await expect.poll(async () => Math.abs((await sun.boundingBox())!.y - box.y), { timeout: 12_000 }).toBeLessThan(12)
		await page.mouse.move(x, y)
		await page.mouse.down()
		await page.mouse.move(x, y + 330, { steps: 6 })
		await page.mouse.up()
		await expect(page.locator("html")).toHaveClass(/night/)
		await expect(page.locator("html")).toHaveAttribute("data-tone", "dark", { timeout: 12_000 })
	})

	test("the dinosaur jumps, ducks and never lets the page scroll away", async ({ page }) => {
		// Arrive with a button from the previous chapter still focused.
		await arrive(page, "prox")
		await page.getByRole("button", { name: "Hold to burn tokens" }).click()
		await page.mouse.move(700, 600)
		await page.mouse.wheel(0, 760)
		await expect(page.locator("#dino .panel")).toHaveAttribute("data-on", "")
		const off = () => page.evaluate(() => Math.round(scrollY - document.getElementById("dino")!.offsetTop))
		await expect.poll(off, { timeout: 12_000 }).toBe(0)
		// Clicking leaves the button focused. The keys must still belong to the game.
		await page.getByRole("button", { name: "Take over" }).click()
		await expect(page.locator(".score output")).toBeVisible()
		await page.keyboard.down("ArrowDown")
		await page.waitForTimeout(400)
		await page.keyboard.up("ArrowDown")
		await page.keyboard.press("Space")
		expect(await off()).toBe(0)
		await expect(page.getByRole("button", { name: "Run again" })).toBeVisible({ timeout: 40_000 })
		expect(await off()).toBe(0)
		await page.keyboard.press("Escape")
		await expect(page.getByRole("button", { name: "Take over" })).toBeVisible()
	})

	test("the land behind the dinosaur moves", async ({ page }) => {
		await arrive(page, "dino")
		// A band of hills and mountains above the ridge and clear of the words, clouds and sun.
		const hills = { x: 960, y: 560, width: 460, height: 100 }
		const first = await page.screenshot({ clip: hills })
		await page.waitForTimeout(700)
		const { changed } = await page.evaluate(async ([a, b]) => {
			const read = async (data: string) => {
				const image = await createImageBitmap(await (await fetch("data:image/png;base64," + data)).blob())
				const canvas = new OffscreenCanvas(image.width, image.height), ctx = canvas.getContext("2d")!
				ctx.drawImage(image, 0, 0)
				return ctx.getImageData(0, 0, image.width, image.height).data
			}
			const [from, to] = await Promise.all([read(a), read(b)])
			let moved = 0
			for (let i = 0; i < from.length; i += 4) if (Math.abs(from[i] - to[i]) + Math.abs(from[i + 1] - to[i + 1]) > 24) moved++
			return { changed: moved / (from.length / 4) }
		}, [first.toString("base64"), (await page.screenshot({ clip: hills })).toString("base64")])
		expect(changed).toBeGreaterThan(.12)
	})
})
