// server.js - Pizza Pre-Order System Backend
const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

// ============= RESEND EMAIL =============
let Resend;
try {
  Resend = require("resend").Resend;
} catch (e) {
  console.warn("Resend not installed — emails disabled. Run: npm install resend");
}

const resend = Resend && process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM_EMAIL = "orders@orders.reorientplaces.com";
const CHEF_EMAIL = "admin@reorientplaces.com";

function buildCustomerEmail(order, businessName, slot, baseUrl) {
  const itemRows = order.items.map(item => {
    const mods = item.modifications && item.modifications.length > 0
      ? `<div style="font-size:13px;color:#a8a29e;margin-top:3px;">${item.modifications.join(", ")}</div>`
      : "";
    const comment = item.pizzaComments
      ? `<div style="font-size:13px;color:#a8a29e;font-style:italic;margin-top:2px;">"${item.pizzaComments}"</div>`
      : "";
    return `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #e8e2d9;vertical-align:top;">
          <div style="font-weight:500;color:#1c1917;">${item.name} x${item.quantity}</div>
          ${mods}${comment}
        </td>
        <td style="padding:12px 0;border-bottom:1px solid #e8e2d9;text-align:right;vertical-align:top;font-weight:600;color:#1c1917;">
          £${(item.price * item.quantity).toFixed(2)}
        </td>
      </tr>`;
  }).join("");

  const serviceDateLine = order.serviceDate
    ? `<p style="margin:0 0 6px;color:#57534e;font-size:15px;">
        <strong>Date:</strong> ${new Date(order.serviceDate).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
       </p>`
    : "";

  const commentsBlock = order.comments
    ? `<div style="margin-top:20px;padding:14px 16px;background:#f0e6e0;border-left:3px solid #c2714f;border-radius:0 4px 4px 0;font-size:14px;color:#57534e;">
        <strong>Your note:</strong> ${order.comments}
       </div>`
    : "";

  const cancelUrl = `${baseUrl}/cancel/${order.id}`;
  const contactSubject = encodeURIComponent(`Order #${order.id.slice(-6)} — amendment request`);
  const contactUrl = `mailto:${CHEF_EMAIL}?subject=${contactSubject}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order Confirmed</title>
</head>
<body style="margin:0;padding:0;background:#faf8f4;font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#faf8f4;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
          <tr>
            <td style="background:#ffffff;border:1px solid #e8e2d9;border-bottom:none;border-radius:4px 4px 0 0;padding:32px 32px 24px;text-align:center;">
              <h1 style="margin:0 0 6px;font-family:Georgia,'Playfair Display',serif;font-size:26px;font-weight:700;color:#1c1917;letter-spacing:-0.3px;">${businessName}</h1>
              <p style="margin:0;color:#a8a29e;font-size:14px;">Order Confirmation</p>
            </td>
          </tr>
          <tr>
            <td style="background:#ffffff;border:1px solid #e8e2d9;border-top:none;border-bottom:none;padding:0 32px 32px;">
              <p style="margin:0 0 24px;font-size:16px;color:#1c1917;">Thanks <strong>${order.customer.name}</strong>, your order is confirmed.</p>
              <div style="background:#faf8f4;border:1px solid #e8e2d9;border-radius:4px;padding:16px 20px;margin-bottom:24px;">
                <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#a8a29e;font-weight:600;">Collection Details</p>
                ${serviceDateLine}
                <p style="margin:0;color:#57534e;font-size:15px;"><strong>Pick up at:</strong> ${slot ? slot.time : "See your order details"}</p>
              </div>
              <table width="100%" cellpadding="0" cellspacing="0">
                <thead>
                  <tr>
                    <th style="text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#a8a29e;font-weight:600;padding-bottom:8px;border-bottom:2px solid #e8e2d9;">Item</th>
                    <th style="text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;color:#a8a29e;font-weight:600;padding-bottom:8px;border-bottom:2px solid #e8e2d9;">Price</th>
                  </tr>
                </thead>
                <tbody>${itemRows}</tbody>
                <tfoot>
                  <tr>
                    <td style="padding-top:16px;font-family:Georgia,serif;font-size:20px;font-weight:700;color:#1c1917;">Total</td>
                    <td style="padding-top:16px;font-family:Georgia,serif;font-size:20px;font-weight:700;color:#1c1917;text-align:right;">£${order.total.toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>
              ${commentsBlock}

              <!-- Cancel / Contact actions -->
              <div style="margin-top:28px;padding-top:20px;border-top:1px solid #e8e2d9;">
                <p style="margin:0 0 14px;font-size:13px;color:#a8a29e;line-height:1.6;">Need to make a change? You can cancel your order below, or get in touch if you'd like to amend it.</p>
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding-right:6px;">
                      <a href="${cancelUrl}" style="display:block;text-align:center;padding:10px;background:#1c1917;color:#ffffff;text-decoration:none;border-radius:3px;font-size:13px;font-weight:600;">Cancel Order</a>
                    </td>
                    <td style="padding-left:6px;">
                      <a href="${contactUrl}" style="display:block;text-align:center;padding:10px;background:#ffffff;color:#1c1917;text-decoration:none;border-radius:3px;font-size:13px;font-weight:600;border:1px solid #e8e2d9;">Contact Us</a>
                    </td>
                  </tr>
                </table>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#faf8f4;border:1px solid #e8e2d9;border-top:none;border-radius:0 0 4px 4px;padding:16px 32px;text-align:center;">
              <p style="margin:0;font-size:12px;color:#a8a29e;">Order #${order.id.slice(-6)}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildChefText(order, businessName, slot) {
  const itemLines = order.items.map(item => {
    let line = `  ${item.quantity}x ${item.name} — £${item.price.toFixed(2)}`;
    if (item.modifications && item.modifications.length > 0) line += `\n    Extras: ${item.modifications.join(", ")}`;
    if (item.pizzaComments) line += `\n    Note: ${item.pizzaComments}`;
    return line;
  }).join("\n");

  const serviceDate = order.serviceDate
    ? new Date(order.serviceDate).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })
    : null;

  return `New order for ${businessName}\n\nOrder #${order.id.slice(-6)}\n${serviceDate ? `Service date: ${serviceDate}\n` : ""}Pickup slot: ${slot ? slot.time : "Unknown"}\n\nCustomer: ${order.customer.name}\nEmail: ${order.customer.email}\nPhone: ${order.customer.phone || "Not provided"}\n\nItems:\n${itemLines}\n${order.comments ? `\nOrder note: ${order.comments}` : ""}\n\nTotal: £${order.total.toFixed(2)}\n`;
}

