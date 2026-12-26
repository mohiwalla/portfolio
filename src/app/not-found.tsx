import { ArrowLeft } from "lucide-react"

export default function NotFound() {
	return (
		<main className="hero" id="main">
			<title>Page not found — mohiwalla</title>
			<div className="landscape" aria-hidden="true" />
			<div className="intro frame">
				<h1>Lost in the hills?</h1>
				<p>404. I couldn’t find that page.</p>
				<a href="/" className="button"><ArrowLeft size={20} /> Back home</a>
			</div>
		</main>
	)
}
