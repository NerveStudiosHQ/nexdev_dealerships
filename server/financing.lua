--[[
    nexdev_dealerships - server/financing.lua

    Vehicle financing subsystem.

      * Bootstraps three tables on resource start (idempotent):
          nexdev_dealership_loans     -- one row per active financed vehicle
          nexdev_dealership_payments  -- ledger of every installment / payoff
          nexdev_dealership_sales     -- every transaction (paid-in-full + financed-completed)

      * Intercepts the purchase callback when the player picks "finance".
        Takes the down payment, creates the loan + sale row, hands over the
        vehicle via NexGarage.Give just like a normal sale.

      * Runs a background thread that wakes once a minute and processes every
        loan whose next_due_at has passed. Auto-debits the player's bank/cash;
        applies LatePolicy when there isn't enough to cover the payment.

      * Exposes lib.callback handlers for the React UI:
          nexdev_dealerships:listLoans          -> list of caller's active + paid loans
          nexdev_dealerships:payLoanInstallment -> pay the next installment manually
          nexdev_dealerships:payLoanInFull      -> wipe the remaining balance

    Everything money-related goes through ServerBridge.* so esx / qb / qbox
    all work without per-framework branches in this file. Standalone has no
    persistent player identity, so financing is auto-disabled there.
]]

NexFinance = NexFinance or {}

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
local function fc()
    return Config and Config.Financing
end

local function isEnabled()
    if not fc() or fc().Enabled == false then return false end
    if Bridge and Bridge.Framework == 'standalone' then return false end
    return true
end

local function now()
    return os.time()
end

local function intervalSeconds()
    local i = (fc() and fc().Interval) or { Unit = 'real_minutes', Value = 60 }
    local v = tonumber(i.Value) or 60
    if i.Unit == 'real_minutes' then return v * 60          end
    if i.Unit == 'real_hours'   then return v * 3600        end
    if i.Unit == 'real_days'    then return v * 86400       end
    if i.Unit == 'ingame_days'  then return v * 1440        end -- 1 in-game day = 48 real minutes
    return v * 60
end

local function pct(v) return tonumber(v) or 0 end
local function clampPct(v)
    local n = pct(v)
    if n < 0 then return 0 end
    if n > 100 then return 100 end
    return n
end

local function asInt(v) return math.floor((tonumber(v) or 0) + 0.5) end

-- Quote the dealership/vehicle/identifier defensively.
local function safeStr(s, max)
    s = tostring(s or '')
    if max and #s > max then return s:sub(1, max) end
    return s
end