async function sendEditNotificationEmail(order, updatedItems, slot, businessName, baseUrl) {
  if (!resend) return;
  const cancelUrl = `${baseUrl}/cancel/${order.id}`;
  const contactSubject = encodeURIComponent(`Order #${order.id.slice(-6)} — query`);
  const cancelled = updatedItems.length === 0;
  const itemLines = updatedItems.map(i =>
    `${i.name} × ${i.quantity}${i.modifications && i.modifications.length > 0 ? ` (${i.modifications.join(', ')})` : ''}`
  ).join(', ');
  const newTotal = updatedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  resend.emails.send({
    from: `${businessName} <${FROM_EMAIL}>`,
    to: order.customer.email,
    subject: cancelled
      ? `Your order has been cancelled — ${businessName}`
      : `Your order has been updated — ${businessName}`,
    html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#faf8f4;font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#faf8f4;padding:40px 20px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr>
          <td style="background:#ffffff;border:1px solid #e8e2d9;border-bottom:none;border-radius:4px 4px 0 0;padding:32px 32px 24px;text-align:center;">
            <h1 style="margin:0 0 6px;font-family:Georgia,serif;font-size:26px;font-weight:700;color:#1c1917;">${businessName}</h1>
            <p style="margin:0;color:#a8a29e;font-size:14px;">${cancelled ? 'Order Cancelled' : 'Order Updated'}</p>
          </td>
        </tr>
        <tr>
          <td style="background:#ffffff;border:1px solid #e8e2d9;border-top:none;border-bottom:none;padding:0 32px 32px;">
            <p style="margin:24px 0;font-size:16px;color:#1c1917;">Hi <strong>${order.customer.name}</strong>,</p>
            ${cancelled
              ? `<p style="color:#57534e;">Your order has been cancelled by our team. If you have any questions please get in touch.</p>`
              : `<p style="color:#57534e;">Your order has been updated by our team. Here are your revised details:</p>
                 <div style="background:#faf8f4;border:1px solid #e8e2d9;border-radius:4px;padding:16px 20px;margin:16px 0;">
                   <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#a8a29e;font-weight:600;">Updated Order</p>
                   <p style="margin:0;color:#57534e;font-size:14px;">${itemLines}</p>
                   <p style="margin:8px 0 0;font-size:15px;font-weight:600;color:#1c1917;">Total: £${newTotal.toFixed(2)}</p>
                   ${slot ? `<p style="margin:6px 0 0;font-size:13px;color:#a8a29e;">Pickup at ${slot.time}</p>` : ''}
                 </div>`
            }
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">
              <tr>
                ${!cancelled ? `<td style="padding-right:6px;"><a href="${cancelUrl}" style="display:block;text-align:center;padding:10px;background:#1c1917;color:#ffffff;text-decoration:none;border-radius:3px;font-size:13px;font-weight:600;">Cancel Order</a></td>` : ''}
                <td ${!cancelled ? 'style="padding-left:6px;"' : ''}><a href="mailto:${CHEF_EMAIL}?subject=${contactSubject}" style="display:block;text-align:center;padding:10px;background:#ffffff;color:#1c1917;text-decoration:none;border-radius:3px;font-size:13px;font-weight:600;border:1px solid #e8e2d9;">Contact Us</a></td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="background:#faf8f4;border:1px solid #e8e2d9;border-top:none;border-radius:0 0 4px 4px;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#a8a29e;">Order #${order.id.slice(-6)}</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  }).catch(err => console.error("Edit notification email failed:", err.message));
}

async function sendMoveNotificationEmail(originalOrder, newOrder, newSlot, businessName, baseUrl) {
  if (!resend) return;
  const itemLines = newOrder.items.map(i =>
    `${i.name} × ${i.quantity}${i.modifications && i.modifications.length > 0 ? ` (${i.modifications.join(', ')})` : ''}`
  ).join(', ');
  const cancelUrl = `${baseUrl}/cancel/${newOrder.id}`;
  const contactSubject = encodeURIComponent(`Order #${newOrder.id.slice(-6)} — query`);

  resend.emails.send({
    from: `${businessName} <${FROM_EMAIL}>`,
    to: originalOrder.customer.email,
    subject: `Your order has been updated — ${businessName}`,
    html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Order Updated</title></head>
<body style="margin:0;padding:0;background:#faf8f4;font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#faf8f4;padding:40px 20px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr>
          <td style="background:#ffffff;border:1px solid #e8e2d9;border-bottom:none;border-radius:4px 4px 0 0;padding:32px 32px 24px;text-align:center;">
            <h1 style="margin:0 0 6px;font-family:Georgia,serif;font-size:26px;font-weight:700;color:#1c1917;">${businessName}</h1>
            <p style="margin:0;color:#a8a29e;font-size:14px;">Order Update</p>
          </td>
        </tr>
        <tr>
          <td style="background:#ffffff;border:1px solid #e8e2d9;border-top:none;border-bottom:none;padding:0 32px 32px;">
            <p style="margin:24px 0;font-size:16px;color:#1c1917;">Hi <strong>${originalOrder.customer.name}</strong>, your order has been updated by our team.</p>
            <div style="background:#faf8f4;border:1px solid #e8e2d9;border-radius:4px;padding:16px 20px;margin-bottom:24px;">
              <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#a8a29e;font-weight:600;">New Collection Details</p>
              <p style="margin:0;color:#57534e;font-size:15px;"><strong>Pick up at:</strong> ${newSlot ? newSlot.time : 'See below'}</p>
              <p style="margin:6px 0 0;color:#57534e;font-size:14px;">${itemLines}</p>
            </div>
            <p style="font-size:13px;color:#a8a29e;line-height:1.6;">If you have any questions or need to cancel, please use the options below.</p>
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">
              <tr>
                <td style="padding-right:6px;"><a href="${cancelUrl}" style="display:block;text-align:center;padding:10px;background:#1c1917;color:#ffffff;text-decoration:none;border-radius:3px;font-size:13px;font-weight:600;">Cancel Order</a></td>
                <td style="padding-left:6px;"><a href="mailto:${CHEF_EMAIL}?subject=${contactSubject}" style="display:block;text-align:center;padding:10px;background:#ffffff;color:#1c1917;text-decoration:none;border-radius:3px;font-size:13px;font-weight:600;border:1px solid #e8e2d9;">Contact Us</a></td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="background:#faf8f4;border:1px solid #e8e2d9;border-top:none;border-radius:0 0 4px 4px;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#a8a29e;">Order #${newOrder.id.slice(-6)}</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  }).catch(err => console.error("Move notification email failed:", err.message));
}

async function sendOrderEmails(order, businessName, slot, baseUrl) {
  if (!resend) { console.log("Email skipped — Resend not configured"); return; }
  const subject = `Order confirmed — #${order.id.slice(-6)} — ${businessName}`;
  resend.emails.send({ from: `${businessName} <${FROM_EMAIL}>`, to: order.customer.email, subject, html: buildCustomerEmail(order, businessName, slot, baseUrl) })
    .catch(err => console.error("Customer email failed:", err.message));
  resend.emails.send({ from: `${businessName} <${FROM_EMAIL}>`, to: CHEF_EMAIL, subject: `New order #${order.id.slice(-6)} — ${order.customer.name} — ${slot ? slot.time : "?"}`, text: buildChefText(order, businessName, slot) })
    .catch(err => console.error("Chef email failed:", err.message));
}

async function sendCancellationEmails(order, businessName, slot) {
  if (!resend) return;

  const itemLines = order.items.map(i => `  ${i.quantity}x ${i.name} — £${i.price.toFixed(2)}`).join("\n");

  // Chef notification
  resend.emails.send({
    from: `${businessName} <${FROM_EMAIL}>`,
    to: CHEF_EMAIL,
    subject: `Order CANCELLED #${order.id.slice(-6)} — ${order.customer.name} — ${slot ? slot.time : "?"}`,
    text: `Order cancelled by customer\n\nOrder #${order.id.slice(-6)}\nPickup slot: ${slot ? slot.time : "Unknown"}\n\nCustomer: ${order.customer.name}\nEmail: ${order.customer.email}\nPhone: ${order.customer.phone || "Not provided"}\n\nItems:\n${itemLines}\n\nTotal: £${order.total.toFixed(2)}\n`
  }).catch(err => console.error("Cancellation chef email failed:", err.message));

  // Customer confirmation
  resend.emails.send({
    from: `${businessName} <${FROM_EMAIL}>`,
    to: order.customer.email,
    subject: `Order cancelled — #${order.id.slice(-6)} — ${businessName}`,
    html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Order Cancelled</title></head>
<body style="margin:0;padding:0;background:#faf8f4;font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#faf8f4;padding:40px 20px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr>
          <td style="background:#ffffff;border:1px solid #e8e2d9;border-bottom:none;border-radius:4px 4px 0 0;padding:32px 32px 24px;text-align:center;">
            <h1 style="margin:0 0 6px;font-family:Georgia,serif;font-size:26px;font-weight:700;color:#1c1917;">${businessName}</h1>
            <p style="margin:0;color:#a8a29e;font-size:14px;">Order Cancelled</p>
          </td>
        </tr>
        <tr>
          <td style="background:#ffffff;border:1px solid #e8e2d9;border-top:none;border-bottom:none;padding:0 32px 32px;">
            <p style="margin:0 0 16px;font-size:16px;color:#1c1917;">Your order <strong>#${order.id.slice(-6)}</strong> has been cancelled.</p>
            <p style="margin:0 0 24px;font-size:14px;color:#57534e;">If you cancelled by mistake or would like to place a new order, please get in touch.</p>
            <a href="mailto:${CHEF_EMAIL}?subject=Order%20%23${order.id.slice(-6)}%20-%20query" style="display:inline-block;padding:10px 20px;background:#1c1917;color:#ffffff;text-decoration:none;border-radius:3px;font-size:13px;font-weight:600;">Contact Us</a>
          </td>
        </tr>
        <tr>
          <td style="background:#faf8f4;border:1px solid #e8e2d9;border-top:none;border-radius:0 0 4px 4px;padding:16px 32px;text-align:center;">
            <p style="margin:0;font-size:12px;color:#a8a29e;">Order #${order.id.slice(-6)}</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  }).catch(err => console.error("Cancellation customer email failed:", err.message));
}

async function syncOrderToSheets(newOrder, settings, menu, orders) {
  if (!settings.webhookUrl) return;
  try {
    // Build menu structure with colours
    const colBgs = ['#D6E4FF','#FFE8C2','#C8F5E0','#FADADD','#E8D5FF','#FFF3C0'];
    const colTexts = ['#1e3a6e','#7a3d00','#1a5c38','#7a1a3d','#3d1a7a','#6b4a00'];
    const availableMenu = menu.filter(m => m.available).map((m, i) => ({
      name: m.name,
      colIndex: i,
      bg: colBgs[i % 6],
      text: colTexts[i % 6]
    }));

    // Resolve slotTime from the order's own per-date grid (its custom grid if this
    // service date has one, otherwise the default template). Every order handled
    // here shares newOrder.serviceDate, so one lookup is correct for all of them.
    const slots = getSlotsForDate(newOrder.serviceDate);

    // Get all orders for this service date, sorted by slot time
    const serviceDateOrders = orders.filter(o =>
      o.serviceDate === newOrder.serviceDate && o.status !== 'cancelled'
    ).sort((a, b) => {
      const slotA = slots.find(s => s.id === a.slotId);
      const slotB = slots.find(s => s.id === b.slotId);
      return (slotA ? slotA.time : '99:99').localeCompare(slotB ? slotB.time : '99:99');
    });

    // Enrich with slotTime, itemCounts and splitNote
    const enriched = serviceDateOrders.map(order => {
      const slot = slots.find(s => s.id === order.slotId);
      const slotTime = slot ? slot.time : (order.slotTime || '');

      const linkedOrders = order.groupId
        ? orders.filter(o => o.id !== order.id && o.groupId === order.groupId && o.status !== 'cancelled')
        : [];

      const itemCounts = {};
      order.items.forEach(item => {
        if (!itemCounts[item.name]) itemCounts[item.name] = { total: 0, mods: {}, comments: [] };
        itemCounts[item.name].total += item.quantity;
        (item.modifications || []).forEach(mod => {
          itemCounts[item.name].mods[mod] = (itemCounts[item.name].mods[mod] || 0) + 1;
        });
        if (item.pizzaComments) itemCounts[item.name].comments.push(item.pizzaComments);
      });

      const linkedSlotTimes = linkedOrders.map(o => {
        const s = slots.find(sl => sl.id === o.slotId);
        return s ? s.time : (o.slotTime || '');
      });

      return {
        ...order,
        slotTime,
        itemCounts,
        splitNote: linkedOrders.length > 0 ? `Split → ${linkedSlotTimes.join(', ')}` : ''
      };
    });

    await fetch(settings.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceDate: newOrder.serviceDate,
        orders: enriched,
        menu: availableMenu
      }),
      redirect: 'follow'
    });
  } catch (err) {
    console.error('Auto sheets sync failed:', err.message);
  }
}


const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const DATA_DIR = '/opt/render/project/src/storage';
const MENU_FILE = path.join(DATA_DIR, "menu.json");
const SLOTS_FILE = path.join(DATA_DIR, "slots.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);

const initFile = (filepath, defaultData) => {
  if (!fs.existsSync(filepath)) fs.writeFileSync(filepath, JSON.stringify(defaultData, null, 2));
};

initFile(MENU_FILE, [
  { id: "1", name: "Margherita", description: "Classic tomato & mozzarella", price: 12, available: true, image: "" },
  { id: "2", name: "Pepperoni", description: "Spicy pepperoni & cheese", price: 14, available: true, image: "" },
  { id: "3", name: "Veggie Supreme", description: "Bell peppers, mushrooms, olives", price: 13, available: true, image: "" }
]);

initFile(SLOTS_FILE, [
  { id: "1", time: "17:00", capacity: 8, orders: [] },
  { id: "2", time: "17:30", capacity: 8, orders: [] },
  { id: "3", time: "18:00", capacity: 8, orders: [] },
  { id: "4", time: "18:30", capacity: 8, orders: [] },
  { id: "5", time: "19:00", capacity: 8, orders: [] },
  { id: "6", time: "19:30", capacity: 8, orders: [] }
]);

initFile(ORDERS_FILE, []);

initFile(SETTINGS_FILE, {
  businessName: "Pizza Truck no.1",
  tagline: "Fresh. Fast. Delicious.",
  logo: "",
  chefPassword: "chef123",
  capacityMode: "total",
  theme: "classic",
  earlyAccessCode: null,
  webhookUrl: null,
  menuNotice: null,
  extras: [
    { id: "1", name: "Gluten Free Base", price: 2, available: true },
    { id: "2", name: "Vegan Cheese", price: 1, available: true },
    { id: "3", name: "Extra Cheese", price: 1, available: true }
  ],
  serviceSchedule: []
});

const readJSON = (filepath) => JSON.parse(fs.readFileSync(filepath, "utf8"));
const writeJSON = (filepath, data) => fs.writeFileSync(filepath, JSON.stringify(data, null, 2));

const getExtras = () => {
  const settings = readJSON(SETTINGS_FILE);
  return settings.extras || [];
};

const getCapacityMode = () => {
  const settings = readJSON(SETTINGS_FILE);
  return settings.capacityMode || "total";
};

// Template-plus-override slot resolution.
// A service date uses its own grid only when it has opted in (useCustomSlots)
// and actually defines slots; otherwise it falls back to the default template
// in SLOTS_FILE. Passing no date (or a date with no custom grid) returns the template.
const getSlotsForDate = (serviceDate) => {
  if (serviceDate) {
    const settings = readJSON(SETTINGS_FILE);
    const sched = (settings.serviceSchedule || []).find(s => s.serviceDate === serviceDate);
    if (sched && sched.useCustomSlots && Array.isArray(sched.slots) && sched.slots.length > 0) {
      return sched.slots;
    }
  }
  return readJSON(SLOTS_FILE);
};

const calculateModificationPrice = (modifications) => {
  if (!modifications || modifications.length === 0) return 0;
  const extras = getExtras();
  return modifications.reduce((total, modName) => {
    const extra = extras.find(e => e.name === modName && e.available);
    return total + (extra ? extra.price : 0);
  }, 0);
};

// When serviceDate is undefined, count across all dates (legacy callers).
// When a date (or null) is given, scope strictly to orders for that same date.
const sameServiceDate = (orderServiceDate, serviceDate) =>
  serviceDate === undefined || (orderServiceDate || null) === (serviceDate || null);

const getSlotOrderCount = (slotId, serviceDate) => {
  const orders = readJSON(ORDERS_FILE);
  return orders
    .filter(order => order.slotId === slotId && order.status !== "cancelled" && sameServiceDate(order.serviceDate, serviceDate))
    .reduce((total, order) => total + order.items.reduce((sum, item) => sum + item.quantity, 0), 0);
};

const getSlotItemCounts = (slotId, serviceDate) => {
  const orders = readJSON(ORDERS_FILE);
  const counts = {};
  orders
    .filter(order => order.slotId === slotId && order.status !== "cancelled" && sameServiceDate(order.serviceDate, serviceDate))
    .forEach(order => {
      order.items.forEach(item => {
        counts[item.menuId] = (counts[item.menuId] || 0) + item.quantity;
      });
    });
  return counts;
};

// ============= MENU ROUTES =============
app.get("/api/menu", (req, res) => res.json(readJSON(MENU_FILE)));

app.post("/api/menu", (req, res) => {
  const menu = readJSON(MENU_FILE);
  const newItem = {
    id: Date.now().toString(),
    name: req.body.name,
    description: req.body.description || "",
    price: parseFloat(req.body.price),
    available: req.body.available !== false,
    image: req.body.image || "",
    slotLimit: req.body.slotLimit !== undefined ? req.body.slotLimit : null
  };
  menu.push(newItem);
  writeJSON(MENU_FILE, menu);
  res.json(newItem);
});

app.put("/api/menu/:id", (req, res) => {
  const menu = readJSON(MENU_FILE);
  const index = menu.findIndex(item => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: "Menu item not found" });
  menu[index] = {
    ...menu[index],
    name: req.body.name || menu[index].name,
    description: req.body.description !== undefined ? req.body.description : menu[index].description,
    price: req.body.price !== undefined ? parseFloat(req.body.price) : menu[index].price,
    available: req.body.available !== undefined ? req.body.available : menu[index].available,
    image: req.body.image !== undefined ? req.body.image : menu[index].image,
    slotLimit: req.body.slotLimit !== undefined ? req.body.slotLimit : menu[index].slotLimit
  };
  writeJSON(MENU_FILE, menu);
  res.json(menu[index]);
});

app.delete("/api/menu/:id", (req, res) => {
  const menu = readJSON(MENU_FILE);
  const filtered = menu.filter(item => item.id !== req.params.id);
  if (filtered.length === menu.length) return res.status(404).json({ error: "Menu item not found" });
  writeJSON(MENU_FILE, filtered);
  res.json({ success: true });
});

// ============= EXTRAS ROUTES =============
app.get("/api/extras", (req, res) => res.json(getExtras()));

app.post("/api/extras", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  if (!settings.extras) settings.extras = [];
  const newExtra = { id: Date.now().toString(), name: req.body.name, price: parseFloat(req.body.price), available: req.body.available !== false, menuItems: req.body.menuItems || [] };
  settings.extras.push(newExtra);
  writeJSON(SETTINGS_FILE, settings);
  res.json(newExtra);
});

app.put("/api/extras/:id", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  if (!settings.extras) settings.extras = [];
  const index = settings.extras.findIndex(e => e.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: "Extra not found" });
  settings.extras[index] = {
    ...settings.extras[index],
    name: req.body.name !== undefined ? req.body.name : settings.extras[index].name,
    price: req.body.price !== undefined ? parseFloat(req.body.price) : settings.extras[index].price,
    available: req.body.available !== undefined ? req.body.available : settings.extras[index].available,
    menuItems: req.body.menuItems !== undefined ? req.body.menuItems : (settings.extras[index].menuItems || [])
  };
  writeJSON(SETTINGS_FILE, settings);
  res.json(settings.extras[index]);
});

