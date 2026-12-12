-- Allow creating empty routes and routes without an assigned driver,
-- while locking the route driver once any order in the route is fulfilled.
PRAGMA defer_foreign_keys=ON;
CREATE TABLE delivery_routes_copy AS SELECT * FROM delivery_routes;
DROP TABLE delivery_routes;
CREATE TABLE delivery_routes (
 id TEXT PRIMARY KEY NOT NULL, event_id TEXT NOT NULL REFERENCES events(id), driver_id TEXT REFERENCES delivery_drivers(id),
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 100), payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
 started_at TEXT, cancelled INTEGER NOT NULL DEFAULT 0 CHECK(cancelled IN(0,1)),
 version INTEGER NOT NULL CHECK(version>0), updated_at TEXT NOT NULL, updated_by INTEGER NOT NULL, updated_by_name TEXT NOT NULL,
 last_operation TEXT NOT NULL, fingerprint TEXT NOT NULL
);
INSERT INTO delivery_routes(id,event_id,driver_id,name,payload_json,started_at,cancelled,version,updated_at,updated_by,updated_by_name,last_operation,fingerprint)
SELECT id,event_id,driver_id,name,payload_json,started_at,cancelled,version,updated_at,updated_by,updated_by_name,last_operation,fingerprint FROM delivery_routes_copy;
DROP TABLE delivery_routes_copy;
CREATE INDEX delivery_routes_event ON delivery_routes(event_id,cancelled,updated_at,id);
CREATE INDEX delivery_routes_driver ON delivery_routes(event_id,driver_id,cancelled,id);
DROP TRIGGER delivery_settings_update_guard;
CREATE TRIGGER delivery_settings_update_guard BEFORE UPDATE ON delivery_settings
WHEN NOT EXISTS(SELECT 1 FROM events WHERE id=NEW.event_id AND deleted_at IS NULL AND kind='event' AND delivery_enabled=1)
 OR EXISTS(SELECT 1 FROM json_each(NEW.payload_json,'$.driverIds') d WHERE NOT EXISTS(SELECT 1 FROM delivery_drivers WHERE id=d.value))
 OR EXISTS(SELECT 1 FROM delivery_routes r
 WHERE r.event_id=NEW.event_id AND r.cancelled=0 AND r.driver_id IS NOT NULL
 AND json_extract(r.payload_json,'$.finalizedAt') IS NULL
 AND (NOT EXISTS(SELECT 1 FROM delivery_stops s WHERE s.route_id=r.id)
  OR EXISTS(SELECT 1 FROM delivery_stops s JOIN event_orders o ON o.id=s.order_id
   WHERE s.route_id=r.id AND o.deleted_at IS NULL AND coalesce(json_extract(o.payload_json,'$.fulfilled'),0)=0))
 AND NOT EXISTS(SELECT 1 FROM json_each(NEW.payload_json,'$.driverIds') d WHERE d.value=r.driver_id))
BEGIN SELECT RAISE(ABORT,'DELIVERY_CHANGED'); END;
CREATE TRIGGER delivery_routes_version BEFORE UPDATE ON delivery_routes
 WHEN NEW.id!=OLD.id OR NEW.version!=OLD.version+1
 BEGIN SELECT RAISE(ABORT,'DELIVERY_CHANGED'); END;
CREATE TRIGGER delivery_routes_preserve BEFORE DELETE ON delivery_routes BEGIN SELECT RAISE(ABORT,'DELIVERY_CHANGED'); END;
CREATE TRIGGER delivery_route_insert_guard BEFORE INSERT ON delivery_routes
WHEN NOT EXISTS(SELECT 1 FROM events WHERE id=NEW.event_id AND deleted_at IS NULL AND kind='event' AND delivery_enabled=1)
 OR (NEW.driver_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM delivery_settings c,json_each(c.payload_json,'$.driverIds') d WHERE c.event_id=NEW.event_id AND d.value=NEW.driver_id))
 OR json_type(NEW.payload_json,'$.orderIds')!='array'
 OR (NEW.cancelled=0 AND EXISTS(
   SELECT 1 FROM json_each(NEW.payload_json,'$.orderIds') j WHERE NOT EXISTS(
    SELECT 1 FROM event_orders o WHERE o.id=j.value AND o.event_id=NEW.event_id AND o.deleted_at IS NULL
     AND json_extract(o.payload_json,'$.fulfillmentMode')='delivery'
     AND (coalesce(json_extract(o.payload_json,'$.fulfilled'),0)=0 OR EXISTS(SELECT 1 FROM delivery_stops s WHERE s.route_id=NEW.id AND s.order_id=o.id))
   )))
