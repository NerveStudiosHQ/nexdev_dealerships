-- ─────────────────────────────────────────────────────────────────────────
-- nex_dealerships — repair owned_vehicles.vehicle (ESX)
--
-- Symptom: ZSX_Garages prints, on every garage refresh:
--   "[ZSX_Garages] Skipping vehicle with plate [....] owner [....] —
--    `vehicle` column is NULL, empty, or malformed JSON."
--
-- Confirmed cause (verified against a full table dump): a handful of rows
-- have a stray double-quote glued to BOTH ends of an otherwise-valid object:
--
--     "{"modArchCover":-1,...,"model":-186537451,...}"      <-- broken
--      ^                                              ^
--
-- The inner quotes are NOT escaped, so it is genuinely unparseable JSON and
-- json.decode() returns nil -> the garage skips the row. The stock write
-- paths (nex_dealerships AND ZSX) store clean JSON; these rows are historical
-- corruption, not an ongoing write bug.
--
-- This script strips exactly one wrapping quote from each end, and ONLY for
-- rows that become valid JSON afterwards — so it is safe and idempotent.
-- BACK UP the table first:  CREATE TABLE owned_vehicles_bak AS SELECT * FROM owned_vehicles;
-- ─────────────────────────────────────────────────────────────────────────


-- STEP 1 — Preview the affected rows (expected: the plates ZSX is skipping).
SELECT `plate`, `owner`, LEFT(`vehicle`, 40) AS head
FROM   `owned_vehicles`
WHERE  LEFT(`vehicle`, 2) = '"{'
  AND  RIGHT(`vehicle`, 2) = '}"';


-- STEP 2 — Repair: remove the leading and trailing quote. The JSON_VALID
-- guard means a row is only touched when the unwrapped result is valid JSON,
-- so correctly-stored rows and unrecoverable rows are left untouched.
UPDATE `owned_vehicles`
SET    `vehicle` = SUBSTRING(`vehicle`, 2, CHAR_LENGTH(`vehicle`) - 2)
WHERE  LEFT(`vehicle`, 2)  = '"{'
  AND  RIGHT(`vehicle`, 2) = '}"'
  AND  JSON_VALID(SUBSTRING(`vehicle`, 2, CHAR_LENGTH(`vehicle`) - 2)) = 1;


-- STEP 3 — Verify nothing malformed remains.
SELECT COUNT(*) AS still_broken
FROM   `owned_vehicles`
WHERE  `vehicle` IS NULL OR `vehicle` = '' OR JSON_VALID(`vehicle`) = 0;
-- Expect 0. Then restart ZSX_Garages (or have the player reopen the garage).
