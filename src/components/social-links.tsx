import { github, linkedin, email } from "@/lib/config"
import { Mail } from "lucide-react"

export default function SocialLinks() {
	return (
		<div className="socials">
			<a href={github} aria-label="GitHub" target="_blank" rel="noopener noreferrer">
				<img src="/marks/github.svg" width="24" height="24" alt="" />
			</a>
			<a href={linkedin} aria-label="LinkedIn" target="_blank" rel="noopener noreferrer">
				<img src="/marks/linkedin.svg" width="22" height="22" alt="" />
			</a>
			<a href={`mailto:${email}`} aria-label="Email Kamal">
				<Mail size={26} />
			</a>
		</div>
	)
}