app.delete("/api/extras/:id", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  if (!settings.extras) settings.extras = [];
  const filtered = settings.extras.filter(e => e.id !== req.params.id);
  if (filtered.length === settings.extras.length) return res.status(404).json({ error: "Extra not found" });
  settings.extras = filtered;
  writeJSON(SETTINGS_FILE, settings);
  res.json({ success: true });
});

// ============= SLOT ROUTES =============
app.get("/api/slots", (req, res) => {
  const serviceDate = req.query.serviceDate;
  const slots = getSlotsForDate(serviceDate);
  const menu = readJSON(MENU_FILE);
  const capacityMode = getCapacityMode();

  const slotsWithAvailability = slots.map(slot => {
    const totalOrdered = getSlotOrderCount(slot.id, serviceDate);
    const itemCounts = getSlotItemCounts(slot.id, serviceDate);

    const itemAvailability = {};
    menu.forEach(item => {
      const ordered = itemCounts[item.id] || 0;
      const limit = (item.slotLimit !== null && item.slotLimit !== undefined) ? item.slotLimit : null;
      itemAvailability[item.id] = {
        ordered,
        limit,
        remaining: limit !== null ? Math.max(0, limit - ordered) : null
      };
    });

    return {
      ...slot,
      currentOrders: totalOrdered,
      remaining: slot.capacity - totalOrdered,
      capacityMode,
      itemAvailability
    };
  });

  res.json(slotsWithAvailability);
});

