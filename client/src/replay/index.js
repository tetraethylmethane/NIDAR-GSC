/*
 * Replay backend — the hosted demo build only.
 *
 * Active when the client resolves its backend to "replay:" (see backend.js),
 * which happens only in a build made with REACT_APP_REPLAY=1, or when someone
 * types "replay" into Settings. The mission build never resolves to it.
 *
 * It answers the same endpoints the mission server does, from a recording of
 * three real ArduCopter SITL autopilots (scripts/make_replay.py). Nothing here
 * is invented: the recording has no detections, deliveries, RTK or video, so
 * the snapshot carries none -- the warnings say "no RTK" because SITL flew on a
 * plain 3D fix, which is the truth about that recording.
 */
import rec from "./sitl-mission.json"

const SCHEME = "replay:"
const isReplay = url => typeof url === "string" && url.startsWith(SCHEME)

const C = Object.fromEntries(rec.columns.map((c, i) => [c, i]))
const DURATION = rec.duration_s
const HOLD_S = 8 // pause on the landed state before looping
const SEARCH_ALT_M = 40 // search_alt in the recording

/* ------------------------------------------------------------------ clock */
const clock = {
	t: 0,
	speed: Number(new URLSearchParams(window.location.search).get("speed")) || 1,
	playing: true,
	last: performance.now(),
	listeners: new Set()
}

const now = () => {
	const p = performance.now()
	if (clock.playing) {
		clock.t += ((p - clock.last) / 1000) * clock.speed
		if (clock.t > DURATION + HOLD_S) clock.t = 0
	}
	clock.last = p
	return Math.min(clock.t, DURATION)
}

const emit = () => clock.listeners.forEach(f => f())
const control = {
	get t() { return now() },
	get speed() { return clock.speed },
	get playing() { return clock.playing },
	duration: DURATION,
	seek(t) { now(); clock.t = Math.max(0, Math.min(DURATION, t)); emit() },
	setSpeed(s) { now(); clock.speed = s; emit() },
	toggle() { now(); clock.playing = !clock.playing; emit() },
	subscribe(f) { clock.listeners.add(f); return () => clock.listeners.delete(f) }
}

/* ------------------------------------------------------------- per drone */
const R_EARTH = 6371000
const toRad = d => (d * Math.PI) / 180

const sampleAt = (rows, t) => {
	let lo = 0
	let hi = rows.length - 1
	if (t <= rows[0][C.t]) return [rows[0], rows[0], 0]
	if (t >= rows[hi][C.t]) return [rows[hi], rows[hi], 0]
	while (hi - lo > 1) {
		const mid = (lo + hi) >> 1
		if (rows[mid][C.t] <= t) lo = mid
		else hi = mid
	}
	const a = rows[lo]
	const b = rows[hi]
	return [a, b, (t - a[C.t]) / (b[C.t] - a[C.t] || 1)]
}

const lerp = (a, b, f) => a + (b - a) * f

const inside = (lat, lon, poly) => {
	let hit = false
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const [yi, xi] = poly[i]
		const [yj, xj] = poly[j]
		if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit
	}
	return hit
}

const eventsFor = {}
rec.events.forEach(([t, d, msg]) => (eventsFor[d] = eventsFor[d] || []).push([t, msg]))

const lastEvent = (did, t, re) => {
	let hit = null
	for (const [et, msg] of eventsFor[did] || []) {
		if (et > t) break
		const m = msg.match(re)
		if (m) hit = m
	}
	return hit
}

const vehicle = (did, t) => {
	const rows = rec.tracks[did]
	const [a, b, f] = sampleAt(rows, t)
	const lat = lerp(a[C.lat], b[C.lat], f)
	const lon = lerp(a[C.lon], b[C.lon], f)
	const dt = b[C.t] - a[C.t]
	let heading = null
	let gs = 0
	if (dt > 0) {
		const dy = toRad(b[C.lat] - a[C.lat]) * R_EARTH
		const dx = toRad(b[C.lon] - a[C.lon]) * R_EARTH * Math.cos(toRad(lat))
		gs = Math.hypot(dx, dy) / dt
		if (gs > 0.3) heading = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360
	}
	const mah = lerp(a[C.mah], b[C.mah], f)
	return {
		drone_id: Number(did),
		lat,
		lon,
		alt_m: lerp(a[C.alt_m], b[C.alt_m], f),
		heading_deg: heading,
		groundspeed_ms: gs,
		mode: rec.modes[a[C.mode]],
		armed: !!a[C.armed],
		battery_pct: Math.max(0, 100 * (1 - mah / rec.batt_mah)),
		battery_v: a[C.volt],
		gnss_fix: "3D",
		satellites: 10,
		link_rssi_dbm: null,
		mesh_peers: 2,
		updated: Date.now() / 1000,
		health: "OK",
		age_s: 0
	}
}

