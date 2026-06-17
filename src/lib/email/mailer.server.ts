import nodemailer from "nodemailer";

let _transport: nodemailer.Transporter | null = null;

function getTransport() {
  if (_transport) return _transport;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  if (!user || !pass) throw new Error("EMAIL_USER / EMAIL_PASS not configured");
  _transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
  return _transport;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail({ to, subject, html, text }: SendEmailInput) {
  const from = process.env.EMAIL_USER!;
  const transport = getTransport();
  await transport.sendMail({
    from: `"OPstore" <${from}>`,
    to,
    subject,
    html,
    text: text ?? html.replace(/<[^>]+>/g, " "),
  });
}

function formatINR(n: number) {
  return `₹${n.toLocaleString("en-IN")}`;
}

export function renderOrderConfirmation(order: {
  id: string;
  total: number;
  subtotal: number;
  shipping: number;
  payment: string;
  address: { fullName: string; line1: string; line2?: string; city: string; state: string; pincode: string; country: string };
  lines: { name: string; size: string; color: string; quantity: number; price: number; image: string }[];
}) {
  const rows = order.lines
    .map(
      (l) => `
      <tr>
        <td style="padding:12px;border-bottom:1px solid #eee">
          <img src="${l.image}" width="56" height="56" style="border-radius:6px;object-fit:cover;vertical-align:middle" />
          &nbsp;<strong>${l.name}</strong>
          <div style="color:#888;font-size:12px">${l.size} · ${l.color} · Qty ${l.quantity}</div>
        </td>
        <td style="padding:12px;border-bottom:1px solid #eee;text-align:right">${formatINR(l.price * l.quantity)}</td>
      </tr>`,
    )
    .join("");
  const a = order.address;
  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:640px;margin:0 auto;color:#111">
    <h1 style="font-weight:600;letter-spacing:-0.02em">Thanks for your order</h1>
    <p style="color:#555">Order <strong>#${order.id.slice(0, 8).toUpperCase()}</strong> — payment: ${order.payment.toUpperCase()}</p>
    <table style="width:100%;border-collapse:collapse;margin-top:16px">${rows}</table>
    <table style="width:100%;margin-top:16px;font-size:14px">
      <tr><td>Subtotal</td><td style="text-align:right">${formatINR(order.subtotal)}</td></tr>
      <tr><td>Shipping</td><td style="text-align:right">${order.shipping === 0 ? "Free" : formatINR(order.shipping)}</td></tr>
      <tr><td style="padding-top:8px;font-weight:600">Total</td><td style="padding-top:8px;text-align:right;font-weight:600">${formatINR(order.total)}</td></tr>
    </table>
    <h3 style="margin-top:24px">Shipping to</h3>
    <p style="color:#555;line-height:1.5">
      ${a.fullName}<br/>
      ${a.line1}${a.line2 ? `, ${a.line2}` : ""}<br/>
      ${a.city}, ${a.state} ${a.pincode}<br/>
      ${a.country}
    </p>
    <p style="margin-top:32px;color:#888;font-size:12px">OPstore · We'll email tracking details when your order ships.</p>
  </div>`;
}

export function renderAdminNewOrder(order: {
  id: string;
  total: number;
  payment: string;
  email: string;
  address: { fullName: string; phone: string };
}) {
  return `
  <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#111">
    <h2>New order received</h2>
    <p><strong>#${order.id.slice(0, 8).toUpperCase()}</strong> · ${formatINR(order.total)} · ${order.payment.toUpperCase()}</p>
    <p>Customer: ${order.address.fullName} (${order.email}) · ${order.address.phone}</p>
  </div>`;
}