app.post("/api/slots", (req, res) => {
  const slots = readJSON(SLOTS_FILE);
  const newSlot = { id: Date.now().toString(), time: req.body.time, capacity: parseInt(req.body.capacity) || 8, orders: [] };
  slots.push(newSlot);
  slots.sort((a, b) => a.time.localeCompare(b.time));
  writeJSON(SLOTS_FILE, slots);
  res.json(newSlot);
});

app.put("/api/slots/:id", (req, res) => {
  const slots = readJSON(SLOTS_FILE);
  const index = slots.findIndex(slot => slot.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: "Slot not found" });
  slots[index] = {
    ...slots[index],
    time: req.body.time || slots[index].time,
    capacity: req.body.capacity !== undefined ? parseInt(req.body.capacity) : slots[index].capacity
  };
  writeJSON(SLOTS_FILE, slots);
  res.json(slots[index]);
});

app.delete("/api/slots/:id", (req, res) => {
  const slots = readJSON(SLOTS_FILE);
  const orders = readJSON(ORDERS_FILE);
  const hasOrders = orders.some(order => order.slotId === req.params.id && order.status !== "cancelled");
  if (hasOrders) return res.status(400).json({ error: "Cannot delete slot with existing orders" });
  const filtered = slots.filter(slot => slot.id !== req.params.id);
  if (filtered.length === slots.length) return res.status(404).json({ error: "Slot not found" });
  writeJSON(SLOTS_FILE, filtered);
  res.json({ success: true });
});

