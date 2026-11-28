import Dialog from "./Dialog";
import { formatCLP } from "../utils/format";

export function EquipmentList({ items }) {
  return <ul className="small mb-2">
    {items.map(({ idImplemento, nombre, cantidad, fecha, hora }) =>
      <li key={[idImplemento, fecha, hora].join("/")}>{cantidad} × {nombre} · {fecha} · {hora.slice(0, 5)}</li>
    )}
  </ul>;
}

export default function GatewayReceipt({ booking, onClose }) {
  return <Dialog title="Comprobante de reserva" onClose={onClose}>
    <div className="print-receipt">
      <p className="text-primary fw-bold">DEPORTES SAN MIGUEL</p>
      <h2 className="h4">Reserva #{booking.idReserva}</h2>
      <dl>
        <dt>Cancha</dt><dd>{booking.nombreCanchaForaneo}</dd>
        <dt>Fecha y horario</dt><dd>{booking.fechaReserva} · {booking.horaInicio.slice(0, 5)}–{booking.horaFin.slice(0, 5)}</dd>
        {booking.implementos?.length > 0 && <>
          <dt>Equipamiento</dt>
          <dd><EquipmentList items={booking.implementos} /></dd>
        </>}
        <dt>Estado</dt><dd>{booking.estadoReserva}</dd>
        <dt>{booking.implementos?.length ? "Monto de cancha y equipamiento" : "Monto del bloque"}</dt><dd>{Number.isInteger(booking.montoPagado) ? formatCLP(booking.montoPagado) : "Monto histórico no disponible"}</dd>
      </dl>
    </div>
    <button type="button" className="btn btn-primary no-print" onClick={() => window.print()}>Imprimir comprobante</button>
  </Dialog>;
}
