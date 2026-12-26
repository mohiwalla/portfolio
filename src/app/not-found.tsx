import { ArrowLeft } from "lucide-react"

export default function NotFound() {
	return (
		<main className="lost" id="main">
			<title>Page not found — mohiwalla</title>
			<h1>Lost in the hills?</h1>
			<p className="lead">There’s nothing at this address.</p>
			<a href="/" className="button"><ArrowLeft aria-hidden="true" /> Back home</a>
		</main>
	)
}