const phase = (did, v, t) => {
	const airborne = v.alt_m > 1
	if (lastEvent(did, t, /Disarming motors/)) return "LANDED"
	if (lastEvent(did, t, /Mission: \d+ RTL/)) return v.armed ? "RTH" : "LANDED"
	if (!airborne) return v.armed ? "SETUP" : "IDLE"
	const region = rec.regions[did]
	if (region && inside(v.lat, v.lon, region) && v.alt_m > SEARCH_ALT_M - 3) return "SEARCH"
	return "CLIMB"
}

const task = (did, t) => {
	const m = lastEvent(did, t, /Mission: (\d+) (\w+)/)
	return m ? { item: Number(m[1]), cmd: m[2] } : {}
}

/* -------------------------------------------------------------- snapshot */
const snapshot = () => {
	const t = now()
	const ids = Object.keys(rec.tracks)
	const vehicles = {}
	const phases = {}
	const tasks = {}
	ids.forEach(id => {
		vehicles[id] = vehicle(id, t)
		phases[id] = phase(id, vehicles[id], t)
		tasks[id] = task(id, t)
	})
	const warnings = []
	Object.values(vehicles).forEach(v => {
		if (v.battery_pct < 25) warnings.push(`drone ${v.drone_id}: battery ${v.battery_pct.toFixed(0)} %`)
		if (v.armed) warnings.push(`drone ${v.drone_id}: no RTK (${v.gnss_fix}) — geotags will be degraded`)
	})
	return {
		mission_mode: true,
		replay: { source: rec.source, t, duration_s: DURATION },
		vehicles,
		regions: rec.regions,
		phases,
		tasks,
		survivors: {},
		deliveries: {},
		progress: {
			found: 0,
			expected: 10,
			delivered: 0,
			elapsed_s: Math.round(t * 10) / 10,
			elapsed: `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`,
			bonus_window_s: Math.max(0, 900 - t),
			drones_ok: ids.length,
			drones_total: ids.length,
			rtk_fixed: 0
		},
		warnings
	}
}

const SAFETY = { state: "NO_RADIO", configured: false, replay: true }

/* The routes the mission server registers. Everything else 404s, exactly as a
 * mission build would -- the demo must not grow a command surface. */
const route = (method, path) => {
	if (method === "GET" && path === "/api/fleet") return [200, snapshot()]
	if (method === "GET" && path === "/api/safety/status") return [200, SAFETY]
	if (method === "POST" && path.startsWith("/api/safety/")) return [503, { error: "replay: no radio", ...SAFETY }]
	if (method === "GET" && path === "/") return [200, { name: "Ground Station Backend (replay)" }]
	if (path.startsWith("/uav") || path.startsWith("/image")) return [403, { error: "Blocked in mission mode" }]
	return [404, { error: "not found" }]
}

const answer = (method, url) => {
	const path = url.slice(SCHEME.length).split("?")[0] || "/"
	return route(method.toUpperCase(), path)
}

/* Install once, before the first poll. fetch() calls to "replay:/..." are
 * answered locally; every other request goes to the network unchanged. */
let installed = false
const installReplay = () => {
	if (installed || typeof window === "undefined") return
	installed = true
	const real = window.fetch.bind(window)
	window.fetch = (input, init = {}) => {
		const url = typeof input === "string" ? input : input && input.url
		if (!isReplay(url)) return real(input, init)
		const [status, body] = answer(init.method || "GET", url)
		return Promise.resolve(
			new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
		)
	}
}

export { SCHEME, isReplay, installReplay, answer, control, snapshot, rec as recording }
