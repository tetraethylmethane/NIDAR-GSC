/*
 * ReplayBar — play, pause, speed and seek for the recorded SITL mission.
 *
 * Rendered only while the backend resolves to "replay:". It is the one control
 * in the demo that the mission build does not have, and it controls nothing but
 * the playback clock.
 */
import { useEffect, useState } from "react"
import { control, recording } from "./index"
import { getUrl, setUrl } from "../backend"
import { isReplay } from "./index"

const SPEEDS = [1, 4, 16]

const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`

const bar = {
	position: "fixed",
	left: "50%",
	bottom: "0.8rem",
	transform: "translateX(-50%)",
	zIndex: 2000,
	display: "flex",
	alignItems: "center",
	gap: "0.6rem",
	padding: "0.45rem 0.8rem",
	maxWidth: "calc(100vw - 2rem)",
	background: "rgba(10, 11, 13, 0.92)",
	border: "1px solid rgba(255,255,255,0.12)",
	borderRadius: "8px",
	color: "#ddd",
	fontSize: "0.8rem",
	fontFamily: "monospace",
	boxShadow: "0 4px 16px rgba(0,0,0,0.4)"
}

const btn = active => ({
	background: active ? "#3a6df0" : "transparent",
	color: "#eee",
	border: "1px solid rgba(255,255,255,0.2)",
	borderRadius: "4px",
	padding: "0.1rem 0.5rem",
	cursor: "pointer",
	font: "inherit"
})

const ReplayBar = () => {
	const [, tick] = useState(0)
	useEffect(() => {
		const id = setInterval(() => tick(n => n + 1), 250)
		const off = control.subscribe(() => tick(n => n + 1))
		return () => {
			clearInterval(id)
			off()
		}
	}, [])

	/* Pointed at a live backend from the hosted page: say where, and offer
	 * the way back. */
	if (!isReplay(getUrl())) {
		return (
			<div style={bar} role="region" aria-label="Backend">
				<span style={{ color: "#8f8" }}>LIVE</span>
				<span>{getUrl()}</span>
				<button
					style={btn(false)}
					onClick={() => {
						setUrl("replay")
						window.location.reload()
					}}
				>
					Back to replay
				</button>
			</div>
		)
	}

	const t = control.t
	return (
		<div style={bar} role="region" aria-label="Replay controls">
			<span style={{ color: "#f5b942", whiteSpace: "nowrap" }} title={recording.note}>
				SITL REPLAY
			</span>
			<button style={btn(false)} onClick={() => control.toggle()} aria-label={control.playing ? "Pause" : "Play"}>
				{control.playing ? "❚❚" : "▶"}
			</button>
			<input
				type="range"
				min={0}
				max={control.duration}
				step={0.5}
				value={t}
				onChange={e => control.seek(Number(e.target.value))}
				style={{ width: "16rem", maxWidth: "30vw" }}
				aria-label="Mission time"
			/>
			<span style={{ whiteSpace: "nowrap" }}>
				{fmt(t)} / {fmt(control.duration)}
			</span>
			{SPEEDS.map(s => (
				<button key={s} style={btn(control.speed === s)} onClick={() => control.setSpeed(s)}>
					{s}×
				</button>
			))}
			<button
				style={btn(false)}
				title="Point this page at a running ground-station backend"
				onClick={() => {
					const u = window.prompt("Backend URL (e.g. http://127.0.0.1:5000)", "http://127.0.0.1:5000")
					if (u) {
						setUrl(u)
						window.location.reload()
					}
				}}
			>
				Live…
			</button>
		</div>
	)
}

export default ReplayBar
