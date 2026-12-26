import { useRef, useState } from "react"
import { Menu, Moon, Sun, X } from "lucide-react"
import Logo from "./logo"

export default function Header() {
	const [night, setNight] = useState(() => document.documentElement.classList.contains("night"))
	const [open, setOpen] = useState(false)
	const menuButton = useRef<HTMLButtonElement>(null)

	function toggleNight() {
		document.documentElement.classList.toggle("night", !night)
		document.querySelector('meta[name="theme-color"]')?.setAttribute("content", night ? "#86c6fa" : "#17244e")
		setNight(!night)
		try {
			localStorage.setItem("mohiwalla-night", String(!night))
		} catch {
			// The switch still works for the current visit with storage disabled.
		}
	}

	return (
		<header
			className="masthead frame"
			onKeyDown={(event) => {
				if (open && event.key === "Escape") {
					setOpen(false)
					menuButton.current?.focus()
				}
			}}
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
			}}
		>
			<a className="skip-link" href="#main">Skip to content</a>
			<Logo />
			<div className="navigation">
				<button
					ref={menuButton}
					className="icon-button menu-button"
					aria-expanded={open}
					aria-controls="navigation"
					aria-label={open ? "Close menu" : "Open menu"}
					onClick={() => setOpen(!open)}
				>
					{open ? <X /> : <Menu />}
				</button>
				<nav id="navigation" className={open ? "open" : ""} aria-label="Main" onClick={() => setOpen(false)}>
					<a href="/#work">Work</a>
					<a href="/#about">About</a>
					<a href="/#contact">Contact</a>
				</nav>
				<button className="icon-button theme-button" aria-label="Night mode" aria-pressed={night} onClick={toggleNight}>
					{night ? <Sun /> : <Moon />}
				</button>
			</div>
		</header>
	)
}
