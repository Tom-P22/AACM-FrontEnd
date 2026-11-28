import { useEffect, useState } from "react";
import ConfirmDialog from "../ConfirmDialog";
import GatewayReceipt, { EquipmentList } from "../GatewayReceipt";
import { cancelMunicipalBooking, listMunicipalBookings } from "../../utils/gatewayReservas";
import { useNow } from "../../hooks/useNow";
import { formatCLP } from "../../utils/format";

const municipalTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Santiago", dateStyle: "short", timeStyle: "short",
});

export default function MunicipalBookings({ token, canCancel, users }) {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [detail, setDetail] = useState(null);
  const [pending, setPending] = useState(null);
  const busy = result?.page !== page || result?.revision !== revision;
  const now = municipalTime.format(useNow()).replace(" ", "T");

  useEffect(() => {
    const request = new AbortController();
    listMunicipalBookings(page, token, request.signal)
      .then((data) => { if (!request.signal.aborted) setResult({ ...data, page, revision }); })
      .catch((failure) => { if (!request.signal.aborted) setError(failure.message); });
    return () => request.abort();
  }, [page, revision, token]);

  async function cancel(booking) {
    setPending(null);
    setError("");
    setNotice("");
    try {
      await cancelMunicipalBooking(booking.idReserva, token);
      setNotice("Reserva cancelada.");
      setRevision((value) => value + 1);
    } catch (failure) { setError(failure.message); }
  }

  return <>
    {error && <p className="alert alert-warning" role="alert">{error} <button className="btn btn-link"
      onClick={() => { setError(""); setRevision((value) => value + 1); }}>Reintentar</button></p>}
    {notice && <p className="alert alert-success" role="status">{notice}</p>}
    {busy && !error && <p role="status">Cargando reservas municipales.</p>}
    {!busy && !result.reservas.length && <p className="alert alert-info">Aún no hay reservas registradas.</p>}
    {!busy && result.reservas.length > 0 && <div className="table-responsive card">
      <table className="table mb-0 align-middle">
        <thead className="table-light"><tr><th>Reserva</th><th>Vecino</th><th>Cancha y bloque</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>{result.reservas.map((booking) => {
          const owner = users.find((account) => Number(account.id) === Number(booking.idUsuario));
          const starts = booking.fechaReserva + "T" + booking.horaInicio.slice(0, 5);
          const cancellable = canCancel && starts > now && ["CONFIRMADA", "PENDIENTE"].includes(booking.estadoReserva);
          return <tr key={booking.idReserva}>
            <th scope="row">#{booking.idReserva}</th>
            <td>{owner?.nombre ?? "Vecino #" + booking.idUsuario}</td>
            <td><strong>{booking.nombreCanchaForaneo || "Cancha municipal"}</strong><br />
              <small>{booking.fechaReserva} · {booking.horaInicio.slice(0, 5)}–{booking.horaFin.slice(0, 5)}</small>
              {booking.implementos?.length > 0 && <EquipmentList items={booking.implementos} />}
            </td>
            <td>{booking.estadoReserva}{Number.isInteger(booking.montoPagado) && <><br /><small>{formatCLP(booking.montoPagado)}</small></>}</td>
            <td><div className="d-flex gap-2 flex-wrap">
              <button className="btn btn-sm btn-outline-primary" onClick={() => setDetail(booking)}>Ver detalle</button>
              {cancellable && <button className="btn btn-sm btn-outline-danger" onClick={() => setPending(booking)}>Cancelar reserva</button>}
            </div></td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    {(page > 0 || result?.haySiguiente) && <div className="d-flex gap-2 align-items-center mt-3">
      <button className="btn btn-outline-secondary btn-sm" disabled={busy || page === 0}
        onClick={() => { setError(""); setPage(page - 1); }}>Anterior</button>
      <span>Página {page + 1}</span>
      <button className="btn btn-outline-secondary btn-sm" disabled={busy || !result?.haySiguiente}
        onClick={() => { setError(""); setPage(page + 1); }}>Siguiente</button>
    </div>}
    {detail && <GatewayReceipt booking={detail} onClose={() => setDetail(null)} />}
    {pending && <ConfirmDialog title="Cancelar reserva" confirmLabel="Sí, cancelar reserva" onClose={() => setPending(null)} onConfirm={() => cancel(pending)}>
      <p>¿Quieres cancelar la reserva #{pending.idReserva} del {pending.fechaReserva}?</p>
      <p className="text-muted mb-0">Se liberará el bloque y quedará registrado como cancelado.</p>
    </ConfirmDialog>}
  </>;
}
