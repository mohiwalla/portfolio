import { useEffect, useState } from "react"
import { ArrowUp, ArrowUpRight, Check, Copy } from "lucide-react"
import { email, officialName } from "@/lib/config"
import SocialLinks from "./social-links"

export default function Footer() {
	const [status, setStatus] = useState("")
	useEffect(() => {
		if (!status) return
		const timer = window.setTimeout(() => setStatus(""), 3200)
		return () => window.clearTimeout(timer)
	}, [status])

	async function copyEmail() {
		try {
			await navigator.clipboard.writeText(email)
			setStatus("Copied")
		} catch {
			setStatus("Select the address to copy it manually.")
		}
	}

	return (
		<footer id="contact">
			<div className="frame">
				<div className="closing">
					<div className="polaroid">
						<img src="/art/kamal-on-bike.webp" width="460" height="460" alt="Kamal on his motorcycle" loading="lazy" />
						<span className="pixel">Kamaljot Singh · Punjab, India</span>
					</div>
					<div>
						<h2>Let’s talk.</h2>
						<p>I’m Kamaljot Singh. Off the clock, I ride motorcycles and play chess. Have something in mind we could build together?</p>
						<div className="email">
							<a href={`mailto:${email}`}>{email} <ArrowUpRight /></a>
							<button onClick={copyEmail} className="icon-button" aria-label="Copy email address">
								{status === "Copied" ? <Check /> : <Copy />}
							</button>
							<span role="status">{status}</span>
						</div>
					</div>
				</div>
				<div className="colophon">
					<span>© {new Date().getFullYear()} {officialName}</span>
					<SocialLinks />
					<a href="#top" className="text-link">Back to top <ArrowUp size={18} /></a>
				</div>
			</div>
		</footer>
	)
}
