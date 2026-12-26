import { name } from "@/lib/config"

export default function Logo() {
	return (
		<a className="wordmark" href="/#top" aria-label="mohiwalla home">
			<img src="/images/logo.png" alt="" width="48" height="48" />
			{name}
		</a>
	)
}
