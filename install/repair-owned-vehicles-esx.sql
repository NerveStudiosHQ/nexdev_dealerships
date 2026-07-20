-- ─────────────────────────────────────────────────────────────────────────
-- nexdev_dealerships — repair owned_vehicles.vehicle (ESX)
--
-- Symptoms (both are the SAME underlying problem — a row whose `vehicle`
-- value is not parseable JSON):
--
--   Older ZSX:  "[ZSX_Garages] Skipping vehicle with plate [..] — `vehicle`
--                column is NULL, empty, or malformed JSON."   (skips the row)
--
--   ZSX 1.4b:   "SCRIPT ERROR: data/convert/vehicles:9: attempt to index a
--                nil value (local 'vehicleData')"             (hard crash; the
--                new build dropped the nil-guard, so one bad row aborts the
--                whole player's garage list in PreparePlayerList)
--
-- The bad rows have a stray double-quote glued to BOTH ends of an otherwise
-- valid object:  "{"model":-186537451,...}"  . nexdev_dealerships and ZSX both
-- store clean single-encoded JSON; these are historical corruption.
--
-- Run STEP 1, then the STEP 2 fixes, then STEP 1 again to confirm 0 remain.
-- BACK UP first:  CREATE TABLE owned_vehicles_bak AS SELECT * FROM owned_vehicles;
-- ─────────────────────────────────────────────────────────────────────────


-- ── STEP 1 — List every row ZSX cannot parse, with why ──────────────────────
SELECT `plate`, `owner`,
       CASE
         WHEN `vehicle` IS NULL            THEN 'NULL'
         WHEN `vehicle` = ''               THEN 'EMPTY'
         WHEN JSON_VALID(`vehicle`) = 0    THEN 'INVALID (e.g. stray-quote wrap)'
         WHEN JSON_TYPE(`vehicle`) = 'STRING' THEN 'DOUBLE-ENCODED (escaped)'
         ELSE 'ok'
       END                                AS problem,
       LEFT(`vehicle`, 40)                AS head
FROM   `owned_vehicles`
WHERE  `vehicle` IS NULL OR `vehicle` = ''
   OR  JSON_VALID(`vehicle`) = 0
   OR  JSON_TYPE(`vehicle`) = 'STRING';


-- ── STEP 2a — Fix stray-quote-wrapped objects:  "{...}"  ->  {...} ──────────
-- Strips one quote from each end, ONLY when the result is valid JSON.
UPDATE `owned_vehicles`
SET    `vehicle` = SUBSTRING(`vehicle`, 2, CHAR_LENGTH(`vehicle`) - 2)
WHERE  LEFT(`vehicle`, 2)  = '"{'
  AND  RIGHT(`vehicle`, 2) = '}"'
  AND  JSON_VALID(SUBSTRING(`vehicle`, 2, CHAR_LENGTH(`vehicle`) - 2)) = 1;


-- ── STEP 2b — Fix properly double-encoded strings:  "{\"...\"}"  ->  {...} ──
-- Peels exactly one JSON-string layer. No-op if you have none of these.
UPDATE `owned_vehicles`
SET    `vehicle` = JSON_UNQUOTE(`vehicle`)
WHERE  JSON_VALID(`vehicle`) = 1
  AND  JSON_TYPE(`vehicle`) = 'STRING'
  AND  JSON_VALID(JSON_UNQUOTE(`vehicle`)) = 1;


-- ── STEP 3 — Re-run STEP 1. Anything STILL listed is NULL/empty/truncated ───
-- and unrecoverable (the model lived inside the broken blob), so ZSX 1.4b will
-- keep crashing on it. Review the list, then delete only what you accept losing:
-- DELETE FROM `owned_vehicles`
--  WHERE `vehicle` IS NULL OR `vehicle` = '' OR JSON_VALID(`vehicle`) = 0;

-- Then restart ZSX_Garages (or have the player reconnect / reopen the garage).
