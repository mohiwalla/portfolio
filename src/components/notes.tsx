import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from "@ui-sdk/react/accordion"
import { ArrowUpRight, ChevronDown } from "lucide-react"

const notes = [
	{
		title: "Two pixels in one character", repo: "terminal-dino", tag: "Terminal Dino",
		body: "A terminal cell is tall and narrow. Drawing one pixel per character stretched my dinosaur. I used the upper and lower half-block characters instead, so one cell holds two square pixels. Now the cactus looks like a cactus.",
		sample: "▀  +  ▄  =  █",
	},
	{
		title: "A chart that tells the truth", repo: "fluid-dashboards", tag: "Fluid Dashboards",
		body: "When I drag across a chart, I want the cursor to glide. But the number under it should come from a real reading. I let the crosshair travel along the curve and snap the value to the closest sample. Arrow keys step through the same readings.",
		sample: "←  Previous sample     Next sample  →",
	},
	{
		title: "The order that arrived twice", repo: "gumroad-airtable-demo", tag: "Gumroad to Airtable",
		body: "Airtable can save a sale just before the connection drops. Retrying blindly creates a duplicate. I match on the sale ID so a replay leaves the row alone, while a second purchase from the same email gets its own row.",
		sample: "First sync  +2 rows     Replay  +0 rows",
	},
	{
		title: "Finding a missing ten dollars", repo: "invoice-reconciliation-demo", tag: "Invoice reconciliation",
		body: "I gave my invoice parser two nearly identical repair bills. The line items matched, but one printed total was off by ten dollars. The useful output was a review row pointing straight back to the source PDF and the figures that disagreed.",
		sample: "$288.00  +  $16.38  =  $304.38",
	},
]

export default function Notes() {
	return (
		<section className="notes" id="notes" aria-labelledby="notes-title">
			<div className="frame">
				<h2 id="notes-title">Build notes</h2>
				<Accordion defaultValue={["terminal-dino"]}>
					{notes.map(note => (
						<AccordionItem key={note.repo} value={note.repo}>
							<AccordionHeader>
								<AccordionTrigger>{note.title} <ChevronDown /></AccordionTrigger>
							</AccordionHeader>
							<AccordionPanel>
								<p>{note.body}</p>
								<pre>{note.sample}</pre>
								<a href={"https://github.com/mohiwalla/" + note.repo} target="_blank" rel="noreferrer">{note.tag} <ArrowUpRight size={18} /></a>
							</AccordionPanel>
						</AccordionItem>
					))}
				</Accordion>
			</div>
		</section>
	)
}