// ============= ORDER ROUTES =============
app.get("/api/orders", (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const template = readJSON(SLOTS_FILE);
  const settings = readJSON(SETTINGS_FILE);
  const schedule = settings.serviceSchedule || [];
  const slotsForDate = (sd) => {
    if (sd) {
      const s = schedule.find(x => x.serviceDate === sd);
      if (s && s.useCustomSlots && Array.isArray(s.slots) && s.slots.length > 0) return s.slots;
    }
    return template;
  };
  const menu = readJSON(MENU_FILE);
  const enrichedOrders = orders.map(order => {
    const slot = slotsForDate(order.serviceDate).find(s => s.id === order.slotId);
    const items = order.items.map(item => {
      const menuItem = menu.find(m => m.id === item.menuId);
      return { ...item, name: menuItem ? menuItem.name : "Unknown Item" };
    });
    return { ...order, slotTime: slot ? slot.time : "Unknown", items };
  });
  res.json(enrichedOrders);
});

app.post("/api/orders", (req, res) => {
  const { slotId, items, customer, comments } = req.body;
  if (!slotId || !items || items.length === 0) return res.status(400).json({ error: "Invalid order data" });
  if (!customer || !customer.name || !customer.email) return res.status(400).json({ error: "Customer name and email required" });

  const serviceDate = req.body.serviceDate;
  const slots = getSlotsForDate(serviceDate);
  const slot = slots.find(s => s.id === slotId);
  if (!slot) return res.status(404).json({ error: "Slot not found" });

  const capacityMode = getCapacityMode();
  const menu = readJSON(MENU_FILE);

  if (capacityMode === "total") {
    const currentOrders = getSlotOrderCount(slotId, serviceDate);
    const newOrderCount = items.reduce((sum, item) => sum + item.quantity, 0);
    if (currentOrders + newOrderCount > slot.capacity) {
      return res.status(400).json({ error: "Not enough capacity", remaining: slot.capacity - currentOrders, requested: newOrderCount });
    }
  } else {
    const itemCounts = getSlotItemCounts(slotId, serviceDate);
    for (const item of items) {
      const menuItem = menu.find(m => m.id === item.menuId);
      if (!menuItem) return res.status(404).json({ error: "Menu item not found" });
      if (menuItem.slotLimit !== null && menuItem.slotLimit !== undefined) {
        const currentCount = itemCounts[item.menuId] || 0;
        if (currentCount + item.quantity > menuItem.slotLimit) {
          return res.status(400).json({
            error: `Not enough capacity for ${menuItem.name}`,
            remaining: Math.max(0, menuItem.slotLimit - currentCount),
            requested: item.quantity
          });
        }
      }
    }
  }

  let total = 0;
  const enrichedItems = items.map(item => {
    const menuItem = menu.find(m => m.id === item.menuId);
    if (!menuItem) throw new Error("Menu item not found");
    const modPrice = calculateModificationPrice(item.modifications);
    const itemPrice = menuItem.price + modPrice;
    total += itemPrice * item.quantity;
    return {
      menuId: item.menuId,
      quantity: item.quantity,
      basePrice: menuItem.price,
      modPrice,
      price: itemPrice,
      name: menuItem.name,
      modifications: item.modifications || [],
      pizzaComments: item.pizzaComments || ""
    };
  });

  const orders = readJSON(ORDERS_FILE);
  const newOrder = {
    id: Date.now().toString(),
    groupId: req.body.groupId || null,
    slotId,
    items: enrichedItems,
    customer: { name: customer.name, email: customer.email, phone: customer.phone || "" },
    comments: comments || "",
    total,
    status: "confirmed",
    serviceDate: req.body.serviceDate || null,
    createdAt: new Date().toISOString()
  };
  orders.push(newOrder);
  writeJSON(ORDERS_FILE, orders);

  const settings = readJSON(SETTINGS_FILE);
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  sendOrderEmails(newOrder, settings.businessName || "Pizza Truck no.1", slot, baseUrl);

  // Auto-sync to Google Sheets — non-blocking, never affects order response
  const allOrders = readJSON(ORDERS_FILE);
  syncOrderToSheets(newOrder, settings, menu, allOrders).catch(err =>
    console.error("Sheets auto-sync error:", err.message)
  );

  res.json(newOrder);
});

