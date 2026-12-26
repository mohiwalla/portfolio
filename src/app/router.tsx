import { BrowserRouter, Routes, Route } from "react-router-dom"
import HomePage from "./home"
import NotFound from "./not-found"
import Header from "@/components/header"
import Footer from "@/components/footer"

export default function Router() {
	return (
		<BrowserRouter>
			<div id="top">
				<Header />
				<Routes>
					<Route path="/" element={<HomePage />} />
					<Route path="*" element={<NotFound />} />
				</Routes>
				<Footer />
			</div>
		</BrowserRouter>
	)
}
