export interface DeliveryRoute {
  id: string;
  eventId: string;
  name: string;
  driverId: string | null;
  orderIds: string[];
  startedAt: string | null;
  finalizedAt?: string | null;
  cancelled: boolean;
  version: number;
  updatedAt: string;
  updatedBy: number;
  updatedByName: string;
  lastOperation: string;
  fingerprint: string;
}