app.post("/api/orders/:id/edit", (req, res) => {
  const { items } = req.body;
  if (!items) return res.status(400).json({ error: "items required" });

  const orders = readJSON(ORDERS_FILE);
  const menu = readJSON(MENU_FILE);
  const settings = readJSON(SETTINGS_FILE);
  const slots = readJSON(SLOTS_FILE);
  const extras = settings.extras || [];

  const orderIndex = orders.findIndex(o => o.id === req.params.id);
  if (orderIndex === -1) return res.status(404).json({ error: "Order not found" });

  const order = orders[orderIndex];
  const slot = slots.find(s => s.id === order.slotId);

  // Filter to items with quantity > 0
  const updatedItems = items.filter(i => i.quantity > 0).map(item => {
    const menuItem = menu.find(m => m.id === item.menuId);
    if (!menuItem) throw new Error(`Menu item not found: ${item.menuId}`);
    const modPrice = (item.modifications || []).reduce((sum, modName) => {
      const extra = extras.find(e => e.name === modName);
      return sum + (extra ? extra.price : 0);
    }, 0);
    const price = menuItem.price + modPrice;
    return {
      menuId: item.menuId,
      name: menuItem.name,
      quantity: item.quantity,
      basePrice: menuItem.price,
      modPrice,
      price,
      modifications: item.modifications || [],
      pizzaComments: item.pizzaComments || ''
    };
  });

  const newTotal = updatedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  if (updatedItems.length === 0) {
    // Cancel the order
    orders[orderIndex].status = 'cancelled';
    orders[orderIndex].items = [];
    orders[orderIndex].total = 0;
  } else {
    orders[orderIndex].items = updatedItems;
    orders[orderIndex].total = newTotal;
  }

  writeJSON(ORDERS_FILE, orders);

  // Notify customer
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  sendEditNotificationEmail(orders[orderIndex], updatedItems, slot, settings.businessName || "Pizza Truck", baseUrl);

  res.json({ success: true, order: orders[orderIndex] });
});

app.post("/api/orders/:id/move", (req, res) => {
  const { targetSlotId, itemsToMove } = req.body;
  if (!targetSlotId || !itemsToMove || itemsToMove.length === 0) {
    return res.status(400).json({ error: "targetSlotId and itemsToMove are required" });
  }

  const orders = readJSON(ORDERS_FILE);
  const menu = readJSON(MENU_FILE);
  const settings = readJSON(SETTINGS_FILE);

  const orderIndex = orders.findIndex(o => o.id === req.params.id);
  if (orderIndex === -1) return res.status(404).json({ error: "Order not found" });

  const order = orders[orderIndex];
  const slots = getSlotsForDate(order.serviceDate);
  const targetSlot = slots.find(s => s.id === targetSlotId);
  if (!targetSlot) return res.status(404).json({ error: "Target slot not found" });

  // Check capacity on target slot
  const totalToMove = itemsToMove.reduce((sum, i) => sum + i.quantity, 0);
  const currentInTarget = orders
    .filter(o => o.slotId === targetSlotId && o.status !== 'cancelled' && o.id !== order.id && (o.serviceDate || null) === (order.serviceDate || null))
    .reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0);
  if (currentInTarget + totalToMove > targetSlot.capacity) {
    return res.status(400).json({ error: `Not enough capacity in ${targetSlot.time} slot. Only ${targetSlot.capacity - currentInTarget} spaces available.` });
  }

  // Split the requested units out of the order, matching on item + modifications +
  // comments. Orders store one line per pizza, so moving "2 of 4 identical" must
  // remove exactly 2 matching units across those lines, never subtract 2 from each
  // line (which previously zeroed every line and deleted the remainder).
  const moveSig = (menuId, mods, comments) =>
    menuId + '|' + JSON.stringify([...(mods || [])].sort()) + '|' + (comments || '');

  const toRemove = {};
  itemsToMove.forEach(m => {
    const key = moveSig(m.menuId, m.modifications, m.pizzaComments);
    toRemove[key] = (toRemove[key] || 0) + (parseInt(m.quantity) || 0);
  });

  const movedItems = [];
  const remainingItems = [];
  order.items.forEach(line => {
    const key = moveSig(line.menuId, line.modifications, line.pizzaComments);
    let take = 0;
    if (toRemove[key] > 0) {
      take = Math.min(line.quantity, toRemove[key]);
      toRemove[key] -= take;
    }
    if (take > 0) movedItems.push({ ...line, quantity: take });
    const keep = line.quantity - take;
    if (keep > 0) remainingItems.push({ ...line, quantity: keep });
  });

  if (movedItems.length === 0) {
    return res.status(400).json({ error: "None of the selected items were found on this order." });
  }

  const movedTotal = movedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  // Keep the two halves linked as a split pair on the dashboard
  if (remainingItems.length > 0 && !order.groupId) {
    order.groupId = Date.now().toString() + "g";
  }

  // Update or cancel original order
  if (remainingItems.length === 0) {
    orders[orderIndex].status = 'cancelled';
    orders[orderIndex].items = [];
    orders[orderIndex].total = 0;
  } else {
    orders[orderIndex].items = remainingItems;
    orders[orderIndex].total = remainingItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  }

  // Create new order in target slot
  const newOrder = {
    id: Date.now().toString(),
    groupId: order.groupId || null,
    slotId: targetSlotId,
    items: movedItems,
    customer: order.customer,
    comments: order.comments || '',
    total: movedTotal,
    status: 'confirmed',
    serviceDate: order.serviceDate || null,
    createdAt: new Date().toISOString(),
    movedFrom: order.id
  };

  orders.push(newOrder);
  writeJSON(ORDERS_FILE, orders);

  // Send notification email to customer
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  const targetSlotObj = slots.find(s => s.id === targetSlotId);
  sendMoveNotificationEmail(order, newOrder, targetSlotObj, settings.businessName || "Pizza Truck", baseUrl);

  res.json({ success: true, newOrderId: newOrder.id });
});

app.put("/api/orders/:id/status", (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const index = orders.findIndex(order => order.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: "Order not found" });
  const validStatuses = ["confirmed", "preparing", "ready", "completed", "cancelled"];
  if (!validStatuses.includes(req.body.status)) return res.status(400).json({ error: "Invalid status" });
  orders[index].status = req.body.status;
  writeJSON(ORDERS_FILE, orders);
  res.json(orders[index]);
});

// ============= SETTINGS ROUTES =============
app.get("/api/settings", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  const { chefPassword, ...publicSettings } = settings;
  res.json(publicSettings);
});

app.put("/api/settings", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  const updatableFields = ['businessName', 'tagline', 'logo', 'chefPassword', 'serviceSchedule', 'extras', 'capacityMode', 'theme', 'earlyAccessCode', 'webhookUrl', 'menuNotice'];
  updatableFields.forEach(field => {
    if (req.body[field] !== undefined) settings[field] = req.body[field];
  });
  writeJSON(SETTINGS_FILE, settings);
  const { chefPassword, ...publicSettings } = settings;
  res.json(publicSettings);
});

