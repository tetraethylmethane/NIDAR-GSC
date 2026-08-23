import React from "react"
import "./App.css"
import FlightData from "pages/FlightData"
import Params from "pages/Params"
import "bootstrap/dist/css/bootstrap.min.css"
import { darker, text } from "./theme/Colors"
import { BrowserRouter as Router, Switch, Route, Redirect } from "react-router-dom"
import { Header } from "./components/Header.js"

const App = () => {
	return (
		<Router>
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
			</div>
		</Router>
	)
}

export default App
