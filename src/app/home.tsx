import type { Daylight } from "@/hooks/use-daylight"
import Lab from "@/components/lab"
import Work from "@/components/work"
import "./stage.css"

export default function HomePage({ daylight }: { daylight: Daylight }) {
	return (
		<main id="main">
			<Work daylight={daylight} />
			<Lab />
		</main>
	)
}