app.post("/api/auth/chef", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  if (req.body.password === settings.chefPassword) {
    res.json({ success: true, token: "chef-authenticated" });
  } else {
    res.status(401).json({ error: "Invalid password" });
  }
});

// Generate a new early access code
app.post("/api/settings/generate-code", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  settings.earlyAccessCode = code;
  writeJSON(SETTINGS_FILE, settings);
  const { chefPassword, ...publicSettings } = settings;
  res.json(publicSettings);
});

// Validate early access code — used by customer page
app.get("/api/early-access/:code", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  const valid = settings.earlyAccessCode &&
    req.params.code.toUpperCase() === settings.earlyAccessCode.toUpperCase();
  res.json({ valid: !!valid });
});

// Temporary — customer emails for a service date (remove after use)
app.get("/api/orders/emails/:serviceDate", (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const emails = [...new Set(
    orders
      .filter(o => o.serviceDate === req.params.serviceDate && o.status !== 'cancelled')
      .map(o => o.customer.email)
      .filter(Boolean)
  )];
  res.setHeader('Content-Type', 'text/plain');
  res.send(emails.join('\n'));
});

// ============= CANCEL ROUTES =============

// Cancel page — served as HTML
app.get("/cancel/:orderId", (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cancel Order</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    :root { --cream:#faf8f4; --warm-white:#ffffff; --stone:#e8e2d9; --stone-dark:#d4ccbf; --ink:#1c1917; --ink-light:#57534e; --ink-faint:#a8a29e; --terracotta:#c2714f; }
    body { font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif; background:var(--cream); color:var(--ink); min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:1.5rem; }
    .box { background:var(--warm-white); border:1px solid var(--stone); border-radius:4px; padding:2.5rem 2rem; max-width:480px; width:100%; text-align:center; }
    h1 { font-family:'Playfair Display',Georgia,serif; font-size:1.75rem; font-weight:700; margin-bottom:0.5rem; color:var(--ink); }
    .subtitle { color:var(--ink-faint); font-size:0.875rem; margin-bottom:2rem; }
    .order-info { background:var(--cream); border:1px solid var(--stone); border-radius:4px; padding:1.25rem; margin-bottom:1.5rem; text-align:left; }
    .order-info-row { display:flex; justify-content:space-between; padding:0.375rem 0; border-bottom:1px solid var(--stone); font-size:0.9rem; }
    .order-info-row:last-child { border-bottom:none; }
    .order-info-label { color:var(--ink-faint); }
    .order-info-value { font-weight:600; color:var(--ink); }
    .warning { background:#fef2f2; border:1px solid #fecaca; border-left:3px solid #ef4444; border-radius:3px; padding:0.875rem 1rem; margin-bottom:1.5rem; font-size:0.875rem; color:#991b1b; text-align:left; display:none; }
    .warning.show { display:block; }
    .btn { display:block; width:100%; padding:0.875rem; border:none; border-radius:3px; font-size:0.95rem; font-weight:600; cursor:pointer; font-family:inherit; transition:background 0.15s; text-decoration:none; margin-bottom:0.75rem; }
    .btn-cancel { background:#dc2626; color:#ffffff; }
    .btn-cancel:hover { background:#b91c1c; }
    .btn-cancel:disabled { background:#a8a29e; cursor:not-allowed; }
    .btn-contact { background:var(--warm-white); color:var(--ink); border:1px solid var(--stone-dark); display:block; }
    .btn-contact:hover { background:var(--cream); }
    .success { display:none; }
    .success.show { display:block; }
    .loading { color:var(--ink-faint); font-size:0.9rem; }
  </style>
</head>
<body>
  <div class="box" id="main-box">
    <h1 id="business-title">Loading...</h1>
    <p class="subtitle">Order Management</p>
    <div id="loading" class="loading">Loading order details...</div>
    <div id="order-content" style="display:none;">
      <div class="order-info" id="order-info"></div>
      <div class="warning" id="warning-msg"></div>
      <button class="btn btn-cancel" id="cancel-btn" onclick="confirmCancel()">Cancel My Order</button>
      <a class="btn btn-contact" id="contact-link" href="#">Contact Us to Amend</a>
    </div>
    <div class="success" id="success-content">
      <p style="font-size:1.1rem;font-weight:600;color:var(--ink);margin-bottom:0.75rem;">Your order has been cancelled.</p>
      <p style="font-size:0.875rem;color:var(--ink-faint);">You'll receive a confirmation email shortly.</p>
    </div>
  </div>
  <script>
    const orderId = '${req.params.orderId}';
    let orderData = null;
    let businessName = '';

    async function loadOrder() {
      try {
        const [orderRes, settingsRes] = await Promise.all([
          fetch('/api/cancel/' + orderId),
          fetch('/api/settings')
        ]);
        const settings = await settingsRes.json();
        businessName = settings.businessName || 'Order';
        document.getElementById('business-title').textContent = businessName;

        if (!orderRes.ok) {
          const err = await orderRes.json();
          document.getElementById('loading').textContent = err.error || 'Order not found.';
          return;
        }

        orderData = await orderRes.json();
        document.getElementById('loading').style.display = 'none';
        document.getElementById('order-content').style.display = 'block';

        const contactSubject = encodeURIComponent('Order #' + orderId.slice(-6) + ' — amendment request');
        document.getElementById('contact-link').href = 'mailto:admin@reorientplaces.com?subject=' + contactSubject;

        const itemLines = orderData.items.map(i => i.name + ' x' + i.quantity).join(', ');
        document.getElementById('order-info').innerHTML =
          '<div class="order-info-row"><span class="order-info-label">Order</span><span class="order-info-value">#' + orderId.slice(-6) + '</span></div>' +
          '<div class="order-info-row"><span class="order-info-label">Pickup</span><span class="order-info-value">' + (orderData.slotTime || '—') + '</span></div>' +
          '<div class="order-info-row"><span class="order-info-label">Items</span><span class="order-info-value">' + itemLines + '</span></div>' +
          '<div class="order-info-row"><span class="order-info-label">Total</span><span class="order-info-value">£' + orderData.total.toFixed(2) + '</span></div>';

        if (orderData.tooLate) {
          const warning = document.getElementById('warning-msg');
          warning.textContent = 'This order cannot be cancelled — it is within 30 minutes of the pickup time. Please contact us if you need help.';
          warning.classList.add('show');
          document.getElementById('cancel-btn').disabled = true;
        }

        if (orderData.status === 'cancelled') {
          document.getElementById('loading').style.display = 'none';
          document.getElementById('order-content').style.display = 'none';
          document.getElementById('success-content').classList.add('show');
        }
      } catch (e) {
        document.getElementById('loading').textContent = 'Failed to load order. Please try again.';
      }
    }

    async function confirmCancel() {
      if (!confirm('Are you sure you want to cancel order #' + orderId.slice(-6) + '?')) return;
      const btn = document.getElementById('cancel-btn');
      btn.disabled = true;
      btn.textContent = 'Cancelling...';
      try {
        const res = await fetch('/api/cancel/' + orderId, { method: 'POST' });
        if (res.ok) {
          document.getElementById('order-content').style.display = 'none';
          document.getElementById('success-content').classList.add('show');
        } else {
          const err = await res.json();
          const warning = document.getElementById('warning-msg');
          warning.textContent = err.error || 'Failed to cancel order.';
          warning.classList.add('show');
          btn.disabled = false;
          btn.textContent = 'Cancel My Order';
        }
      } catch (e) {
        btn.disabled = false;
        btn.textContent = 'Cancel My Order';
      }
    }

    loadOrder();
  </script>
</body>
</html>`);
});

// Cancel API — GET (fetch order details for cancel page)
app.get("/api/cancel/:orderId", (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const slots = readJSON(SLOTS_FILE);
  const order = orders.find(o => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: "Order not found." });
  if (order.status === "cancelled") return res.json({ ...order, tooLate: false });

  const slot = slots.find(s => s.id === order.slotId);
  const slotTime = slot ? slot.time : null;

  // Check 30 min window
  let tooLate = false;
  if (slotTime) {
    const today = new Date();
    const [hours, minutes] = slotTime.split(":").map(Number);
    const slotDate = new Date(today);
    slotDate.setHours(hours, minutes, 0, 0);
    tooLate = (slotDate - today) < 30 * 60 * 1000;
  }

  res.json({ ...order, slotTime, tooLate });
});

// Cancel API — POST (perform cancellation)
app.post("/api/cancel/:orderId", (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const slots = readJSON(SLOTS_FILE);
  const index = orders.findIndex(o => o.id === req.params.orderId);
  if (index === -1) return res.status(404).json({ error: "Order not found." });

  const order = orders[index];
  if (order.status === "cancelled") return res.status(400).json({ error: "Order is already cancelled." });

  const slot = slots.find(s => s.id === order.slotId);
  const slotTime = slot ? slot.time : null;

  // Enforce 30 min window
  if (slotTime) {
    const today = new Date();
    const [hours, minutes] = slotTime.split(":").map(Number);
    const slotDate = new Date(today);
    slotDate.setHours(hours, minutes, 0, 0);
    if ((slotDate - today) < 30 * 60 * 1000) {
      return res.status(400).json({ error: "This order cannot be cancelled — it is within 30 minutes of the pickup time. Please contact us directly." });
    }
  }

  orders[index].status = "cancelled";
  writeJSON(ORDERS_FILE, orders);

  const settings = readJSON(SETTINGS_FILE);
  sendCancellationEmails(order, settings.businessName || "Pizza Truck no.1", slot);

  res.json({ success: true });
});

// ============= GOOGLE SHEETS SYNC =============
app.post("/api/sync/sheets", async (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  if (!settings.webhookUrl) {
    return res.status(400).json({ error: "No Google Sheets webhook URL configured. Add it in Settings." });
  }

  try {
    // Use native fetch (Node 18+) which handles redirects correctly
    const response = await fetch(settings.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
      redirect: "follow"
    });

    const text = await response.text();

    let result;
    try {
      result = JSON.parse(text);
    } catch (e) {
      return res.status(502).json({
        error: `Google Apps Script returned an unexpected response (HTTP ${response.status}). Check that your script is deployed as a Web App with "Anyone" access and that authorisation has been granted.`,
        raw: text.slice(0, 200)
      });
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: "Failed to sync: " + error.message });
  }
});

// ============= ARCHIVE =============
app.post("/api/orders/archive", (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const { serviceDate, serviceDates } = req.body || {};
  const ARCHIVE_DIR = path.join(DATA_DIR, "archives");
  if (!fs.existsSync(ARCHIVE_DIR)) fs.mkdirSync(ARCHIVE_DIR);

  let ordersToArchive, ordersToKeep;
  if (serviceDate) {
    ordersToArchive = orders.filter(o => o.serviceDate === serviceDate);
    ordersToKeep = orders.filter(o => o.serviceDate !== serviceDate);
  } else if (serviceDates && Array.isArray(serviceDates)) {
    ordersToArchive = orders.filter(o => serviceDates.includes(o.serviceDate));
    ordersToKeep = orders.filter(o => !serviceDates.includes(o.serviceDate));
  } else {
    ordersToArchive = orders;
    ordersToKeep = [];
  }

  if (ordersToArchive.length === 0) return res.json({ success: true, archived: 0, archiveFile: null });

  const today = new Date().toISOString().split('T')[0];
  const archiveFile = path.join(ARCHIVE_DIR, `orders_${today}_${Date.now()}.json`);
  writeJSON(archiveFile, { archivedAt: new Date().toISOString(), date: today, serviceDate: serviceDate || null, serviceDates: serviceDates || null, orders: ordersToArchive });
  writeJSON(ORDERS_FILE, ordersToKeep);
  res.json({ success: true, archived: ordersToArchive.length, archiveFile: path.basename(archiveFile) });
});

// ============= THEME CSS =============
const THEMES_DIR = path.join(__dirname, "themes");

// Debug route — remove after confirming themes work
app.get("/debug-themes", (req, res) => {
  const exists = fs.existsSync(THEMES_DIR);
  const files = exists ? fs.readdirSync(THEMES_DIR) : [];
  const settings = readJSON(SETTINGS_FILE);
  res.json({ themesDir: THEMES_DIR, exists, files, currentTheme: settings.theme });
});

app.get("/theme.css", (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  const theme = settings.theme || "classic";
  const safeName = theme.replace(/[^a-z0-9]/gi, "");
  const themePath = path.join(THEMES_DIR, `${safeName}.css`);
  const classicPath = path.join(THEMES_DIR, "classic.css");
  const filePath = fs.existsSync(themePath) ? themePath : classicPath;

  res.setHeader("Content-Type", "text/css");
  res.setHeader("Cache-Control", "no-cache");

  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
  } else {
    res.send("/* no theme file found — themesDir: " + THEMES_DIR + " */");
  }
});

// ============= START SERVER =============
const PORT = process.env.PORT || 3001;
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "customer.html")));
app.listen(PORT, () => {
  console.log(`🍕 Pizza Pre-Order Backend running on http://localhost:${PORT}`);
  console.log(`📂 Data stored in: ${DATA_DIR}`);
  console.log(`📧 Resend email: ${resend ? "enabled" : "disabled (set RESEND_API_KEY)"}`);
  console.log(`⚙️  Capacity mode: ${getCapacityMode()}`);
  console.log(`\n📱 Customer page: http://localhost:${PORT}/customer.html`);
  console.log(`👨‍🍳 Chef dashboard: http://localhost:${PORT}/chef.html`);
});
