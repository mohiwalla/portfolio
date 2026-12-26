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
				<h2>Let’s talk.</h2>
				<p>Tell me what you’re building or challenge me to a game of chess.</p>
				<div className="email">
					<a href={`mailto:${email}`}>{email} <ArrowUpRight /></a>
					<button onClick={copyEmail} className="icon-button" aria-label="Copy email address">
						{status === "Copied" ? <Check /> : <Copy />}
					</button>
					<span role="status">{status}</span>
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
