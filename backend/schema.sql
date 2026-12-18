-- =============================================================
--  research_funding_db  ·  MySQL Schema
--  AI-Driven Research Funding & Proposal Assistance Platform
--
--  Run:  mysql -u root -p < schema.sql
--        (or paste into MySQL Workbench / phpMyAdmin)
-- =============================================================

-- ── 0. Create & select database ──────────────────────────────
CREATE DATABASE IF NOT EXISTS research_funding_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE research_funding_db;

-- ─────────────────────────────────────────────────────────────
-- 1. users
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    user_id        INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    full_name      VARCHAR(150)    NOT NULL,
    email          VARCHAR(150)    NOT NULL,
    password_hash  VARCHAR(256)    NOT NULL,
    phone          VARCHAR(30)     DEFAULT NULL,
    role           ENUM('student','researcher','professor','admin')
                                   NOT NULL DEFAULT 'researcher',
    institution    VARCHAR(200)    DEFAULT NULL,
    department     VARCHAR(200)    DEFAULT NULL,
    research_domain VARCHAR(100)   DEFAULT NULL,
    interests      TEXT            DEFAULT NULL   COMMENT 'comma-separated keywords',
    bio            TEXT            DEFAULT NULL,
    orcid          VARCHAR(40)     DEFAULT NULL,
    website        VARCHAR(200)    DEFAULT NULL,
    is_active      TINYINT(1)      NOT NULL DEFAULT 1,
    created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP
                                   ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_role (role),
    KEY idx_users_domain (research_domain)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ─────────────────────────────────────────────────────────────
-- 2. funding_opportunities
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS funding_opportunities (
    funding_id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    title                VARCHAR(300)  NOT NULL,
    organization         VARCHAR(200)  NOT NULL,
    description          TEXT          DEFAULT NULL,
    research_domain      VARCHAR(100)  NOT NULL,
    funding_amount       DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    currency             VARCHAR(10)   NOT NULL DEFAULT 'USD',
    eligibility          TEXT          DEFAULT NULL,
    application_deadline DATE          DEFAULT NULL,
    application_link     VARCHAR(500)  DEFAULT NULL,
    country              VARCHAR(100)  DEFAULT NULL,
    opp_type             VARCHAR(100)  DEFAULT NULL
                                       COMMENT 'Federal Grant | Industry Grant | …',
    tags                 VARCHAR(500)  DEFAULT NULL COMMENT 'comma-separated',
    status               ENUM('open','closed','closing-soon')
                                       NOT NULL DEFAULT 'open',
    created_at           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (funding_id),
    KEY idx_fo_domain   (research_domain),
    KEY idx_fo_deadline (application_deadline),
    KEY idx_fo_country  (country),
    KEY idx_fo_status   (status),
    FULLTEXT KEY ft_fo_search (title, description, tags)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ─────────────────────────────────────────────────────────────
-- 3. research_proposals
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS research_proposals (
    proposal_id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
    user_id              INT UNSIGNED  NOT NULL,
    funding_id           INT UNSIGNED  DEFAULT NULL,

    research_title       VARCHAR(300)  NOT NULL,
    research_domain      VARCHAR(100)  DEFAULT NULL,
    pi_name              VARCHAR(150)  DEFAULT NULL,
    institution          VARCHAR(200)  DEFAULT NULL,
    problem_statement    TEXT          DEFAULT NULL,
    objectives           TEXT          DEFAULT NULL,
    research_questions   TEXT          DEFAULT NULL,
    methodology          TEXT          DEFAULT NULL,
    expected_outcomes    TEXT          DEFAULT NULL,
    literature_review    TEXT          DEFAULT NULL,
    estimated_budget     DECIMAL(18,2) DEFAULT NULL,
    currency             VARCHAR(10)   DEFAULT 'USD',
    budget_breakdown     JSON          DEFAULT NULL,
    budget_justification TEXT          DEFAULT NULL,
    start_date           DATE          DEFAULT NULL,
    end_date             DATE          DEFAULT NULL,
    notes                TEXT          DEFAULT NULL,
    generated_content    LONGTEXT      DEFAULT NULL COMMENT 'AI-generated full proposal text',

    proposal_status      ENUM('draft','submitted','under_review','approved','rejected')
                                       NOT NULL DEFAULT 'draft',
    ai_score             TINYINT UNSIGNED DEFAULT NULL COMMENT '0-100',

    created_at           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
                                       ON UPDATE CURRENT_TIMESTAMP,
    submitted_at         DATETIME      DEFAULT NULL,

    PRIMARY KEY (proposal_id),
    KEY idx_rp_user   (user_id),
    KEY idx_rp_status (proposal_status),
    CONSTRAINT fk_rp_user    FOREIGN KEY (user_id)    REFERENCES users (user_id)
                             ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_rp_funding FOREIGN KEY (funding_id) REFERENCES funding_opportunities (funding_id)
                             ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ─────────────────────────────────────────────────────────────
-- 4. saved_funding
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS saved_funding (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id     INT UNSIGNED NOT NULL,
    funding_id  INT UNSIGNED NOT NULL,
    saved_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_sf_user_funding (user_id, funding_id),
    KEY idx_sf_user    (user_id),
    KEY idx_sf_funding (funding_id),
    CONSTRAINT fk_sf_user    FOREIGN KEY (user_id)    REFERENCES users (user_id)
                             ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_sf_funding FOREIGN KEY (funding_id) REFERENCES funding_opportunities (funding_id)
                             ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ─────────────────────────────────────────────────────────────
-- 5. notifications
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
    notification_id   INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id           INT UNSIGNED NOT NULL,
    message           VARCHAR(500) NOT NULL,
    notification_type ENUM('deadline','new_grant','proposal_status',
                           'recommendation','system')
                                   NOT NULL DEFAULT 'system',
    is_read           TINYINT(1)   NOT NULL DEFAULT 0,
    link              VARCHAR(300) DEFAULT NULL COMMENT 'optional deep-link URL',
    created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (notification_id),
    KEY idx_notif_user   (user_id),
    KEY idx_notif_unread (user_id, is_read),
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users (user_id)
                             ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ─────────────────────────────────────────────────────────────
-- 6. publications
-- ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS publications (
    publication_id   INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id          INT UNSIGNED NOT NULL,
    title            VARCHAR(300) NOT NULL,
    authors          VARCHAR(500) DEFAULT NULL,
    venue            VARCHAR(250) DEFAULT NULL,
    publication_year INT          DEFAULT NULL,
    publication_type VARCHAR(60)  NOT NULL DEFAULT 'Journal Article',
    doi              VARCHAR(150) DEFAULT NULL,
    url              VARCHAR(500) DEFAULT NULL,
    abstract         TEXT         DEFAULT NULL,
    tags             VARCHAR(300) DEFAULT NULL,
    citation_count   INT          NOT NULL DEFAULT 0,
    created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (publication_id),
    KEY idx_pub_user (user_id),
    CONSTRAINT fk_pub_user FOREIGN KEY (user_id) REFERENCES users (user_id)
                           ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ─────────────────────────────────────────────────────────────
-- Verification: show all created tables
-- ─────────────────────────────────────────────────────────────
SHOW TABLES;
