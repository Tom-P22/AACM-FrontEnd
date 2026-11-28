import { Navigate } from "react-router-dom";

export default function Soporte() {
  return <Navigate to="/solicitudes?nueva=incidente" replace />;
}
