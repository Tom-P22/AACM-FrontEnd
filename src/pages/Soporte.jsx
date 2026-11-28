import { useState } from "react";
import { Navigate } from "react-router-dom";
import GatewayContactForm from "../components/GatewayContactForm";
import SupportTickets from "../components/SupportTickets";
import { useAuth } from "../context/AuthContext";

export default function Soporte() {
  const { user, token, usesBackend } = useAuth();
  const [revision, setRevision] = useState(0);
  if (!user) return <Navigate to="/login" replace />;
  if (!usesBackend) return <main className="container py-5"><p>El soporte de canchas está disponible con el servicio municipal conectado.</p></main>;
  return <main>
    <GatewayContactForm user={user} token={token} onCreated={() => setRevision((value) => value + 1)} />
    <div className="container pb-5"><SupportTickets token={token} userId={user.id} revision={revision} /></div>
  </main>;
}