BEGIN SELECT RAISE(ABORT,'DELIVERY_CHANGED'); END;
CREATE TRIGGER delivery_route_update_guard BEFORE UPDATE ON delivery_routes
WHEN NOT EXISTS(SELECT 1 FROM events WHERE id=NEW.event_id AND deleted_at IS NULL AND kind='event' AND delivery_enabled=1)
 OR (NEW.driver_id IS NOT NULL AND (NEW.driver_id IS NOT OLD.driver_id OR (NEW.cancelled=0 AND json_extract(NEW.payload_json,'$.finalizedAt') IS NULL))
  AND NOT EXISTS(SELECT 1 FROM delivery_settings c,json_each(c.payload_json,'$.driverIds') d WHERE c.event_id=NEW.event_id AND d.value=NEW.driver_id))
 OR json_type(NEW.payload_json,'$.orderIds')!='array'
 OR (NEW.cancelled=0 AND EXISTS(
   SELECT 1 FROM json_each(NEW.payload_json,'$.orderIds') j WHERE NOT EXISTS(
    SELECT 1 FROM event_orders o WHERE o.id=j.value AND o.event_id=NEW.event_id AND o.deleted_at IS NULL
     AND json_extract(o.payload_json,'$.fulfillmentMode')='delivery'
     AND (coalesce(json_extract(o.payload_json,'$.fulfilled'),0)=0 OR EXISTS(SELECT 1 FROM delivery_stops s WHERE s.route_id=NEW.id AND s.order_id=o.id))
   )))
BEGIN SELECT RAISE(ABORT,'DELIVERY_CHANGED'); END;
CREATE TRIGGER delivery_route_preserve_completed BEFORE UPDATE ON delivery_routes
WHEN NEW.event_id!=OLD.event_id OR OLD.cancelled=1
 OR json_extract(OLD.payload_json,'$.finalizedAt') IS NOT NULL
 OR (OLD.started_at IS NOT NULL AND NEW.started_at IS NOT OLD.started_at)
 OR EXISTS(SELECT 1 FROM delivery_stops s JOIN event_orders o ON o.id=s.order_id
 WHERE s.route_id=OLD.id AND o.deleted_at IS NULL AND coalesce(json_extract(o.payload_json,'$.fulfilled'),0)=1
 AND (NEW.cancelled=1 OR NEW.driver_id IS NOT OLD.driver_id OR NOT EXISTS(SELECT 1 FROM json_each(NEW.payload_json,'$.orderIds') j WHERE j.value=o.id)))
BEGIN SELECT RAISE(ABORT,'DELIVERY_CHANGED'); END;
CREATE TRIGGER delivery_route_insert_stops AFTER INSERT ON delivery_routes WHEN NEW.cancelled=0
BEGIN INSERT INTO delivery_stops(order_id,route_id,position) SELECT value,NEW.id,CAST(key AS INTEGER) FROM json_each(NEW.payload_json,'$.orderIds'); END;
CREATE TRIGGER delivery_route_update_stops AFTER UPDATE ON delivery_routes
BEGIN
 DELETE FROM delivery_stops WHERE route_id=NEW.id;
 INSERT INTO delivery_stops(order_id,route_id,position) SELECT value,NEW.id,CAST(key AS INTEGER) FROM json_each(NEW.payload_json,'$.orderIds') WHERE NEW.cancelled=0;
END;
CREATE TRIGGER delivery_routes_audit_insert AFTER INSERT ON delivery_routes
BEGIN INSERT INTO delivery_audit(entity_type,entity_id,event_id,occurred_at,actor_id,actor_name,before_json,after_json)
VALUES('route',NEW.id,NEW.event_id,NEW.updated_at,NEW.updated_by,NEW.updated_by_name,NULL,json_object('id',NEW.id,'event_id',NEW.event_id,'driver_id',NEW.driver_id,'name',NEW.name,'payload_json',NEW.payload_json,'started_at',NEW.started_at,'cancelled',NEW.cancelled,'version',NEW.version,'updated_at',NEW.updated_at,'updated_by',NEW.updated_by,'updated_by_name',NEW.updated_by_name)); END;
CREATE TRIGGER delivery_routes_audit_update AFTER UPDATE ON delivery_routes
BEGIN INSERT INTO delivery_audit(entity_type,entity_id,event_id,occurred_at,actor_id,actor_name,before_json,after_json)
VALUES('route',NEW.id,NEW.event_id,NEW.updated_at,NEW.updated_by,NEW.updated_by_name,json_object('id',OLD.id,'event_id',OLD.event_id,'driver_id',OLD.driver_id,'name',OLD.name,'payload_json',OLD.payload_json,'started_at',OLD.started_at,'cancelled',OLD.cancelled,'version',OLD.version,'updated_at',OLD.updated_at,'updated_by',OLD.updated_by,'updated_by_name',OLD.updated_by_name),json_object('id',NEW.id,'event_id',NEW.event_id,'driver_id',NEW.driver_id,'name',NEW.name,'payload_json',NEW.payload_json,'started_at',NEW.started_at,'cancelled',NEW.cancelled,'version',NEW.version,'updated_at',NEW.updated_at,'updated_by',NEW.updated_by,'updated_by_name',NEW.updated_by_name)); END;
