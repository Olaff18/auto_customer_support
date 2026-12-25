// In-browser fake API used by the public "#/demo" sandbox. No network, no server, no real data:
// everything lives in memory and disappears when the tab reloads.

const ago = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();

function seed() {
  const msg = (id, customerEmail, text, over = {}) => ({
    id,
    customerEmail,
    text,
    status: "unresolved",
    priority: null,
    category: null,
    assignedTo: null,
    reply: null,
    repliedAt: null,
    repliedBy: null,
    deliveryStatus: null,
    deliveryError: null,
    createdAt: ago(id * 37),
    updatedAt: ago(id * 37),
    ...over,
  });
  return {
    nextId: 100,
    messages: [
      msg(
        1,
        "anna@example.com",
        "Where is my order #4821? It was due last Friday and the tracking has not updated in 5 days.",
        { priority: "urgent", category: "shipping", assignedTo: "Sam" },
      ),
      msg(
        2,
        "bob@example.com",
        "I was charged twice for the same order. Please refund the duplicate payment.",
        { priority: "high", category: "billing" },
      ),
      msg(3, "carol@example.com", "How long does standard shipping take to Poland?"),
      msg(4, "dev@example.com", "The checkout page shows an error when I enter my promo code.", {
        priority: "normal",
        category: "technical",
      }),
      msg(5, "erin@example.com", "Can I change the email address on my account?", {
        category: "account",
      }),
      msg(6, "farid@example.com", "My package arrived damaged. I would like a refund.", {
        status: "resolved",
        priority: "normal",
        category: "billing",
        reply:
          "Hi Farid, sorry about that! We have issued a full refund to your original payment method; it should arrive within 14 days.",
        repliedAt: ago(200),
        repliedBy: "demo",
        deliveryStatus: "sent",
      }),
      msg(7, "gina@example.com", "Do you offer express delivery?", {
        status: "resolved",
        priority: "low",
        category: "shipping",
        reply: "Yes! Express delivery takes 1-2 business days.",
        repliedAt: ago(500),
        repliedBy: "demo",
        deliveryStatus: "failed",
        deliveryError: "Mailbox full (sample failure)",
      }),
    ],
    audit: { 1: [{ id: 1, actor: "admin", action: "triage", createdAt: ago(30) }] },
    kb: [
      {
        id: 1,
        title: "Refund policy",
        body: "Refunds are issued to the original payment method within 14 days of purchase. Items must be unused.",
      },
      {
        id: 2,
        title: "Shipping times",
        body: "Standard shipping takes 3-5 business days. Express shipping takes 1-2 business days. Tracking is emailed when your order ships.",
      },
    ],
    canned: [
      {
        id: 1,
        title: "Thanks and follow up",
        body: "Thanks for contacting us! A team member will follow up within one business day.",
      },
    ],
  };
}

const CSV_COLUMNS = ["id", "customerEmail", "status", "priority", "category", "assignedTo", "text"];
const csvCell = (v) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

function guessTriage(text) {
  const t = text.toLowerCase();
  const category = /refund|charge|payment|invoice|price/.test(t)
    ? "billing"
    : /ship|order|deliver|track|package/.test(t)
      ? "shipping"
      : /error|bug|crash|checkout|promo/.test(t)
        ? "technical"
        : /account|password|email address|login/.test(t)
          ? "account"
          : "other";
  const priority = /lost|twice|urgent|never arrived|damaged/.test(t) ? "high" : "normal";
  return { category, priority };
}

function words(text) {
  return new Set(text.toLowerCase().match(/[a-z]{4,}/g) || []);
}

