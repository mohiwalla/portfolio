import { CHAPTERS, useValley } from "@/world/link"

/** The founder walks the trail as you scroll. Each stop is a real link. */
export default function Trail() {
	const { chapter } = useValley()
	return (
		<nav className="trail" aria-label="Places in the valley">
			<ol>
				{CHAPTERS.map(({ id, name }, i) => (
					<li key={id}>
						<a href={"#" + id} aria-current={i === chapter ? "step" : undefined} aria-label={name}><span>{name}</span></a>
					</li>
				))}
			</ol>
			<i className="walker" aria-hidden="true" />
		</nav>
	)
}
