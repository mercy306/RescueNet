import { useState, type FormEvent } from "react";
import { MapPinIcon, MedicalIcon, ShieldAlertIcon } from "../../components/Icons";
import { register } from "../../services/auth.service";
import { getErrorMessage } from "../../utils/error";
import "./Auth.css";

interface RegisterProps {
    onSwitchToLogin: () => void;
}

function Register({ onSwitchToLogin }: RegisterProps) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setMessage("");
        setError("");
        setLoading(true);

        try {
            const response = await register({
                name: name.trim(),
                email: email.trim(),
                password
            });
            setMessage(
                response.message || "Account created successfully! You can now sign in."
            );
            setName("");
            setEmail("");
            setPassword("");
        } catch (err: unknown) {
            setError(getErrorMessage(err, "Registration failed."));
        } finally {
            setLoading(false);
        }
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
                        Citizen Safety Network
                    </div>
                    <h2>Report emergencies in seconds, track help live.</h2>
                    <p>
                        Create a citizen account to send location-tagged emergency alerts and monitor responder progress.
                    </p>

                    <div className="auth-features">
                        <div className="auth-feature-item">
                            <div className="auth-feature-icon">
                                <MapPinIcon size={16} />
                            </div>
                            <div>
                                <strong>One-Tap Location</strong>
                                <span>Share your exact GPS coordinates with dispatchers.</span>
                            </div>
                        </div>
                        <div className="auth-feature-item">
                            <div className="auth-feature-icon">
                                <ShieldAlertIcon size={16} />
                            </div>
                            <div>
                                <strong>Verified Triage</strong>
                                <span>Dedicated dispatchers verify and prioritize alerts.</span>
                            </div>
                        </div>
                        <div className="auth-feature-item">
                            <div className="auth-feature-icon">
                                <MedicalIcon size={16} />
                            </div>
                            <div>
                                <strong>Real-Time Updates</strong>
                                <span>See every milestone until the incident is resolved.</span>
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
                        <h2>Create an account</h2>
                        <p>Register as a citizen to report and track emergencies</p>
                    </div>

                    <form className="auth-form" onSubmit={handleSubmit}>
                        <div className="form-field">
                            <label htmlFor="register-name">Full Name</label>
                            <input
                                id="register-name"
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Jane Doe"
                                autoComplete="name"
                                minLength={2}
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="register-email">Email</label>
                            <input
                                id="register-email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="register-password">Password</label>
                            <div className="password-input-wrap">
                                <input
                                    id="register-password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="At least 6 characters"
                                    autoComplete="new-password"
                                    minLength={6}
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

                        {message && (
                            <div className="alert alert-success" role="status">
                                {message}{" "}
                                <button
                                    type="button"
                                    className="auth-link-btn"
                                    onClick={onSwitchToLogin}
                                >
                                    Sign in now
                                </button>
                            </div>
                        )}

                        <button className="auth-submit" type="submit" disabled={loading}>
                            {loading ? "Creating account..." : "Create Account"}
                        </button>
                    </form>

                    <div className="auth-footer">
                        Already have an account?{" "}
                        <button
                            type="button"
                            className="auth-link-btn"
                            onClick={onSwitchToLogin}
                        >
                            Sign in
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default Register;
