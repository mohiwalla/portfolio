import type { Daylight } from "@/hooks/use-daylight"
import { Desk, Hill, Hood, Lighthouse, Mill, Ridge, Stars, Works } from "@/components/chapters"
import Stage from "@/components/stage"
import Trail from "@/components/trail"

export default function HomePage({ daylight }: { daylight: Daylight }) {
	return (
		<>
			<main id="main">
				<Hill daylight={daylight} />
				<Mill />
				<Lighthouse />
				<Works />
				<Ridge />
				<Stars />
				<Hood />
				<Desk />
			</main>
			<Trail />
			<Stage daylight={daylight} />
		</>
	)
}
