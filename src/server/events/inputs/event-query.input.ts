import { z } from "zod";
import { validateInput } from "@/shared/validation/input";
import { pageInputSchema } from "@/shared/validation/page-input";
const listSchema = z.object({
  query: z
    .string()
    .default("")
    .transform((v) => v.trim().slice(0, 100)),
  page: pageInputSchema,
});
export const validateEventQuery = (input: unknown) =>
  validateInput(listSchema, input, "INVALID_EVENT_INPUT");
export const validateEventId = (input: unknown) =>
  validateInput(z.uuid(), input, "EVENT_NOT_FOUND");
export const validateEventVersion = (input: unknown) =>
  validateInput(
    z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    input,
    "EVENT_CHANGED",
  );

export const orderStatusSchema = z
  .enum(["all", "pending", "paid", "cash", "pix"])
  .catch("all");
export type OrderStatus = z.infer<typeof orderStatusSchema>;
export const orderFulfillmentFilterSchema = z
  .enum(["all", "pending", "completed"])
  .catch("all");
export type OrderFulfillmentFilter = z.infer<
  typeof orderFulfillmentFilterSchema
>;
export const orderPeriodSchema = z.enum(["all", "week", "month"]).catch("all");
export type OrderPeriod = z.infer<typeof orderPeriodSchema>;
export const validateOrderQuery = (input: unknown) =>
  validateInput(
    listSchema.extend({
      period: orderPeriodSchema,
      status: orderStatusSchema,
      fulfillment: orderFulfillmentFilterSchema,
    }),
    input,
    "INVALID_EVENT_INPUT",
  );
