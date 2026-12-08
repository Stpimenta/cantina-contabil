import { z } from "zod";
import { isDateOnly } from "@/shared/dates/date-only";
import { validateInput } from "@/shared/validation/input";
import {
  orderFulfillmentFilterSchema,
  orderStatusSchema,
} from "@/server/events/inputs/event-query.input";

export const sheetPeriodSchema = z
  .enum(["all", "this_month", "last_month", "last_30_days", "custom"])
  .catch("all");
export type SheetPeriod = z.infer<typeof sheetPeriodSchema>;

const dateInput = z
  .string()
  .default("")
  .refine((value) => value === "" || isDateOnly(value));

const orderSheetSchema = z
  .object({
    source: z
      .string()
      .default("")
      .transform((value) => value.trim())
      .refine((value) => value === "" || z.uuid().safeParse(value).success),
    status: orderStatusSchema,
    fulfillment: orderFulfillmentFilterSchema,
    period: sheetPeriodSchema,
    from: dateInput,
    to: dateInput,
  })
  .refine(
    (data) =>
      data.period !== "custom" ||
      (data.from !== "" && data.to !== "" && data.from <= data.to),
  )
  .transform((data) =>
    data.period === "custom" ? data : { ...data, from: "", to: "" },
  );
export type OrderSheetQuery = z.output<typeof orderSheetSchema>;

export const validateOrderSheetQuery = (input: unknown) =>
  validateInput(orderSheetSchema, input, "INVALID_SHEET_INPUT");
