import { BrowserRouter, Routes, Route } from "react-router-dom"
import HomePage from "./home"
import NotFound from "./not-found"
import Header from "@/components/header"
import Footer from "@/components/footer"

import { useDaylight } from "@/hooks/use-daylight"

export default function Router() {
	const daylight = useDaylight()
	return (
		<BrowserRouter>
			<div id="top">
				<Header daylight={daylight} />
				<Routes>
					<Route path="/" element={<HomePage daylight={daylight} />} />
					<Route path="*" element={<NotFound />} />
				</Routes>
				<Footer />
			</div>
		</BrowserRouter>
	)
}
