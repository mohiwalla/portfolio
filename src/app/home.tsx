import { ArrowDown, ArrowUpRight } from "lucide-react"
import { decillion, github, officialName } from "@/lib/config"
import SocialLinks from "@/components/social-links"
import ChessPuzzle from "@/components/chess-puzzle"

const projects = [
	{
		id: "decillion",
		name: "Decillion",
		href: decillion,
		image: "/marks/decillion.svg",
		text: "I build custom AI teammates for Slack. One turns a project thread into a client update, then waits for someone on the team to approve it.",
	},
	{
		id: "yap",
		name: "Yap",
		href: "https://yap.mohiwalla.com/",
		image: "/marks/yap.svg",
		text: "Hold a key, speak, and release to type at your cursor. I built this open-source dictation app for macOS, Windows, and Linux.",
	},
	{
		id: "laddu",
		name: "Laddu",
		href: "https://laddu.wtf/",
		image: "/marks/laddu.webp",
		text: "An open-source assistant you can host yourself. Give it a task in Slack and it gets to work on its own computer, using the accounts you connect.",
	},
	{
		id: "dino",
		name: "Dino 3D",
		href: "https://dino.mohiwalla.com/",
		image: "/art/dino.webp",
		text: "I rebuilt the offline dinosaur game in 3D with Three.js. You can orbit the camera, race for a high score, and still trip over the first cactus.",
	},
]

function Work() {
	return (
		<section className="work frame" id="work" aria-labelledby="work-title">
			<div className="section-title">
				<h2 id="work-title">Selected work</h2>
				<a className="text-link" href={github} target="_blank" rel="noopener noreferrer">
					More on GitHub <ArrowUpRight size={19} />
				</a>
			</div>
			<div className="projects">
				{projects.map((project) => (
					<article key={project.id}>
						<a href={project.href} target="_blank" rel="noopener noreferrer">
							<div className={`cover ${project.id}`} aria-hidden="true">
								<img src={project.image} alt="" loading="lazy" />
							</div>
							<h3>{project.name} <ArrowUpRight /></h3>
						</a>
						<p>{project.text}</p>
					</article>
				))}
			</div>
		</section>
	)
}

export default function HomePage() {
	return (
		<main id="main">
			<section className="hero" aria-labelledby="hello">
				<div className="landscape" aria-hidden="true" />
				<div className="intro frame">
					<h1 id="hello">Hey, I’m Kamal.</h1>
					<p>
						Founder of <a href={decillion} target="_blank" rel="noopener noreferrer">Decillion</a>.
						I build AI agents, desktop apps, and the occasional game.
					</p>
					<div className="actions">
						<a href="#work" className="button">View my work <ArrowDown size={20} /></a>
						<SocialLinks />
					</div>
				</div>
			</section>
			<Work />
			<section className="about frame" id="about" aria-labelledby="about-title">
				<div className="bio">
					<div className="bio-heading">
						<img src="/art/kamal-on-bike.webp" width="112" height="112" alt="Kamal on his motorcycle" loading="lazy" />
						<h2 id="about-title">A bit about me</h2>
					</div>
					<p>
						I’m {officialName}, a founder from Punjab, India. You’ll find me online as mohiwalla.
						I wrote my first “Hello, World!” on July 14, 2022.
					</p>
					<p>
						At CIIR Solutions, I worked on payments and currency exchange. At Sifars, I built
						a support assistant that cites the product docs so people can check its answers.
					</p>
					<p>
						Now I run Decillion. I work mostly in TypeScript and React, then switch to
						Swift and Rust when I’m building desktop apps like Yap.
					</p>
					<p>I also play chess. Here’s a position you can finish in one move.</p>
				</div>
				<ChessPuzzle />
			</section>
		</main>
	)
}
