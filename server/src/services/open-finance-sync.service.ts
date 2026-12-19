import {
  getDatabasePool,
  sql,
} from '../database/connection.js'
import type {
  InstallmentCategory,
} from '../types/domain.js'
import type {
  OpenFinanceSnapshot,
} from './pluggy.client.js'

function mapInstallmentCategory(
  rawCategory: string,
): InstallmentCategory {
  const normalized = rawCategory.toLowerCase()

  if (
    normalized.includes('electr') ||
    normalized.includes('eletron')
  ) {
    return 'electronics'
  }
  if (normalized.includes('home') || normalized.includes('casa')) {
    return 'home'
  }
  if (normalized.includes('educ')) return 'education'
  if (normalized.includes('health') || normalized.includes('saude')) {
    return 'health'
  }
  if (
    normalized.includes('transp') ||
    normalized.includes('uber') ||
    normalized.includes('auto')
  ) {
    return 'transport'
  }
  if (normalized.includes('travel') || normalized.includes('viag')) {
    return 'travel'
  }
  if (normalized.includes('cloth') || normalized.includes('vest')) {
    return 'clothing'
  }
  if (normalized.includes('serv')) return 'services'
  if (normalized.includes('subscr') || normalized.includes('assin')) {
    return 'subscriptions'
  }

  return 'other'
}

export interface SyncedBankResult {
  connectionId: string
  bankCode: string
  bankName: string
  provider: string
  status: string
  pluggyItemId: string
  syncedCounts: {
    accounts: number
    creditCards: number
    transactions: number
    installments: number
    incomes: number
    investments: number
  }
  lastSyncedAt: string
}

export class BankLimitExceededError extends Error {
  public readonly maxBanks: number

  constructor(maxBanks: number) {
    super(
      `Limite máximo de ${maxBanks} bancos conectados atingido para esta conta.`,
    )
    this.name = 'BankLimitExceededError'
    this.maxBanks = maxBanks
  }
}

export async function assertUserCanConnectBank(
  userId: string,
  targetBankCode?: string,
): Promise<{
  maxBanks: number
  currentCount: number
  existingConnectionId: string | null
}> {
  const pool = await getDatabasePool()

  const userRes = await pool
    .request()
    .input('userId', sql.UniqueIdentifier, userId)
    .query<{ max_bank_connections: number }>(`
      SELECT max_bank_connections
      FROM dbo.users
      WHERE id = @userId;
    `)

  const maxBanks =
    userRes.recordset[0]?.max_bank_connections ?? 5

  const connectionsRes = await pool
    .request()
    .input('userId', sql.UniqueIdentifier, userId)
    .query<{ id: string; bank_code: string }>(`
      SELECT id, bank_code
      FROM dbo.bank_connections
      WHERE user_id = @userId;
    `)

  const connections = connectionsRes.recordset
  const normalizedTarget = targetBankCode
    ?.trim()
    .toLowerCase()

  const existing = normalizedTarget
    ? connections.find(
        (c) =>
          c.bank_code.toLowerCase() === normalizedTarget,
      )
    : undefined

  if (!existing && connections.length >= maxBanks) {
    throw new BankLimitExceededError(maxBanks)
  }

  return {
    maxBanks,
    currentCount: connections.length,
    existingConnectionId: existing?.id ?? null,
  }
}

