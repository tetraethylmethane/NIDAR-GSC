import { answer, control, snapshot, recording } from "./index"

test("replay snapshot has the /api/fleet shape for all three drones", () => {
	control.seek(200)
	const s = snapshot()
	expect(s.mission_mode).toBe(true)
	expect(Object.keys(s.vehicles)).toEqual(["1", "2", "3"])
	Object.values(s.vehicles).forEach(v => {
		expect(typeof v.lat).toBe("number")
		expect(typeof v.lon).toBe("number")
		expect(v.alt_m).toBeGreaterThan(1)
	})
	expect(Object.values(s.phases)).toContain("SEARCH")
})

test("replay invents no detections or deliveries", () => {
	const s = snapshot()
	expect(s.survivors).toEqual({})
	expect(s.deliveries).toEqual({})
	expect(s.progress.rtk_fixed).toBe(0)
})

test("the replay has no command surface (SYS-20)", () => {
	expect(answer("POST", "replay:/uav/commands/insert")[0]).toBe(403)
	expect(answer("POST", "replay:/uav/arm")[0]).toBe(403)
	expect(answer("POST", "replay:/api/safety/abort")[0]).toBe(503)
	expect(answer("GET", "replay:/api/fleet")[0]).toBe(200)
})

test("every drone has landed by the end of the recording", () => {
	control.seek(recording.duration_s)
	const s = snapshot()
	Object.values(s.phases).forEach(p => expect(p).toBe("LANDED"))
})
