import { useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import { Chess, type Square, SQUARES } from "chess.js"
import { Lightbulb, RotateCcw } from "lucide-react"

const position = "6k1/pp3ppp/2p5/8/2B5/2q5/PPP2PPP/4R1K1 w - - 0 1"
const names = { p: "pawn", r: "rook", b: "bishop", q: "queen", k: "king", n: "knight" }
const prompt = "White to move. Mate in one."

export default function ChessPuzzle() {
	const [game, setGame] = useState(() => new Chess(position))
	const [from, setFrom] = useState<Square>()
	const [cursor, setCursor] = useState<Square>("e1")
	const [message, setMessage] = useState(prompt)
	const board = useRef<HTMLDivElement>(null)
	const solved = game.isCheckmate()
	const moves = from ? game.moves({ square: from, verbose: true }) : []

	function choose(square: Square) {
		if (solved) return
		if (game.get(square)?.color === "w") {
			setFrom(square === from ? undefined : square)
			setMessage(prompt)
			return
		}

		const move = moves.find((move) => move.to === square)
		if (!move) {
			setMessage(from ? "Choose a highlighted square." : "Select a white piece first.")
			return
		}
		const next = new Chess(position)
		next.move(move)
		setFrom(undefined)
		if (next.isCheckmate()) {
			setGame(next)
			setMessage("Re8# — checkmate. Well played!")
		} else {
			setMessage(`${move.san} leaves Black a move. Try again.`)
		}
	}

	function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
		const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }
		if (event.key === "Escape") {
			setFrom(undefined)
			setMessage(solved ? "Checkmate!" : prompt)
			return
		}
		const offset = offsets[event.key]
		if (!offset) return
		event.preventDefault()
		const next = index + offset
		if (Math.abs(offset) === 1 && Math.floor(index / 8) !== Math.floor(next / 8)) return
		board.current?.querySelectorAll("button")[next]?.focus()
	}

	return (
		<div className="puzzle">
			<div className="board" ref={board} role="group" aria-label="Chess puzzle. Use arrow keys to move and Enter to select.">
				{SQUARES.map((square, i) => {
					const piece = game.get(square)
					const target = moves.some((move) => move.to === square)
					const pieceName = piece ? `${piece.color === "w" ? "White" : "Black"} ${names[piece.type]}` : "Empty"
					return (
						<div key={square} className={`cell ${(i + Math.floor(i / 8)) % 2 ? "green" : ""}`}>
							<button
								type="button"
								className={`square ${target ? "target" : ""}`}
								aria-pressed={from === square}
								aria-disabled={solved}
								tabIndex={square === cursor ? 0 : -1}
								aria-label={`${square}, ${pieceName}${target ? ", legal move" : ""}`}
								onKeyDown={(event) => navigate(event, i)}
								onFocus={() => setCursor(square)}
								onClick={() => choose(square)}
							>
								{piece && <img src={`/art/chess/${piece.color}${piece.type}.png`} alt="" loading="lazy" draggable="false" />}
							</button>
							{i % 8 === 0 && <small aria-hidden="true">{square[1]}</small>}
							{i >= 56 && <small aria-hidden="true" className="file">{square[0]}</small>}
						</div>
					)
				})}
			</div>
			<div className="puzzle-controls">
				<span role="status">{message}</span>
				{solved ? (
					<button onClick={() => { setGame(new Chess(position)); setMessage(prompt) }}>
						<RotateCcw /> Reset
					</button>
				) : (
					<button onClick={() => { setFrom("e1"); setMessage("The rook has an open file.") }}>
						<Lightbulb /> Hint
					</button>
				)}
			</div>
		</div>
	)
}
