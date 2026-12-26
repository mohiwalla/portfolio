import { useEffect, useState } from "react"
import HomePage from "./home"
import NotFound from "./not-found"
import Header from "@/components/header"
import { useDaylight } from "@/hooks/use-daylight"

export default function Router() {
	const daylight = useDaylight()
	const [path, setPath] = useState(() => location.pathname)
	useEffect(() => {
		const sync = () => setPath(location.pathname)
		window.addEventListener("popstate", sync)
		return () => window.removeEventListener("popstate", sync)
	}, [])
	const home = path === "/" || path === ""
	return (
		<>
			<Header daylight={daylight} />
			{home ? <HomePage daylight={daylight} /> : <NotFound />}
		</>
	)
}
