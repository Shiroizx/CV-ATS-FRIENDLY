import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { isAdminUser } from "../lib/authRole";

export default function AdminRoute({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
            </div>
        );
    }

    // Wajib login dan memiliki is_admin = true di app_metadata (otoritatif sisi server)
    if (!user || !isAdminUser(user)) {
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
}
