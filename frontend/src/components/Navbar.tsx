import { useAuth } from "../hooks/useAuth";
import "./Navbar.css";

interface NavbarProps {
    subtitle?: string;
}

function Navbar({ subtitle = "Emergency Response Platform" }: NavbarProps) {
    const { user, logout } = useAuth();

    return (
        <header className="navbar">
            <div className="navbar-inner">
                <div className="navbar-brand">
                    <div className="navbar-mark" aria-hidden="true">
                        RN
                    </div>
                    <div>
                        <div className="navbar-title-row">
                            <h1>RescueNet</h1>
                            <span className="live-pill">
                                <span className="live-dot" aria-hidden="true" />
                                LIVE
                            </span>
                        </div>
                        <p>{subtitle}</p>
                    </div>
                </div>

                <div className="navbar-user">
                    <div className="navbar-user-meta">
                        <span className="navbar-user-name">{user?.name}</span>
                        {user?.role && (
                            <span className="role-pill">
                                {user.role.replaceAll("_", " ")}
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        className="navbar-logout"
                        onClick={logout}
                    >
                        Logout
                    </button>
                </div>
            </div>
        </header>
    );
}

export default Navbar;
