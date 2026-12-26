import Notes from "@/components/notes"
import Agents from "@/components/agents"
import type { Daylight } from "@/hooks/use-daylight"
import Lab from "@/components/lab"
import Work from "@/components/work"
import "./stage.css"

export default function HomePage({ daylight }: { daylight: Daylight }) {
	return (
		<main id="main">
			<Work daylight={daylight} />
			<Lab night={daylight.night} />
			<Agents />
			<Notes />
		</main>
	)
}
