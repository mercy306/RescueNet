import { useState } from "react";
import { useAuth } from "./hooks/useAuth";
import AdminDashboard from "./pages/admin/AdminDashboard";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import CitizenDashboard from "./pages/citizen/CitizenDashboard";
import DispatcherDashboard from "./pages/dispatcher/DispatcherDashboard";
import ResponseTeamDashboard from "./pages/response-team/ResponseTeamDashboard";

function App() {
    const { user, isAuthenticated } = useAuth();
    const [showRegister, setShowRegister] = useState(false);

    if (!isAuthenticated) {
        return showRegister ? (
            <Register onSwitchToLogin={() => setShowRegister(false)} />
        ) : (
            <Login onSwitchToRegister={() => setShowRegister(true)} />
        );
    }

    if (user?.role === "CITIZEN") {
        return <CitizenDashboard />;
    }

    if (user?.role === "DISPATCHER") {
        return <DispatcherDashboard />;
    }

    if (user?.role === "RESPONSE_TEAM") {
        return <ResponseTeamDashboard />;
    }

    if (user?.role === "ADMIN") {
        return <AdminDashboard />;
    }

    return <CitizenDashboard />;
}

export default App;
