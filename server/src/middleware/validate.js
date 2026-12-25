import { z } from "zod";

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export const loginBody = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});

export const newMessageBody = z.object({
  customerEmail: z.string().trim().toLowerCase().email().max(254),
  text: z.string().trim().min(1).max(5000),
});

// Public chat: the client sends the running conversation (stateless server). Capped so a single
// request cannot burn many tokens; the last turn must come from the customer.
export const chatBody = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1000),
      }),
    )
    .min(1)
    .max(12)
    .refine((m) => m.at(-1)?.role === "user", { message: "Last message must be from user" }),
});

export const replyBody = z.object({
  reply: z.string().trim().min(1).max(5000),
});

export const CATEGORIES = ["billing", "shipping", "product", "account", "technical", "other"];
export const PRIORITIES = ["low", "normal", "high", "urgent"];

export const listQuery = z.object({
  status: z.enum(["unresolved", "resolved"]).optional(),
  category: z.enum(CATEGORIES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  q: z.string().trim().min(1).max(100).optional(),
  assignedTo: z.string().trim().min(1).max(100).optional(),
  unassigned: z.enum(["true"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

// Same filters as the list, without pagination (the export caps rows itself).
export const exportQuery = listQuery.omit({ page: true, limit: true });

export const statusTokenParam = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) });

// assignedTo: null clears the assignment.
export const triageBody = z
  .object({
    category: z.enum(CATEGORIES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    assignedTo: z.string().trim().min(1).max(100).nullable().optional(),
  })
  .refine((b) => b.category || b.priority || b.assignedTo !== undefined, {
    message: "Provide category, priority and/or assignedTo",
  });

export const cannedBody = z.object({
  title: z.string().trim().min(1).max(100),
  body: z.string().trim().min(1).max(5000),
});

export const kbBody = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10000),
});

export const kbQuery = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const auditQuery = z.object({
  messageId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

// validate({ body, params, query }) -> replaces req.* with parsed values, 400 on failure.
export function validate(schemas) {
  return (req, res, next) => {
    for (const key of ["params", "query", "body"]) {
      if (!schemas[key]) continue;
      const result = schemas[key].safeParse(req[key]);
      if (!result.success) {
        return res.status(400).json({
          error: "Invalid request",
          details: result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        });
      }
      // Express 5: req.query is a getter; define a parsed copy instead of assigning.
      Object.defineProperty(req, key, { value: result.data, writable: true, configurable: true });
    }
    next();
  };
}
