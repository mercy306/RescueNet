import { useState, type FormEvent } from "react";
import { MapPinIcon, MedicalIcon, ShieldAlertIcon } from "../../components/Icons";
import { useAuth } from "../../hooks/useAuth";
import { getErrorMessage } from "../../utils/error";
import "./Auth.css";

interface LoginProps {
    onSwitchToRegister: () => void;
}

const STAFF_ACCOUNTS = [
    { role: "Admin", email: "admin@rescuenet.com" },
    { role: "Dispatcher", email: "dispatcher@rescuenet.com" },
    { role: "Response Team", email: "team@rescuenet.com" }
];

function Login({ onSwitchToRegister }: LoginProps) {
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            await login({ email: email.trim(), password });
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Login failed. Please try again."));
        } finally {
            setLoading(false);
        }
    };

    const fillAccount = (accountEmail: string) => {
        setEmail(accountEmail);
        setPassword("Password123!");
        setError("");
    };

    return (
        <div className="auth-page">
            <aside className="auth-hero">
                <div className="auth-hero-brand">
                    <div className="auth-brand-mark" aria-hidden="true">
                        RN
                    </div>
                    <div>
                        <h1>RescueNet</h1>
                        <span>Emergency Response Platform</span>
                    </div>
                </div>

                <div className="auth-hero-body">
                    <div className="auth-hero-badge">
                        <span className="live-dot" aria-hidden="true" />
                        24/7 Rapid Dispatch Network
                    </div>
                    <h2>Every second counts when emergencies happen.</h2>
                    <p>
                        Report incidents with pinpoint GPS, coordinate dispatchers, and track field response teams in real time.
                    </p>

                    <div className="auth-features">
                        <div className="auth-feature-item">
                            <div className="auth-feature-icon">
                                <MapPinIcon size={16} />
                            </div>
                            <div>
                                <strong>Instant GPS Pinpointing</strong>
                                <span>Automatic location capture with manual fallback.</span>
                            </div>
                        </div>
                        <div className="auth-feature-item">
                            <div className="auth-feature-icon">
                                <ShieldAlertIcon size={16} />
                            </div>
                            <div>
                                <strong>Smart Duplicate Triage</strong>
                                <span>Proximity detection flags nearby duplicate alerts.</span>
                            </div>
                        </div>
                        <div className="auth-feature-item">
                            <div className="auth-feature-icon">
                                <MedicalIcon size={16} />
                            </div>
                            <div>
                                <strong>Live Status Pipeline</strong>
                                <span>Track every stage from report to resolution.</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="auth-hero-foot">
                    RescueNet Command &bull; Citizen, Dispatcher &amp; Field Operations
                </div>
            </aside>

            <main className="auth-form-panel">
                <div className="auth-card">
                    <div className="auth-header">
                        <h2>Welcome back</h2>
                        <p>Sign in to access your dashboard</p>
                    </div>

                    <form className="auth-form" onSubmit={handleSubmit}>
                        <div className="form-field">
                            <label htmlFor="login-email">Email</label>
                            <input
                                id="login-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="login-password">Password</label>
                            <div className="password-input-wrap">
                                <input
                                    id="login-password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    required
                                />
                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={
                                        showPassword ? "Hide password" : "Show password"
                                    }
                                >
                                    {showPassword ? "Hide" : "Show"}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div className="alert alert-error" role="alert">
                                {error}
                            </div>
                        )}

                        <button className="auth-submit" type="submit" disabled={loading}>
                            {loading ? "Signing in..." : "Sign In"}
                        </button>
                    </form>

                    <div className="auth-footer">
                        Don&apos;t have an account?{" "}
                        <button
                            type="button"
                            className="auth-link-btn"
                            onClick={onSwitchToRegister}
                        >
                            Register as a citizen
                        </button>
                    </div>

                    <div className="staff-accounts-box">
                        <div className="staff-accounts-title">
                            Staff Accounts (Click to Fill)
                        </div>
                        <div className="staff-accounts-list">
                            {STAFF_ACCOUNTS.map((acc) => (
                                <button
                                    key={acc.email}
                                    type="button"
                                    className="staff-account-btn"
                                    onClick={() => fillAccount(acc.email)}
                                >
                                    <span>{acc.email}</span>
                                    <span className="staff-account-role">
                                        {acc.role}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default Login;