export async function persistOpenFinanceSnapshot(
  userId: string,
  snapshot: OpenFinanceSnapshot,
): Promise<SyncedBankResult> {
  await assertUserCanConnectBank(
    userId,
    snapshot.bankCode,
  )

  const pool = await getDatabasePool()
  const nowIso = new Date().toISOString()

  // 1. Upsert bank_connections
  const connectionRes = await pool
    .request()
    .input('userId', sql.UniqueIdentifier, userId)
    .input('bankCode', sql.NVarChar(60), snapshot.bankCode)
    .input('bankName', sql.NVarChar(120), snapshot.bankName)
    .input('provider', sql.NVarChar(30), snapshot.provider)
    .input(
      'pluggyItemId',
      sql.NVarChar(120),
      snapshot.itemId,
    )
    .input(
      'connectorId',
      sql.Int,
      snapshot.connectorId,
    )
    .input('status', sql.NVarChar(30), snapshot.status)
    .query<{ id: string }>(`
      MERGE dbo.bank_connections AS target
      USING (
        SELECT @userId AS user_id, @bankCode AS bank_code
      ) AS source
      ON target.user_id = source.user_id
         AND target.bank_code = source.bank_code
      WHEN MATCHED THEN
        UPDATE SET
          bank_name = @bankName,
          provider = @provider,
          pluggy_item_id = @pluggyItemId,
          pluggy_connector_id = @connectorId,
          status = @status,
          last_synced_at = SYSUTCDATETIME(),
          updated_at = SYSUTCDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (
          user_id,
          bank_code,
          bank_name,
          provider,
          pluggy_item_id,
          pluggy_connector_id,
          status,
          last_synced_at
        )
        VALUES (
          @userId,
          @bankCode,
          @bankName,
          @provider,
          @pluggyItemId,
          @connectorId,
          @status,
          SYSUTCDATETIME()
        )
      OUTPUT INSERTED.id;
    `)

  const connectionId = connectionRes.recordset[0]?.id

  if (!connectionId) {
    throw new Error(
      'Falha ao registrar conexão bancária no SQL Server.',
    )
  }

  // Se a conexão passou a usar dados reais da Pluggy, remove eventuais registros antigos do modo simulador
  if (snapshot.provider === 'PLUGGY') {
    await pool
      .request()
      .input(
        'connectionId',
        sql.UniqueIdentifier,
        connectionId,
      )
      .query(`
        DELETE FROM dbo.installment_purchases
        WHERE bank_connection_id = @connectionId
          AND pluggy_transaction_id LIKE 'sim_%';

        DELETE FROM dbo.transactions
        WHERE bank_connection_id = @connectionId
          AND pluggy_transaction_id LIKE 'sim_%';

        DELETE FROM dbo.income_sources
        WHERE bank_connection_id = @connectionId
          AND pluggy_transaction_id LIKE 'sim_%';

        DELETE FROM dbo.investments
        WHERE bank_connection_id = @connectionId
          AND pluggy_investment_id LIKE 'sim_%';

        DELETE FROM dbo.credit_cards
        WHERE bank_connection_id = @connectionId
          AND pluggy_account_id LIKE 'sim_%';

        DELETE FROM dbo.bank_accounts
        WHERE bank_connection_id = @connectionId
          AND pluggy_account_id LIKE 'sim_%';
      `)
  }

  // 2. Upsert bank_accounts
  const accountIdByExternalId = new Map<string, string>()

  for (const acc of snapshot.accounts) {
    const accRes = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input(
        'connectionId',
        sql.UniqueIdentifier,
        connectionId,
      )
      .input(
        'externalId',
        sql.NVarChar(120),
        acc.externalId,
      )
      .input(
        'accountType',
        sql.NVarChar(30),
        acc.accountType,
      )
      .input('nickname', sql.NVarChar(120), acc.nickname)
      .input('currencyCode', sql.Char(3), acc.currencyCode)
      .input(
        'balance',
        sql.BigInt,
        acc.currentBalanceInCents,
      )
      .input('refDate', sql.Date, acc.referenceDate)
      .query<{ id: string }>(`
        MERGE dbo.bank_accounts AS target
        USING (
          SELECT @externalId AS pluggy_account_id
        ) AS source
        ON target.pluggy_account_id = source.pluggy_account_id
        WHEN MATCHED THEN
          UPDATE SET
            account_type = @accountType,
            nickname = @nickname,
            currency_code = @currencyCode,
            current_balance_in_cents = @balance,
            reference_date = @refDate,
            updated_at = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (
            user_id,
            bank_connection_id,
            pluggy_account_id,
            account_type,
            nickname,
            currency_code,
            current_balance_in_cents,
            reference_date,
            origin
          )
          VALUES (
            @userId,
            @connectionId,
            @externalId,
            @accountType,
            @nickname,
            @currencyCode,
            @balance,
            @refDate,
            'OPEN_FINANCE'
          )
        OUTPUT INSERTED.id;
      `)

    const dbAccId = accRes.recordset[0]?.id
    if (dbAccId) {
      accountIdByExternalId.set(acc.externalId, dbAccId)
    }
  }

  // 3. Upsert credit_cards
  const cardIdByExternalId = new Map<string, string>()

  for (const card of snapshot.creditCards) {
    const cardRes = await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input(
        'connectionId',
        sql.UniqueIdentifier,
        connectionId,
      )
      .input(
        'externalId',
        sql.NVarChar(120),
        card.externalId,
      )
      .input('nickname', sql.NVarChar(120), card.nickname)
      .input('cardType', sql.NVarChar(20), card.cardType)
      .input('category', sql.NVarChar(30), card.category)
      .input('kind', sql.NVarChar(20), card.kind)
      .input(
        'totalLimit',
        sql.BigInt,
        card.totalLimitInCents,
      )
      .input('usedLimit', sql.BigInt, card.usedLimitInCents)
      .input(
        'currentInvoice',
        sql.BigInt,
        card.currentInvoiceInCents,
      )
      .input('closingDay', sql.TinyInt, card.closingDay)
      .input('dueDay', sql.TinyInt, card.dueDay)
      .query<{ id: string }>(`
        MERGE dbo.credit_cards AS target
        USING (
          SELECT @externalId AS pluggy_account_id
        ) AS source
        ON target.pluggy_account_id = source.pluggy_account_id
        WHEN MATCHED THEN
          UPDATE SET
            nickname = @nickname,
            card_type = @cardType,
            category = @category,
            kind = @kind,
            total_limit_in_cents = @totalLimit,
            used_limit_in_cents = @usedLimit,
            current_invoice_in_cents = @currentInvoice,
            closing_day = @closingDay,
            due_day = @dueDay,
            updated_at = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (
            user_id,
            bank_connection_id,
            pluggy_account_id,
            nickname,
            card_type,
            category,
            kind,
            total_limit_in_cents,
            used_limit_in_cents,
            current_invoice_in_cents,
            closing_day,
            due_day,
            origin
          )
          VALUES (
            @userId,
            @connectionId,
            @externalId,
            @nickname,
            @cardType,
            @category,
            @kind,
            @totalLimit,
            @usedLimit,
            @currentInvoice,
            @closingDay,
            @dueDay,
            'OPEN_FINANCE'
          )
        OUTPUT INSERTED.id;
      `)

    const dbCardId = cardRes.recordset[0]?.id
    if (dbCardId) {
      cardIdByExternalId.set(card.externalId, dbCardId)
    }
  }

  // 4. Upsert transactions + auto-populate installment_purchases & income_sources
  let installmentsCount = 0
  let incomesCount = 0

  for (const tx of snapshot.transactions) {
    const dbAccountId = tx.accountExternalId
      ? (accountIdByExternalId.get(tx.accountExternalId) ??
        null)
      : null
    const dbCardId = tx.cardExternalId
      ? (cardIdByExternalId.get(tx.cardExternalId) ?? null)
      : null

    await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input(
        'connectionId',
        sql.UniqueIdentifier,
        connectionId,
      )
      .input(
        'accountId',
        sql.UniqueIdentifier,
        dbAccountId,
      )
      .input('cardId', sql.UniqueIdentifier, dbCardId)
      .input('externalId', sql.NVarChar(120), tx.externalId)
      .input('direction', sql.NVarChar(10), tx.direction)
      .input(
        'description',
        sql.NVarChar(255),
        tx.description.slice(0, 255),
      )
      .input(
        'category',
        sql.NVarChar(80),
        tx.category.slice(0, 80),
      )
      .input('amount', sql.BigInt, tx.amountInCents)
      .input('occurredOn', sql.Date, tx.occurredOn)
      .input(
        'installmentNumber',
        sql.Int,
        tx.installmentNumber,
      )
      .input(
        'totalInstallments',
        sql.Int,
        tx.totalInstallments,
      )
      .query(`
        MERGE dbo.transactions AS target
        USING (
          SELECT @externalId AS pluggy_transaction_id
        ) AS source
        ON target.pluggy_transaction_id = source.pluggy_transaction_id
        WHEN MATCHED THEN
          UPDATE SET
            direction = @direction,
            description = @description,
            category = @category,
            amount_in_cents = @amount,
            occurred_on = @occurredOn,
            installment_number = @installmentNumber,
            total_installments = @totalInstallments,
            updated_at = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (
            user_id,
            bank_connection_id,
            bank_account_id,
            credit_card_id,
            pluggy_transaction_id,
            direction,
            description,
            category,
            amount_in_cents,
            occurred_on,
            installment_number,
            total_installments,
            origin
          )
          VALUES (
            @userId,
            @connectionId,
            @accountId,
            @cardId,
            @externalId,
            @direction,
            @description,
            @category,
            @amount,
            @occurredOn,
            @installmentNumber,
            @totalInstallments,
            'OPEN_FINANCE'
          );
      `)

    if (
      dbCardId &&
      tx.totalInstallments &&
      tx.totalInstallments > 1
    ) {
      const currentInst = tx.installmentNumber ?? 1
      const totalAmount =
        tx.amountInCents * tx.totalInstallments
      const status =
        currentInst >= tx.totalInstallments
          ? 'completed'
          : 'active'

      await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input(
          'connectionId',
          sql.UniqueIdentifier,
          connectionId,
        )
        .input('cardId', sql.UniqueIdentifier, dbCardId)
        .input(
          'externalId',
          sql.NVarChar(120),
          tx.externalId,
        )
        .input(
          'description',
          sql.NVarChar(200),
          tx.description.slice(0, 200),
        )
        .input(
          'category',
          sql.NVarChar(40),
          mapInstallmentCategory(tx.category),
        )
        .input('status', sql.NVarChar(20), status)
        .input('totalAmount', sql.BigInt, totalAmount)
        .input(
          'installmentAmount',
          sql.BigInt,
          tx.amountInCents,
        )
        .input(
          'totalInstallments',
          sql.Int,
          tx.totalInstallments,
        )
        .input('currentInstallment', sql.Int, currentInst)
        .input('purchaseDate', sql.Date, tx.occurredOn)
        .query(`
          MERGE dbo.installment_purchases AS target
          USING (
            SELECT @externalId AS pluggy_transaction_id
          ) AS source
          ON target.pluggy_transaction_id = source.pluggy_transaction_id
          WHEN MATCHED THEN
            UPDATE SET
              description = @description,
              category = @category,
              status = @status,
              total_amount_in_cents = @totalAmount,
              installment_amount_in_cents = @installmentAmount,
              total_installments = @totalInstallments,
              current_installment = @currentInstallment,
              updated_at = SYSUTCDATETIME()
          WHEN NOT MATCHED THEN
            INSERT (
              user_id,
              bank_connection_id,
              credit_card_id,
              pluggy_transaction_id,
              description,
              category,
              status,
              total_amount_in_cents,
              installment_amount_in_cents,
              total_installments,
              current_installment,
              purchase_date,
              origin
            )
            VALUES (
              @userId,
              @connectionId,
              @cardId,
              @externalId,
              @description,
              @category,
              @status,
              @totalAmount,
              @installmentAmount,
              @totalInstallments,
              @currentInstallment,
              @purchaseDate,
              'OPEN_FINANCE'
            );
        `)

      installmentsCount += 1
    }

    if (
      tx.direction === 'INCOME' &&
      tx.amountInCents >= 50_000
    ) {
      const paymentDay = new Date(
        tx.occurredOn,
      ).getUTCDate()

      await pool
        .request()
        .input('userId', sql.UniqueIdentifier, userId)
        .input(
          'connectionId',
          sql.UniqueIdentifier,
          connectionId,
        )
        .input(
          'externalId',
          sql.NVarChar(120),
          tx.externalId,
        )
        .input(
          'description',
          sql.NVarChar(160),
          tx.description.slice(0, 160),
        )
        .input(
          'incomeType',
          sql.NVarChar(30),
          tx.category.toLowerCase().includes('sal')
            ? 'salary'
            : 'other',
        )
        .input('amount', sql.BigInt, tx.amountInCents)
        .input('paymentDay', sql.TinyInt, paymentDay)
        .query(`
          IF NOT EXISTS (
            SELECT 1
            FROM dbo.income_sources
            WHERE pluggy_transaction_id = @externalId
          )
          BEGIN
            INSERT INTO dbo.income_sources (
              user_id,
              bank_connection_id,
              pluggy_transaction_id,
              description,
              income_type,
              amount_in_cents,
              frequency,
              payment_day,
              is_variable_amount,
              origin
            )
            VALUES (
              @userId,
              @connectionId,
              @externalId,
              @description,
              @incomeType,
              @amount,
              'monthly',
              @paymentDay,
              0,
              'OPEN_FINANCE'
            );
          END;
        `)

      incomesCount += 1
    }
  }

  // 5. Upsert investments (com metadados ricos do Pluggy: raw_type, subtype, issuer, rate_description, code)
  for (const inv of snapshot.investments) {
    await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input(
        'connectionId',
        sql.UniqueIdentifier,
        connectionId,
      )
      .input(
        'externalId',
        sql.NVarChar(120),
        inv.externalId,
      )
      .input(
        'name',
        sql.NVarChar(180),
        inv.name.slice(0, 180),
      )
      .input('rawType', sql.NVarChar(50), inv.rawType)
      .input('subtype', sql.NVarChar(50), inv.subtype)
      .input('issuer', sql.NVarChar(160), inv.issuer)
      .input(
        'rateDesc',
        sql.NVarChar(100),
        inv.rateDescription,
      )
      .input('code', sql.NVarChar(60), inv.code)
      .input('category', sql.NVarChar(40), inv.category)
      .input('liquidity', sql.NVarChar(30), inv.liquidity)
      .input('status', sql.NVarChar(20), inv.status)
      .input(
        'investedAmount',
        sql.BigInt,
        inv.investedAmountInCents,
      )
      .input(
        'currentAmount',
        sql.BigInt,
        inv.currentAmountInCents,
      )
      .input('appDate', sql.Date, inv.applicationDate)
      .input('refDate', sql.Date, inv.referenceDate)
      .input('matDate', sql.Date, inv.maturityDate)
      .input('notes', sql.NVarChar(500), inv.notes)
      .query(`
        MERGE dbo.investments AS target
        USING (
          SELECT @externalId AS pluggy_investment_id
        ) AS source
        ON target.pluggy_investment_id = source.pluggy_investment_id
        WHEN MATCHED THEN
          UPDATE SET
            name = @name,
            raw_type = @rawType,
            subtype = @subtype,
            issuer = @issuer,
            rate_description = @rateDesc,
            code = @code,
            category = @category,
            liquidity = @liquidity,
            status = @status,
            invested_amount_in_cents = @investedAmount,
            current_amount_in_cents = @currentAmount,
            application_date = @appDate,
            reference_date = @refDate,
            maturity_date = @matDate,
            notes = @notes,
            updated_at = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (
            user_id,
            bank_connection_id,
            pluggy_investment_id,
            name,
            raw_type,
            subtype,
            issuer,
            rate_description,
            code,
            category,
            liquidity,
            status,
            invested_amount_in_cents,
            current_amount_in_cents,
            application_date,
            reference_date,
            maturity_date,
            notes,
            origin
          )
          VALUES (
            @userId,
            @connectionId,
            @externalId,
            @name,
            @rawType,
            @subtype,
            @issuer,
            @rateDesc,
            @code,
            @category,
            @liquidity,
            @status,
            @investedAmount,
            @currentAmount,
            @appDate,
            @refDate,
            @matDate,
            @notes,
            'OPEN_FINANCE'
          );
      `)
  }

  // 6. Upsert reserved_balances (Cofrinhos / Saldo Reservado ex: Mercado Pago Cofrinho da virada)
  for (const rb of snapshot.reservedBalances) {
    await pool
      .request()
      .input('userId', sql.UniqueIdentifier, userId)
      .input(
        'connectionId',
        sql.UniqueIdentifier,
        connectionId,
      )
      .input(
        'externalId',
        sql.NVarChar(160),
        rb.externalId,
      )
      .input(
        'name',
        sql.NVarChar(160),
        rb.name.slice(0, 160),
      )
      .input('currency', sql.Char(3), rb.currencyCode)
      .input('amount', sql.BigInt, rb.amountInCents)
      .input(
        'rateDesc',
        sql.NVarChar(100),
        rb.rateDescription,
      )
      .query(`
        MERGE dbo.reserved_balances AS target
        USING (
          SELECT @externalId AS pluggy_reserved_id
        ) AS source
        ON target.pluggy_reserved_id = source.pluggy_reserved_id
        WHEN MATCHED THEN
          UPDATE SET
            name = @name,
            currency_code = @currency,
            amount_in_cents = @amount,
            rate_description = @rateDesc,
            updated_at = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (
            user_id,
            bank_connection_id,
            pluggy_reserved_id,
            name,
            currency_code,
            amount_in_cents,
            rate_description
          )
          VALUES (
            @userId,
            @connectionId,
            @externalId,
            @name,
            @currency,
            @amount,
            @rateDesc
          );
      `)
  }

  return {
    connectionId,
    bankCode: snapshot.bankCode,
    bankName: snapshot.bankName,
    provider: snapshot.provider,
    status: snapshot.status,
    pluggyItemId: snapshot.itemId,
    syncedCounts: {
      accounts: snapshot.accounts.length,
      creditCards: snapshot.creditCards.length,
      transactions: snapshot.transactions.length,
      installments: installmentsCount,
      incomes: incomesCount,
      investments: snapshot.investments.length,
    },
    lastSyncedAt: nowIso,
  }
}

