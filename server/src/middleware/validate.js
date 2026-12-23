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

export const replyBody = z.object({
  reply: z.string().trim().min(1).max(5000),
});

export const listQuery = z.object({
  status: z.enum(["unresolved", "resolved"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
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
