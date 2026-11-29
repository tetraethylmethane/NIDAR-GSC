import axios from "axios"
import { SCHEME, isReplay, answer } from "./replay"

/*
 * Where the ground-station backend lives.
 *
 * This used to be hardcoded to http://172.29.93.93:5000 -- a machine on the
 * previous team's network. Nothing in the repo could talk to a backend on any
 * other host without editing source and rebuilding, which is why the client and
 * server had never been run together.
 *
 * Resolution order, first match wins:
 *
 *   1. ?backend=http://host:5000     query string, for a one-off
 *   2. localStorage nidar_backend    sticky, survives reload
 *   3. REACT_APP_BACKEND             baked in at build time
 *   4. REACT_APP_REPLAY=1            hosted demo build: the SITL replay
 *   5. the host serving this page, port 5000
 *
 * (5) is the one that matters operationally: the mission laptop serves the
 * client and runs the backend, so "same host, port 5000" is correct without
 * anyone configuring anything. It is also the safe default under rule 8.4 --
 * it can only ever point at wherever the page itself came from, so it cannot
 * become an outbound internet call by accident.
 *
 * "replay" anywhere a URL is accepted selects the recorded SITL mission
 * (src/replay). It is answered inside the page and makes no request at all.
 */
const DEFAULT_PORT = 5000

const normalise = u => {
	const s = String(u).trim().replace(/\/+$/, "")
	return s === "replay" || s === SCHEME ? SCHEME : s
}

const resolveUrl = () => {
	if (typeof window === "undefined") return `http://127.0.0.1:${DEFAULT_PORT}`

	const q = new URLSearchParams(window.location.search).get("backend")
	if (q) return normalise(q)

	try {
		const stored = window.localStorage.getItem("nidar_backend")
		if (stored) return normalise(stored)
	} catch (e) {
		/* localStorage can throw in a sandboxed iframe; fall through. */
	}

	if (process.env.REACT_APP_BACKEND) {
		return normalise(process.env.REACT_APP_BACKEND)
	}

	if (process.env.REACT_APP_REPLAY === "1") return SCHEME

	const host = window.location.hostname || "127.0.0.1"
	return `http://${host}:${DEFAULT_PORT}`
}

var url = resolveUrl()

/* Shape a replay answer like an axios response, including the throw on a
 * non-2xx status, so callers cannot tell the difference. */
const replayCall = (method, endpoint) => {
	const [status, data] = answer(method, url + endpoint)
	const response = { status, data, headers: {}, config: {} }
	if (status >= 200 && status < 300) return Promise.resolve(response)
	const e = new Error(`Request failed with status code ${status}`)
	e.response = response
	return Promise.reject(e)
}

const httpget = async (endpoint, func, error) => {
    try {
        const response = isReplay(url)
            ? await replayCall("GET", endpoint)
            : await axios.get(url + endpoint, {
                headers: { "Content-Type": "application/json", Accept: "application/json" },
            })
        if (func) func(response)
        return response
    } catch (e) {
        if(error) {
            error(e)
        }
        if (e.response) {
            return {"error": e.response.status}
        }
    }
}

const httppost = async (endpoint, data, func) => {
    const response = isReplay(url)
        ? await replayCall("POST", endpoint)
        : await axios.post(url + endpoint, data)
    if (func) func(response)
    return response
}

const getUrl = () => {
    return url
}

const setUrl = (u) => {
    url = normalise(u)
    /* Remember it. Retyping the backend address after every reload during a
     * 5-minute setup window is exactly the sort of friction that produces a
     * mistake. */
    try {
        window.localStorage.setItem("nidar_backend", url)
    } catch (e) {
        /* not fatal */
    }
}

export { httpget, httppost, getUrl, setUrl }