export async function disconnectUserBank(
  userId: string,
  bankCode: string,
): Promise<{
  deleted: boolean
  pluggyItemId: string | null
  provider: string | null
}> {
  const pool = await getDatabasePool()
  const normalizedCode = bankCode.trim().toLowerCase()

  const found = await pool
    .request()
    .input('userId', sql.UniqueIdentifier, userId)
    .input('bankCode', sql.NVarChar(60), normalizedCode)
    .query<{
      id: string
      pluggy_item_id: string | null
      provider: string
    }>(`
      SELECT id, pluggy_item_id, provider
      FROM dbo.bank_connections
      WHERE user_id = @userId
        AND LOWER(bank_code) = @bankCode;
    `)

  const connection = found.recordset[0]

  if (!connection) {
    return {
      deleted: false,
      pluggyItemId: null,
      provider: null,
    }
  }

  // Delete dependent rows without cascade first (installment_purchases, transactions)
  await pool
    .request()
    .input(
      'connectionId',
      sql.UniqueIdentifier,
      connection.id,
    )
    .query(`
      DELETE FROM dbo.installment_purchases
      WHERE bank_connection_id = @connectionId;

      DELETE FROM dbo.transactions
      WHERE bank_connection_id = @connectionId;

      DELETE FROM dbo.bank_connections
      WHERE id = @connectionId;
    `)

  return {
    deleted: true,
    pluggyItemId: connection.pluggy_item_id,
    provider: connection.provider,
  }
}
