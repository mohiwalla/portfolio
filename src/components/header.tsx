import { useEffect, useRef, useState } from "react"
import { Menu, Moon, Sun, Volume2, VolumeX, X } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"
import type { Daylight } from "@/hooks/use-daylight"
import { sound } from "@/world/link"
import Logo from "./logo"

export default function Header({ daylight }: { daylight: Daylight }) {
	const [open, setOpen] = useState(false)
	const [loud, setLoud] = useState(false)
	const menuButton = useRef<HTMLButtonElement>(null)

	useEffect(() => {
		if (!open) return
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return
			setOpen(false)
			menuButton.current?.focus()
		}
		window.addEventListener("keydown", onKey)
		return () => window.removeEventListener("keydown", onKey)
	}, [open])

	return (
		<header
			className="masthead"
			onBlur={event => {
				if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
			}}
		>
			<a className="skip-link" href="#work">Skip to my work</a>
			<Logo />
			<div className="bar">
			<nav id="navigation" className={open ? "open" : ""} aria-label="Main" onClick={() => setOpen(false)}>
				<a href="/#work">Work</a>
				<a href="/#lab">Side quests</a>
				<a href="/#hood">Under the hood</a>
				<a href="/#contact">Contact</a>
			</nav>
			<div className="switches">
				<Tooltip>
					<TooltipTrigger className="switch" aria-label="Sound" aria-pressed={loud} onClick={() => setLoud(sound.toggle())}>{loud ? <Volume2 /> : <VolumeX />}</TooltipTrigger>
					<TooltipContent className="tip" sideOffset={8}>{loud ? "Mute the valley" : "Hear the valley"}</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger className="switch" aria-label="Night mode" aria-pressed={daylight.night} onClick={daylight.toggle}>
						{daylight.night ? <Moon /> : <Sun />}
					</TooltipTrigger>
					<TooltipContent className="tip" sideOffset={8}>{daylight.night ? "Bring back the day" : "Skip to night"}</TooltipContent>
				</Tooltip>
				<span className="clock" aria-hidden="true">08:30</span>
				<button ref={menuButton} className="switch menu-button" aria-expanded={open} aria-controls="navigation" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
					{open ? <X /> : <Menu />}
				</button>
			</div>
			</div>
		</header>
	)
}