export function createDemoAdapter() {
  const db = seed();
  const find = (id) => db.messages.find((m) => m.id === Number(id));
  const touch = (m, action) => {
    m.updatedAt = new Date().toISOString();
    (db.audit[m.id] ||= []).push({
      id: Date.now() + Math.random(),
      actor: "demo",
      action,
      createdAt: m.updatedAt,
    });
    return { ...m };
  };

  const respond = (config, data, status = 200) => ({
    data,
    status,
    statusText: "OK",
    headers: {},
    config,
    request: {},
  });
  const fail = (status, error) => {
    throw Object.assign(new Error(error), { response: { status, data: { error } } });
  };

  return async (config) => {
    const method = (config.method || "get").toLowerCase();
    const url = (config.url || "").split("?")[0];
    const params = config.params || {};
    const body =
      typeof config.data === "string" && config.data ? JSON.parse(config.data) : config.data || {};
    await new Promise((r) => setTimeout(r, 120)); // feel like a network call
    let m;

    if (url === "/auth/login") return respond(config, { token: "demo" });
    if (url === "/auth/logout") return respond(config, { ok: true });

    if (url === "/messages" && method === "get") {
      let rows = [...db.messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (params.status) rows = rows.filter((x) => x.status === params.status);
      if (params.category) rows = rows.filter((x) => x.category === params.category);
      if (params.priority) rows = rows.filter((x) => x.priority === params.priority);
      if (params.unassigned) rows = rows.filter((x) => !x.assignedTo);
      if (params.q) {
        const q = String(params.q).toLowerCase();
        rows = rows.filter((x) =>
          `${x.customerEmail} ${x.text} ${x.reply || ""}`.toLowerCase().includes(q),
        );
      }
      const page = Number(params.page) || 1;
      const limit = Number(params.limit) || 25;
      return respond(config, {
        data: rows.slice((page - 1) * limit, page * limit),
        page,
        limit,
        total: rows.length,
      });
    }

    if (url === "/messages/export.csv") {
      const lines = [
        CSV_COLUMNS.join(","),
        ...db.messages.map((x) => CSV_COLUMNS.map((c) => csvCell(x[c])).join(",")),
      ];
      return respond(config, new Blob([lines.join("\n")], { type: "text/csv" }));
    }

    const item = url.match(/^\/messages\/(\d+)(?:\/([\w-]+))?$/);
    if (item) {
      m = find(item[1]);
      if (!m) fail(404, "Message not found");
      const action = item[2];
      if (!action && method === "get") return respond(config, { ...m });
      if (action === "audit") return respond(config, { data: db.audit[m.id] || [] });
      if (action === "ai-reply") {
        const mine = words(m.text);
        const score = (art) =>
          [...words(`${art.title} ${art.body}`)].filter((w) => mine.has(w)).length;
        const best = db.kb.map((art) => ({ art, n: score(art) })).sort((x, y) => y.n - x.n)[0];
        const hit = best && best.n >= 2 ? best.art : null;
        const reply = hit
          ? `Hi there,\n\nThanks for reaching out. ${hit.body}\n\nLet us know if there is anything else we can help with.\n\nBest regards,\nSupport team`
          : "Hi there,\n\nThanks for reaching out. A team member will follow up with you shortly.\n\nBest regards,\nSupport team";
        return respond(config, { reply, sources: hit ? [{ id: hit.id, title: hit.title }] : [] });
      }
      if (action === "triage") {
        Object.assign(m, guessTriage(m.text));
        return respond(config, touch(m, "triage"));
      }
      if (action === "reply") {
        if (m.status === "resolved") fail(409, "Message already resolved");
        Object.assign(m, {
          status: "resolved",
          reply: body.reply,
          repliedAt: new Date().toISOString(),
          repliedBy: "demo",
          deliveryStatus: "sent",
          deliveryError: null,
        });
        return respond(config, touch(m, "reply"));
      }
      if (action === "resend") {
        Object.assign(m, { deliveryStatus: "sent", deliveryError: null });
        return respond(config, touch(m, "resend"));
      }
      if (!action && method === "patch") {
        for (const k of ["category", "priority", "assignedTo"]) if (k in body) m[k] = body[k];
        return respond(config, touch(m, "update"));
      }
    }

    for (const [path, key] of [
      ["/kb", "kb"],
      ["/canned", "canned"],
    ]) {
      const one = url.match(new RegExp(`^${path}/(\\d+)$`));
      if (url === path && method === "get") {
        let rows = db[key];
        if (params.q)
          rows = rows.filter((a) =>
            `${a.title} ${a.body}`.toLowerCase().includes(String(params.q).toLowerCase()),
          );
        return respond(config, { data: rows, page: 1, limit: 100, total: rows.length });
      }
      if (url === path && method === "post") {
        const created = { id: db.nextId++, title: body.title, body: body.body };
        db[key].unshift(created);
        return respond(config, created, 201);
      }
      if (one) {
        const row = db[key].find((a) => a.id === Number(one[1]));
        if (!row) fail(404, "Not found");
        if (method === "put")
          return respond(config, Object.assign(row, { title: body.title, body: body.body }));
        if (method === "delete") {
          db[key] = db[key].filter((a) => a !== row);
          return respond(config, "", 204);
        }
      }
    }

    return fail(404, "Not found (demo)");
  };
}
