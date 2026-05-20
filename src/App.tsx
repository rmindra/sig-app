import { useState } from "react";
import {
	BrowserRouter,
	Navigate,
	NavLink,
	Route,
	Routes,
} from "react-router-dom";
import "./App.css";
import AnalysisPage from "./pages/AnalysisPage";
import DashboardPage from "./pages/DashboardPage";
import MapPage from "./pages/MapPage";

const AppLayout = () => {
	const [menuOpen, setMenuOpen] = useState(false);
	const linkClass = ({ isActive }: { isActive: boolean }) =>
		`nav-link${isActive ? " active" : ""}`;

	return (
		<div className="app-shell">
			<header className={`app-header${menuOpen ? " is-open" : ""}`}>
				<div className="app-header__inner">
					<div className="app-brand">
						<span className="eyebrow">SIG Kesehatan 2025</span>
						<strong>Pemetaan fasilitas kesehatan Indonesia</strong>
					</div>
					<button
						className="nav-toggle"
						type="button"
						aria-expanded={menuOpen}
						aria-label="Toggle navigation"
						onClick={() => setMenuOpen((open) => !open)}
					>
						<span />
						<span />
						<span />
					</button>
					<nav className={`app-nav${menuOpen ? " is-open" : ""}`}>
						<NavLink
							to="/"
							end
							className={linkClass}
							onClick={() => setMenuOpen(false)}
						>
							Peta
						</NavLink>
						<NavLink
							to="/dashboard"
							className={linkClass}
							onClick={() => setMenuOpen(false)}
						>
							Dashboard
						</NavLink>
						<NavLink
							to="/analisa"
							className={linkClass}
							onClick={() => setMenuOpen(false)}
						>
							Analisa
						</NavLink>
					</nav>
				</div>
			</header>
			<Routes>
				<Route index element={<MapPage />} />
				<Route path="dashboard" element={<DashboardPage />} />
				<Route path="analisa" element={<AnalysisPage />} />
				<Route path="*" element={<Navigate to="/" replace />} />
			</Routes>
		</div>
	);
};

function App() {
	return (
		<BrowserRouter>
			<AppLayout />
		</BrowserRouter>
	);
}

export default App;
