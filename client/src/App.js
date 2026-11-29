import React from "react"
import "./App.css"
import FlightData from "pages/FlightData"
import Params from "pages/Params"
import "bootstrap/dist/css/bootstrap.min.css"
import { darker, text } from "./theme/Colors"
import { BrowserRouter as Router, Switch, Route, Redirect } from "react-router-dom"
import { Header } from "./components/Header.js"
import ReplayBar from "./replay/ReplayBar"
import { isReplay } from "./replay"
import { getUrl } from "./backend"

/* The hosted demo shows its playback bar; a mission build shows it only if
 * someone deliberately selects "replay" in Settings. */
const showReplayBar = process.env.REACT_APP_REPLAY === "1" || isReplay(getUrl())

const App = () => {
	return (
		<Router basename={process.env.PUBLIC_URL || "/"}>
			<div
				style={{
					background: darker,
					color: text,
					height: "100vh",
					display: "grid",
					gridTemplateRows: "3.5rem auto",
					overflow: "hidden",
				}}
			>
				<Header />
				<Switch>
					<Route path="/flight-data">
						<FlightData />
					</Route>

					<Route path="/params">
						<Params />
					</Route>

					<Route path="/">
						<Redirect to="/flight-data" />
					</Route>
				</Switch>
				{showReplayBar && <ReplayBar />}
			</div>
		</Router>
	)
}

export default App