-- ---------------------------------------------------------------------------
-- Schema bootstrap
-- ---------------------------------------------------------------------------
local function ensureSchema()
    if not _G.MySQL then return end

    MySQL.query.await([[
        CREATE TABLE IF NOT EXISTS nexdev_dealership_loans (
            id INT AUTO_INCREMENT PRIMARY KEY,
            identifier VARCHAR(64) NOT NULL,
            dealership_key VARCHAR(64),
            vehicle_model VARCHAR(64) NOT NULL,
            vehicle_name VARCHAR(128),
            plate VARCHAR(16) NOT NULL,
            total_price INT NOT NULL,
            down_payment INT NOT NULL,
            financed_amount INT NOT NULL,
            interest_percent FLOAT NOT NULL,
            total_with_interest INT NOT NULL,
            term INT NOT NULL,
            payments_made INT NOT NULL DEFAULT 0,
            payment_amount INT NOT NULL,
            remaining INT NOT NULL,
            interval_seconds INT NOT NULL,
            next_due_at BIGINT NOT NULL,
            late_count INT NOT NULL DEFAULT 0,
            status VARCHAR(16) NOT NULL DEFAULT 'active',
            created_at BIGINT NOT NULL,
            updated_at BIGINT NOT NULL,
            INDEX idx_identifier (identifier),
            INDEX idx_status (status),
            UNIQUE KEY uniq_plate (plate)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ]])

    MySQL.query.await([[
        CREATE TABLE IF NOT EXISTS nexdev_dealership_payments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            loan_id INT NOT NULL,
            amount INT NOT NULL,
            kind VARCHAR(16) NOT NULL,
            account VARCHAR(16),
            paid_at BIGINT NOT NULL,
            INDEX idx_loan (loan_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ]])

    MySQL.query.await([[
        CREATE TABLE IF NOT EXISTS nexdev_dealership_sales (
            id INT AUTO_INCREMENT PRIMARY KEY,
            identifier VARCHAR(64) NOT NULL,
            player_name VARCHAR(64),
            dealership_key VARCHAR(64),
            vehicle_model VARCHAR(64),
            vehicle_name VARCHAR(128),
            plate VARCHAR(16),
            base_price INT,
            final_price INT,
            payment_kind VARCHAR(16),
            account VARCHAR(16),
            loan_id INT,
            created_at BIGINT NOT NULL,
            INDEX idx_identifier (identifier),
            INDEX idx_dealership (dealership_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ]])
end

CreateThread(function()
    Wait(1000)
    if not _G.MySQL then
        print('^3[nexdev_dealerships]^7 oxmysql is not running; financing tables not bootstrapped.')
        return
    end
    pcall(ensureSchema)
end)

-- ---------------------------------------------------------------------------
-- Sales log (also used by paid-in-full purchases via NexFinance.LogSale)
-- ---------------------------------------------------------------------------
function NexFinance.LogSale(opts)
    if not _G.MySQL then return end
    pcall(function()
        MySQL.insert.await([[
            INSERT INTO nexdev_dealership_sales
                (identifier, player_name, dealership_key, vehicle_model, vehicle_name,
                 plate, base_price, final_price, payment_kind, account, loan_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ]], {
            safeStr(opts.identifier, 64),
            safeStr(opts.playerName, 64),
            safeStr(opts.dealershipKey, 64),
            safeStr(opts.model, 64),
            safeStr(opts.vehicleName, 128),
            safeStr(opts.plate, 16),
            asInt(opts.basePrice),
            asInt(opts.finalPrice),
            safeStr(opts.paymentKind, 16),
            safeStr(opts.account, 16),
            opts.loanId,
            opts.createdAt or now(),
        })
    end)
end

-- ---------------------------------------------------------------------------
-- Pricing math
-- ---------------------------------------------------------------------------
local function computeLoan(price, term)
    local dpPct = clampPct(fc().DownPaymentPercent)
    local intPct = clampPct(fc().InterestPercent)

    local dp = math.floor((price * dpPct / 100) + 0.5)
    if dp < (fc().MinDownPayment or 0) then dp = fc().MinDownPayment end
    if dp > price then dp = price end

    local financed = price - dp
    local totalWithInterest = math.floor((financed * (1 + intPct / 100)) + 0.5)
    local payment = (term > 0) and math.ceil(totalWithInterest / term) or totalWithInterest

    return {
        downPayment      = dp,
        financedAmount   = financed,
        interestPercent  = intPct,
        totalWithInterest= totalWithInterest,
        paymentAmount    = payment,
        remaining        = totalWithInterest,
        term             = term,
    }
end

-- ---------------------------------------------------------------------------
-- Create a financed sale. Returns true, loanId on success or false, reason.
--
-- Called from server/server.lua's purchase function when the chosen payment
-- type is 'finance'. Validates account + funds for the down payment, debits
-- the player, inserts loan row, hands over the vehicle, logs the sale.
-- ---------------------------------------------------------------------------
function NexFinance.CreateLoan(opts)
    if not isEnabled() then return false, 'finance disabled' end
    if not fc().AllowFinance then return false, 'finance disabled' end

    local src = opts.src
    local player = opts.player
    local vehicle = opts.vehicle
    local dealershipKey = opts.dealershipKey
    local account = opts.account
    local term = tonumber(opts.term) or fc().DefaultTerm or 14
    local price = asInt(opts.price)

    local identifier = ServerBridge.GetIdentifier(player)
    if not identifier then return false, 'no identifier' end

    -- Validate term is in the allowed list (or default)
    local termOk = false
    for _, t in ipairs(fc().Terms or { term }) do if t == term then termOk = true break end end
    if not termOk then term = fc().DefaultTerm or term end

    local methods = fc().PayMethods or { 'bank', 'cash' }
    local methodOk = false
    for _, m in ipairs(methods) do if m == account then methodOk = true break end end
    if not methodOk then return false, 'invalid account' end

    local plan = computeLoan(price, term)

    -- Down payment funds check
    if ServerBridge.GetMoney(player, account) < plan.downPayment then
        Bridge.NotifyServer(src, L('notify.error'), L('notify.not_enough_money'), 'error')
        return false, 'broke'
    end

    if plan.downPayment > 0 then
        if not ServerBridge.RemoveMoney(player, account, plan.downPayment, 'dealership-finance-down') then
            return false, 'transaction failed'
        end
        if ServerBridge.SettleDealershipRevenue then
            ServerBridge.SettleDealershipRevenue(dealershipKey, plan.downPayment, 'dealership-finance-down')
        end
    end

    local plate = ServerBridge.GeneratePlate()
    local ok = NexGarage.Give(src, player, vehicle.model, plate, Config.Dealerships[dealershipKey], { rgb = opts.rgb })
    if not ok then
        if plan.downPayment > 0 then
            ServerBridge.AddMoney(player, account, plan.downPayment, 'dealership-finance-refund')
        end
        return false, 'database error'
    end

    local interval = intervalSeconds()
    local createdAt = now()
    local loanId

    local insertOk = pcall(function()
        loanId = MySQL.insert.await([[
            INSERT INTO nexdev_dealership_loans
                (identifier, dealership_key, vehicle_model, vehicle_name, plate,
                 total_price, down_payment, financed_amount, interest_percent,
                 total_with_interest, term, payments_made, payment_amount, remaining,
                 interval_seconds, next_due_at, late_count, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ]], {
            identifier, safeStr(dealershipKey, 64), vehicle.model,
            safeStr(vehicle.name, 128), plate,
            price, plan.downPayment, plan.financedAmount, plan.interestPercent,
            plan.totalWithInterest, term, 0, plan.paymentAmount, plan.totalWithInterest,
            interval, createdAt + interval, 0, 'active', createdAt, createdAt,
        })
    end)
    if not insertOk or not loanId then
        -- We've already given the vehicle. Don't roll that back; just log the failure.
        print('^1[nexdev_dealerships]^7 Failed to insert loan row for plate ' .. plate)
    end

    NexFinance.LogSale({
        identifier = identifier,
        playerName = GetPlayerName(src),
        dealershipKey = dealershipKey,
        model = vehicle.model,
        vehicleName = vehicle.name,
        plate = plate,
        basePrice = price,
        finalPrice = plan.totalWithInterest,
        paymentKind = 'finance',
        account = account,
        loanId = loanId,
    })

    -- Down payment is itself a payment row for the ledger.
    if loanId and plan.downPayment > 0 then
        pcall(function()
            MySQL.insert.await(
                'INSERT INTO nexdev_dealership_payments (loan_id, amount, kind, account, paid_at) VALUES (?, ?, ?, ?, ?)',
                { loanId, plan.downPayment, 'down', account, createdAt }
            )
        end)
    end

    Bridge.NotifyServer(src, L('notify.success'),
        L('finance.created',
            vehicle.name or vehicle.model, plan.downPayment, plan.paymentAmount), 'success')

    TriggerClientEvent('nexdev_dealerships:spawnPurchased', src, vehicle.model, plate, dealershipKey, opts.rgb)
    pcall(ServerBridge.LogPurchase, src, player, dealershipKey, vehicle, {
        base = price, discount = 0, taxPercent = 0, final = plan.totalWithInterest,
    }, plate)
    return true, loanId, plan, plate
end

-- ---------------------------------------------------------------------------
-- Manual payments
-- ---------------------------------------------------------------------------
local function fetchActiveLoanForPlayer(identifier, loanId)
    if not _G.MySQL then return nil end
    return MySQL.single.await(
        "SELECT * FROM nexdev_dealership_loans WHERE id = ? AND identifier = ? AND status = 'active'",
        { loanId, identifier }
    )
end

local function applyPayment(loan, amount, kind, account)
    if not _G.MySQL then return false end
    local newRemaining = math.max(0, loan.remaining - amount)
    local newPayments  = loan.payments_made + ((kind == 'scheduled' or kind == 'manual') and 1 or 0)
    local nowTs        = now()
    local status       = (newRemaining == 0) and 'paid' or 'active'

    -- Roll the next due forward whenever the player makes a payment to keep
    -- the schedule honest. For payoff we just close it out.
    local nextDue = loan.next_due_at + loan.interval_seconds
    if status == 'paid' then nextDue = nowTs end

    pcall(function()
        MySQL.update.await([[
            UPDATE nexdev_dealership_loans
            SET remaining = ?, payments_made = ?, next_due_at = ?,
                status = ?, updated_at = ?
            WHERE id = ?
        ]], { newRemaining, newPayments, nextDue, status, nowTs, loan.id })
    end)
    pcall(function()
        MySQL.insert.await(
            'INSERT INTO nexdev_dealership_payments (loan_id, amount, kind, account, paid_at) VALUES (?, ?, ?, ?, ?)',
            { loan.id, amount, kind, account, nowTs }
        )
    end)

    -- Owner cut on each installment / payoff. The down payment is settled
    -- separately in CreateLoan, so it doesn't reach this function — 'down'
    -- rows are inserted inline above.
    if ServerBridge.SettleDealershipRevenue and loan.dealership_key then
        ServerBridge.SettleDealershipRevenue(loan.dealership_key, amount, 'dealership-finance-'..(kind or 'payment'))
    end
    return true, status == 'paid'
end

local function payInstallment(src, loanId, account)
    if not isEnabled() then return false end
    local player = ServerBridge.GetPlayer(src)
    if not player then return false end
    local identifier = ServerBridge.GetIdentifier(player)
    if not identifier then return false end

    local loan = fetchActiveLoanForPlayer(identifier, loanId)
    if not loan then return false end

    local amount = math.min(loan.payment_amount, loan.remaining)
    if ServerBridge.GetMoney(player, account) < amount then
        Bridge.NotifyServer(src, L('notify.error'), L('notify.not_enough_money'), 'error')
        return false
    end
    if not ServerBridge.RemoveMoney(player, account, amount, 'finance-installment') then
        return false
    end
    local _, paidOff = applyPayment(loan, amount, 'manual', account)
    Bridge.NotifyServer(src, L('notify.success'), L('finance.payment_made', amount), 'success')
    if paidOff then
        Bridge.NotifyServer(src, L('notify.success'), L('finance.paid_off'), 'success')
    end
    return true
end

local function payInFull(src, loanId, account)
    if not isEnabled() then return false end
    local player = ServerBridge.GetPlayer(src)
    if not player then return false end
    local identifier = ServerBridge.GetIdentifier(player)
    if not identifier then return false end

    local loan = fetchActiveLoanForPlayer(identifier, loanId)
    if not loan then return false end

    local amount = loan.remaining
    if amount <= 0 then return true end
    if ServerBridge.GetMoney(player, account) < amount then
        Bridge.NotifyServer(src, L('notify.error'), L('notify.not_enough_money'), 'error')
        return false
    end
    if not ServerBridge.RemoveMoney(player, account, amount, 'finance-payoff') then
        return false
    end
    applyPayment(loan, amount, 'payoff', account)
    Bridge.NotifyServer(src, L('notify.success'), L('finance.paid_off'), 'success')
    return true
end

-- ---------------------------------------------------------------------------
-- Repossession
-- ---------------------------------------------------------------------------
local function repoVehicle(loan)
    -- Wipe the player's vehicle row in whichever schema we wrote to.
    pcall(function()
        if Bridge.Framework == 'esx' then
            MySQL.query.await('DELETE FROM owned_vehicles WHERE plate = ?', { loan.plate })
        else
            MySQL.query.await('DELETE FROM player_vehicles WHERE plate = ?', { loan.plate })
        end
    end)
    -- Evict the repossessed car from cache-based garages (ZSX_Garages) so it
    -- leaves the player's garage now instead of after a reconnect.
    if NexGarage and NexGarage.Refresh then
        local src = NexFinance.OnlineSourceFor(loan.identifier)
        if src then NexGarage.Refresh(src) end
    end
    -- 'relist' is intentionally a no-op for now (the dealership pool is
    -- defined statically in shared/locations.lua); leaving the door open for
    -- a future Phase 2 change to push relisted models back into the catalog.
end

local function processOverdue(loan)
    local lp = fc().LatePolicy or 'accumulate'

    if lp == 'accumulate' then
        -- Just slide the next-due forward so we don't immediately retry.
        pcall(function()
            MySQL.update.await(
                'UPDATE nexdev_dealership_loans SET next_due_at = ?, late_count = late_count + 1, updated_at = ? WHERE id = ?',
                { loan.next_due_at + loan.interval_seconds, now(), loan.id }
            )
        end)
        return
    end

    if lp == 'fee' then
        local fee = math.floor((loan.payment_amount * (clampPct(fc().LateFeePercent) / 100)) + 0.5)
        local newRemaining = loan.remaining + fee
        pcall(function()
            MySQL.update.await([[
                UPDATE nexdev_dealership_loans
                SET remaining = ?, late_count = late_count + 1, next_due_at = ?, updated_at = ?
                WHERE id = ?
            ]], { newRemaining, loan.next_due_at + loan.interval_seconds, now(), loan.id })
        end)
        pcall(function()
            MySQL.insert.await(
                'INSERT INTO nexdev_dealership_payments (loan_id, amount, kind, account, paid_at) VALUES (?, ?, ?, ?, ?)',
                { loan.id, fee, 'late_fee', nil, now() }
            )
        end)
        -- Notify the player if they're online
        local src = NexFinance.OnlineSourceFor(loan.identifier)
        if src and fc().NotifyOnInsufficient then
            Bridge.NotifyServer(src, L('notify.info'), L('finance.late_fee', fee), 'warning')
        end
        return
    end

    if lp == 'repossess' then
        local newCount = loan.late_count + 1
        pcall(function()
            MySQL.update.await(
                'UPDATE nexdev_dealership_loans SET late_count = ?, next_due_at = ?, updated_at = ? WHERE id = ?',
                { newCount, loan.next_due_at + loan.interval_seconds, now(), loan.id }
            )
        end)
        if newCount >= (fc().RepoAfterMissed or 3) then
            repoVehicle(loan)
            pcall(function()
                MySQL.update.await(
                    "UPDATE nexdev_dealership_loans SET status = 'repossessed', updated_at = ? WHERE id = ?",
                    { now(), loan.id }
                )
            end)
            local src = NexFinance.OnlineSourceFor(loan.identifier)
            if src then
                Bridge.NotifyServer(src, L('notify.error'),
                    L('finance.repossessed', loan.vehicle_name or loan.vehicle_model), 'error')
            end
        end
    end
end

-- Cross-framework lookup of an identifier's source if they're online.
function NexFinance.OnlineSourceFor(identifier)
    if not identifier then return nil end
    if Bridge.Framework == 'esx' then
        for _, p in pairs(Bridge.Core.GetExtendedPlayers()) do
            if (p.identifier or (p.getIdentifier and p:getIdentifier())) == identifier then
                return p.source
            end
        end
    elseif Bridge.Framework == 'qb' then
        local players = Bridge.Core.Functions.GetQBPlayers()
        for src, p in pairs(players) do
            if p.PlayerData and p.PlayerData.citizenid == identifier then return src end
        end
    elseif Bridge.Framework == 'qbox' then
        for _, src in ipairs(GetPlayers()) do
            local p = exports.qbx_core:GetPlayer(tonumber(src))
            if p and p.PlayerData.citizenid == identifier then return tonumber(src) end
        end
    end
    return nil
end

-- ---------------------------------------------------------------------------
-- Scheduler thread
-- ---------------------------------------------------------------------------
local function tick()
    if not isEnabled() or not _G.MySQL then return end
    local nowTs = now()
    local grace = (tonumber(fc().GraceMinutes) or 0) * 60
    local cutoff = nowTs - grace

    local rows = MySQL.query.await(
        "SELECT * FROM nexdev_dealership_loans WHERE status = 'active' AND next_due_at <= ?",
        { cutoff }
    ) or {}

    for _, loan in ipairs(rows) do
        local src = NexFinance.OnlineSourceFor(loan.identifier)
        if src then
            local player = ServerBridge.GetPlayer(src)
            local account = (Config.Financing.DefaultPayMethod or 'bank')
            local amount = math.min(loan.payment_amount, loan.remaining)
            if player and ServerBridge.GetMoney(player, account) >= amount
                and ServerBridge.RemoveMoney(player, account, amount, 'finance-auto') then
                local _, paidOff = applyPayment(loan, amount, 'scheduled', account)
                if fc().NotifyOnSuccess then
                    Bridge.NotifyServer(src, L('notify.info'), L('finance.payment_made', amount), 'inform')
                end
                if paidOff then
                    Bridge.NotifyServer(src, L('notify.success'), L('finance.paid_off'), 'success')
                end
            else
                if fc().NotifyOnInsufficient and src then
                    Bridge.NotifyServer(src, L('notify.error'), L('finance.payment_failed'), 'error')
                end
                processOverdue(loan)
            end
        else
            -- Player offline -> apply the late policy directly.
            processOverdue(loan)
        end
    end
end

CreateThread(function()
    while true do
        Wait(60 * 1000)  -- check once a minute; per-loan due-time gates the actual debits
        if isEnabled() then pcall(tick) end
    end
end)

-- ---------------------------------------------------------------------------
-- ox_lib callbacks (consumed by the React UI)
-- ---------------------------------------------------------------------------
lib.callback.register('nexdev_dealerships:listLoans', function(src)
    if not isEnabled() then return { enabled = false, loans = {} } end
    local player = ServerBridge.GetPlayer(src)
    if not player then return { enabled = true, loans = {} } end
    local identifier = ServerBridge.GetIdentifier(player)
    if not identifier then return { enabled = true, loans = {} } end

    local rows = MySQL.query.await(
        "SELECT * FROM nexdev_dealership_loans WHERE identifier = ? ORDER BY status = 'active' DESC, created_at DESC LIMIT 50",
        { identifier }
    ) or {}
    return {
        enabled = true,
        loans = rows,
        defaultPayMethod = fc().DefaultPayMethod,
        payMethods = fc().PayMethods or { 'bank', 'cash' },
        serverNow = now(),
    }
end)

lib.callback.register('nexdev_dealerships:payLoanInstallment', function(src, loanId, account)
    return payInstallment(src, tonumber(loanId), account or fc().DefaultPayMethod or 'bank')
end)

lib.callback.register('nexdev_dealerships:payLoanInFull', function(src, loanId, account)
    return payInFull(src, tonumber(loanId), account or fc().DefaultPayMethod or 'bank')
end)

-- /financemenu — uses Config.Financing.Command if set
lib.addCommand((fc() and fc().Command) or 'financemenu', {
    help = L('command.finance_help'),
}, function(source)
    if not isEnabled() then
        Bridge.NotifyServer(source, L('notify.info'), L('finance.disabled'), 'inform')
        return
    end
    TriggerClientEvent('nexdev_dealerships:finance:open', source)
end)

-- Lightweight feature-flag query for the dealership UI.
lib.callback.register('nexdev_dealerships:financeConfig', function(_)
    if not isEnabled() then return { enabled = false } end
    return {
        enabled            = true,
        allowFullPay       = fc().AllowFullPay ~= false,
        allowFinance       = fc().AllowFinance ~= false,
        downPaymentPercent = clampPct(fc().DownPaymentPercent),
        interestPercent    = clampPct(fc().InterestPercent),
        terms              = fc().Terms or { 14 },
        defaultTerm        = fc().DefaultTerm or 14,
        payMethods         = fc().PayMethods or { 'bank', 'cash' },
        defaultPayMethod   = fc().DefaultPayMethod or 'bank',
        intervalLabel      = (function()
            local i = fc().Interval or { Unit = 'real_minutes', Value = 60 }
            local units = L('finance.units')
            local unit = (type(units) == 'table' and units[i.Unit]) or i.Unit
            return L('finance.interval_every', i.Value, unit)
        end)(),
    }
end)
