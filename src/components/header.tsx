import { useRef, useState } from "react"
import { Menu, Moon, Sun, X } from "lucide-react"
import Logo from "./logo"

import type { Daylight } from "@/hooks/use-daylight"

export default function Header({ daylight }: { daylight: Daylight }) {
	const [open, setOpen] = useState(false)
	const menuButton = useRef<HTMLButtonElement>(null)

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
					<a href="/#lab">Lab</a>
						<a href="/#notes">Notes</a>
					<a href="/#contact">Contact</a>
				</nav>
				<button className="icon-button theme-button" aria-label="Night mode" aria-pressed={daylight.night} onClick={daylight.toggle}>
					<Sun /><Moon />
				</button>
			</div>
		</header>
	)
}
