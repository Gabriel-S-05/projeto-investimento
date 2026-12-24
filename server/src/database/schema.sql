-- ============================================================================
-- Finance App (Neguinho V2) - SQL Server Schema
-- Open Finance (Pluggy) + Consolidação Financeira + Base para Agente de IA
-- ============================================================================

IF OBJECT_ID('dbo.users', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.users (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_users PRIMARY KEY DEFAULT NEWID(),
    username NVARCHAR(30) NOT NULL CONSTRAINT UQ_users_username UNIQUE,
    email NVARCHAR(255) NOT NULL CONSTRAINT UQ_users_email UNIQUE,
    password_hash NVARCHAR(255) NOT NULL,
    profession NVARCHAR(100) NULL,
    job_role NVARCHAR(80) NULL,
    monthly_salary_in_cents BIGINT NULL,
    max_bank_connections INT NOT NULL CONSTRAINT DF_users_max_banks DEFAULT 5,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_users_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_users_updated_at DEFAULT SYSUTCDATETIME()
  );
END;

IF COL_LENGTH('dbo.users', 'profession') IS NULL
  ALTER TABLE dbo.users ADD profession NVARCHAR(100) NULL;

IF COL_LENGTH('dbo.users', 'job_role') IS NULL
  ALTER TABLE dbo.users ADD job_role NVARCHAR(80) NULL;

IF COL_LENGTH('dbo.users', 'monthly_salary_in_cents') IS NULL
  ALTER TABLE dbo.users ADD monthly_salary_in_cents BIGINT NULL;

IF OBJECT_ID('dbo.bank_connections', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.bank_connections (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_bank_connections PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    bank_code NVARCHAR(60) NOT NULL,
    bank_name NVARCHAR(120) NOT NULL,
    provider NVARCHAR(30) NOT NULL CONSTRAINT DF_bank_connections_provider DEFAULT 'PLUGGY',
    pluggy_item_id NVARCHAR(120) NULL,
    pluggy_connector_id INT NULL,
    status NVARCHAR(30) NOT NULL CONSTRAINT DF_bank_connections_status DEFAULT 'CONNECTED',
    last_synced_at DATETIME2 NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_bank_connections_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_bank_connections_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_bank_connections_user FOREIGN KEY (user_id)
      REFERENCES dbo.users(id) ON DELETE CASCADE,
    CONSTRAINT UQ_bank_connections_user_bank UNIQUE (user_id, bank_code)
  );

  CREATE UNIQUE INDEX UX_bank_connections_pluggy_item
    ON dbo.bank_connections(pluggy_item_id)
    WHERE pluggy_item_id IS NOT NULL;
END;

IF OBJECT_ID('dbo.bank_accounts', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.bank_accounts (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_bank_accounts PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    bank_connection_id UNIQUEIDENTIFIER NOT NULL,
    pluggy_account_id NVARCHAR(120) NULL,
    account_type NVARCHAR(30) NOT NULL CONSTRAINT DF_bank_accounts_type DEFAULT 'checking',
    nickname NVARCHAR(120) NOT NULL,
    currency_code CHAR(3) NOT NULL CONSTRAINT DF_bank_accounts_currency DEFAULT 'BRL',
    current_balance_in_cents BIGINT NOT NULL CONSTRAINT DF_bank_accounts_balance DEFAULT 0,
    reference_date DATE NOT NULL CONSTRAINT DF_bank_accounts_ref_date DEFAULT CAST(SYSUTCDATETIME() AS DATE),
    origin NVARCHAR(20) NOT NULL CONSTRAINT DF_bank_accounts_origin DEFAULT 'OPEN_FINANCE',
    created_at DATETIME2 NOT NULL CONSTRAINT DF_bank_accounts_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_bank_accounts_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_bank_accounts_connection FOREIGN KEY (bank_connection_id)
      REFERENCES dbo.bank_connections(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX UX_bank_accounts_pluggy_account
    ON dbo.bank_accounts(pluggy_account_id)
    WHERE pluggy_account_id IS NOT NULL;
END;

IF OBJECT_ID('dbo.credit_cards', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.credit_cards (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_credit_cards PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    bank_connection_id UNIQUEIDENTIFIER NOT NULL,
    pluggy_account_id NVARCHAR(120) NULL,
    nickname NVARCHAR(120) NOT NULL,
    card_type NVARCHAR(20) NOT NULL CONSTRAINT DF_credit_cards_type DEFAULT 'credit',
    category NVARCHAR(30) NOT NULL CONSTRAINT DF_credit_cards_category DEFAULT 'standard',
    kind NVARCHAR(20) NOT NULL CONSTRAINT DF_credit_cards_kind DEFAULT 'physical',
    total_limit_in_cents BIGINT NULL,
    used_limit_in_cents BIGINT NULL,
    current_invoice_in_cents BIGINT NULL,
    closing_day TINYINT NULL,
    due_day TINYINT NULL,
    origin NVARCHAR(20) NOT NULL CONSTRAINT DF_credit_cards_origin DEFAULT 'OPEN_FINANCE',
    created_at DATETIME2 NOT NULL CONSTRAINT DF_credit_cards_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_credit_cards_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_credit_cards_connection FOREIGN KEY (bank_connection_id)
      REFERENCES dbo.bank_connections(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX UX_credit_cards_pluggy_account
    ON dbo.credit_cards(pluggy_account_id)
    WHERE pluggy_account_id IS NOT NULL;
END;

IF OBJECT_ID('dbo.income_sources', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.income_sources (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_income_sources PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    bank_connection_id UNIQUEIDENTIFIER NOT NULL,
    pluggy_transaction_id NVARCHAR(120) NULL,
    description NVARCHAR(160) NOT NULL,
    income_type NVARCHAR(30) NOT NULL CONSTRAINT DF_income_sources_type DEFAULT 'salary',
    amount_in_cents BIGINT NOT NULL,
    frequency NVARCHAR(30) NOT NULL CONSTRAINT DF_income_sources_freq DEFAULT 'monthly',
    payment_day TINYINT NULL,
    is_variable_amount BIT NOT NULL CONSTRAINT DF_income_sources_var DEFAULT 0,
    origin NVARCHAR(20) NOT NULL CONSTRAINT DF_income_sources_origin DEFAULT 'OPEN_FINANCE',
    created_at DATETIME2 NOT NULL CONSTRAINT DF_income_sources_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_income_sources_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_income_sources_connection FOREIGN KEY (bank_connection_id)
      REFERENCES dbo.bank_connections(id) ON DELETE CASCADE
  );
END;

IF OBJECT_ID('dbo.installment_purchases', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.installment_purchases (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_installment_purchases PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    bank_connection_id UNIQUEIDENTIFIER NOT NULL,
    credit_card_id UNIQUEIDENTIFIER NOT NULL,
    pluggy_transaction_id NVARCHAR(120) NULL,
    description NVARCHAR(200) NOT NULL,
    category NVARCHAR(40) NOT NULL CONSTRAINT DF_installment_purchases_cat DEFAULT 'other',
    status NVARCHAR(20) NOT NULL CONSTRAINT DF_installment_purchases_status DEFAULT 'active',
    total_amount_in_cents BIGINT NOT NULL,
    installment_amount_in_cents BIGINT NOT NULL,
    total_installments INT NOT NULL,
    current_installment INT NOT NULL,
    purchase_date DATE NOT NULL,
    next_due_date DATE NULL,
    origin NVARCHAR(20) NOT NULL CONSTRAINT DF_installment_purchases_origin DEFAULT 'OPEN_FINANCE',
    created_at DATETIME2 NOT NULL CONSTRAINT DF_installment_purchases_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_installment_purchases_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_installment_purchases_connection FOREIGN KEY (bank_connection_id)
      REFERENCES dbo.bank_connections(id) ON DELETE CASCADE,
    CONSTRAINT FK_installment_purchases_card FOREIGN KEY (credit_card_id)
      REFERENCES dbo.credit_cards(id)
  );

  CREATE UNIQUE INDEX UX_installment_purchases_pluggy_tx
    ON dbo.installment_purchases(pluggy_transaction_id)
    WHERE pluggy_transaction_id IS NOT NULL;
END;

IF OBJECT_ID('dbo.investments', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.investments (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_investments PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    bank_connection_id UNIQUEIDENTIFIER NOT NULL,
    pluggy_investment_id NVARCHAR(120) NULL,
    name NVARCHAR(180) NOT NULL,
    category NVARCHAR(40) NOT NULL CONSTRAINT DF_investments_category DEFAULT 'other',
    liquidity NVARCHAR(30) NOT NULL CONSTRAINT DF_investments_liquidity DEFAULT 'not-informed',
    status NVARCHAR(20) NOT NULL CONSTRAINT DF_investments_status DEFAULT 'active',
    invested_amount_in_cents BIGINT NOT NULL,
    current_amount_in_cents BIGINT NOT NULL,
    application_date DATE NOT NULL,
    reference_date DATE NOT NULL,
    maturity_date DATE NULL,
    notes NVARCHAR(500) NULL,
    origin NVARCHAR(20) NOT NULL CONSTRAINT DF_investments_origin DEFAULT 'OPEN_FINANCE',
    created_at DATETIME2 NOT NULL CONSTRAINT DF_investments_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_investments_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_investments_connection FOREIGN KEY (bank_connection_id)
      REFERENCES dbo.bank_connections(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX UX_investments_pluggy_id
    ON dbo.investments(pluggy_investment_id)
    WHERE pluggy_investment_id IS NOT NULL;
END;

-- Colunas ricas de metadados de investimentos do Open Finance (Pluggy)
IF COL_LENGTH('dbo.investments', 'raw_type') IS NULL
  ALTER TABLE dbo.investments ADD raw_type NVARCHAR(50) NULL;

IF COL_LENGTH('dbo.investments', 'subtype') IS NULL
  ALTER TABLE dbo.investments ADD subtype NVARCHAR(50) NULL;

IF COL_LENGTH('dbo.investments', 'issuer') IS NULL
  ALTER TABLE dbo.investments ADD issuer NVARCHAR(160) NULL;

IF COL_LENGTH('dbo.investments', 'rate_description') IS NULL
  ALTER TABLE dbo.investments ADD rate_description NVARCHAR(100) NULL;

IF COL_LENGTH('dbo.investments', 'code') IS NULL
  ALTER TABLE dbo.investments ADD code NVARCHAR(60) NULL;

-- Tabela de Saldo Reservado / Cofrinhos / Caixinhas (ex: Mercado Pago Cofrinho da virada)
IF OBJECT_ID('dbo.reserved_balances', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.reserved_balances (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_reserved_balances PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    bank_connection_id UNIQUEIDENTIFIER NOT NULL,
    pluggy_reserved_id NVARCHAR(160) NOT NULL,
    name NVARCHAR(160) NOT NULL,
    currency_code CHAR(3) NOT NULL CONSTRAINT DF_reserved_balances_currency DEFAULT 'BRL',
    amount_in_cents BIGINT NOT NULL CONSTRAINT DF_reserved_balances_amount DEFAULT 0,
    rate_description NVARCHAR(100) NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_reserved_balances_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_reserved_balances_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_reserved_balances_connection FOREIGN KEY (bank_connection_id)
      REFERENCES dbo.bank_connections(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX UX_reserved_balances_pluggy_id
    ON dbo.reserved_balances(pluggy_reserved_id);
END;

IF OBJECT_ID('dbo.transactions', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.transactions (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_transactions PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    bank_connection_id UNIQUEIDENTIFIER NULL,
    bank_account_id UNIQUEIDENTIFIER NULL,
    credit_card_id UNIQUEIDENTIFIER NULL,
    pluggy_transaction_id NVARCHAR(120) NULL,
    direction NVARCHAR(10) NOT NULL, -- 'INCOME' | 'EXPENSE'
    description NVARCHAR(255) NOT NULL,
    category NVARCHAR(80) NOT NULL CONSTRAINT DF_transactions_category DEFAULT 'other',
    amount_in_cents BIGINT NOT NULL,
    occurred_on DATE NOT NULL,
    installment_number INT NULL,
    total_installments INT NULL,
    origin NVARCHAR(20) NOT NULL CONSTRAINT DF_transactions_origin DEFAULT 'OPEN_FINANCE',
    notes NVARCHAR(500) NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_transactions_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_transactions_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_transactions_user FOREIGN KEY (user_id)
      REFERENCES dbo.users(id)
  );

  CREATE UNIQUE INDEX UX_transactions_pluggy_tx
    ON dbo.transactions(pluggy_transaction_id)
    WHERE pluggy_transaction_id IS NOT NULL;

  CREATE INDEX IX_transactions_user_date
    ON dbo.transactions(user_id, occurred_on DESC);
END;

-- Despesas Fixas / Compromissos Mensais do Usuário (ex: Faculdade, Inglês, Material, Internet)
IF OBJECT_ID('dbo.fixed_expenses', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.fixed_expenses (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_fixed_expenses PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    title NVARCHAR(160) NOT NULL,
    category NVARCHAR(50) NOT NULL CONSTRAINT DF_fixed_expenses_category DEFAULT 'other',
    amount_in_cents BIGINT NOT NULL,
    due_day TINYINT NULL,
    status NVARCHAR(20) NOT NULL CONSTRAINT DF_fixed_expenses_status DEFAULT 'active',
    notes NVARCHAR(400) NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_fixed_expenses_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_fixed_expenses_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_fixed_expenses_user FOREIGN KEY (user_id)
      REFERENCES dbo.users(id) ON DELETE CASCADE
  );

  CREATE INDEX IX_fixed_expenses_user_status
    ON dbo.fixed_expenses(user_id, status);
END;

-- Memória Evolutiva de Longo Prazo do Agente de IA Python
IF OBJECT_ID('dbo.ai_memories', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ai_memories (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_ai_memories PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    category NVARCHAR(50) NOT NULL CONSTRAINT DF_ai_memories_category DEFAULT 'goal',
    fact NVARCHAR(600) NOT NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_ai_memories_created_at DEFAULT SYSUTCDATETIME(),
    updated_at DATETIME2 NOT NULL CONSTRAINT DF_ai_memories_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_ai_memories_user FOREIGN KEY (user_id)
      REFERENCES dbo.users(id) ON DELETE CASCADE
  );

  CREATE INDEX IX_ai_memories_user
    ON dbo.ai_memories(user_id, updated_at DESC);
END;

-- Histórico Persistente de Conversas com o Agente de IA Python
IF OBJECT_ID('dbo.ai_chat_messages', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ai_chat_messages (
    id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_ai_chat_messages PRIMARY KEY DEFAULT NEWID(),
    user_id UNIQUEIDENTIFIER NOT NULL,
    role NVARCHAR(20) NOT NULL, -- 'user' | 'assistant'
    content NVARCHAR(MAX) NOT NULL,
    tools_used NVARCHAR(500) NULL,
    created_at DATETIME2 NOT NULL CONSTRAINT DF_ai_chat_messages_created_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_ai_chat_messages_user FOREIGN KEY (user_id)
      REFERENCES dbo.users(id) ON DELETE CASCADE
  );

  CREATE INDEX IX_ai_chat_messages_user_date
    ON dbo.ai_chat_messages(user_id, created_at ASC);
END;
