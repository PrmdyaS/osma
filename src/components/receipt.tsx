import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { rupiah } from "@/domain/money";
import { formatTimestamp } from "@/domain/time";
import { CHANNEL_LABEL } from "@/domain/types";
import type { SaleRecord } from "@/server/sales";

/** Hidden on screen; it is the only thing on the page when printing. */
export function Receipt({ sale }: { sale: SaleRecord | null }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!(mounted && sale)) {
    return null;
  }
  return createPortal(
    <div className="receipt">
      <div style={{ textAlign: "center" }}>
        <strong>OSMA</strong>
        <br />
        Osmanthus Tea
        <br />
        {formatTimestamp(sale.createdAt)}
        <br />
        No. {sale.number}
        <br />
        {CHANNEL_LABEL[sale.channel]} · {sale.cashierName}
        {sale.voidedAt && (
          <>
            <br />
            <strong>VOID</strong>
          </>
        )}
      </div>
      <hr />
      {sale.lines.map((line, index) => (
        <div key={index}>
          <div>
            {line.productName} ({line.size})
          </div>
          {line.addons.length > 0 && <div>+ {line.addons.join(", ")}</div>}
          <div>
            {line.sugar} sugar · {line.ice}
          </div>
          <div className="line">
            <span>
              {line.quantity} x {rupiah(line.unitPrice)}
            </span>
            <span>{rupiah(line.quantity * line.unitPrice)}</span>
          </div>
        </div>
      ))}
      <hr />
      {sale.discount > 0 && (
        <div className="line">
          <span>{sale.promoName}</span>
          <span>-{rupiah(sale.discount)}</span>
        </div>
      )}
      <div className="line">
        <strong>TOTAL</strong>
        <strong>{rupiah(sale.total)}</strong>
      </div>
      <div className="line">
        <span>Paid by</span>
        <span>{sale.payment.toUpperCase()}</span>
      </div>
      {sale.cashReceived !== null && (
        <>
          <div className="line">
            <span>Cash</span>
            <span>{rupiah(sale.cashReceived)}</span>
          </div>
          <div className="line">
            <span>Change</span>
            <span>{rupiah(sale.cashReceived - sale.total)}</span>
          </div>
        </>
      )}
      <hr />
      <div style={{ textAlign: "center" }}>Thank you!</div>
    </div>,
    document.body
  );
}
