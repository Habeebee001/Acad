-- Repeatable migration for private, immutable custom offers.
CREATE TABLE IF NOT EXISTS offers (id TEXT PRIMARY KEY, document TEXT NOT NULL CHECK(json_valid(document)));
CREATE UNIQUE INDEX IF NOT EXISTS offer_request ON offers (json_extract(document, '$.sellerId'), json_extract(document, '$.requestId'));
CREATE INDEX IF NOT EXISTS offer_conversation ON offers (json_extract(document, '$.conversationId'));
CREATE UNIQUE INDEX IF NOT EXISTS order_custom_offer ON orders (json_extract(document, '$.customOfferId')) WHERE json_extract(document, '$.customOfferId') IS NOT NULL;
INSERT OR IGNORE INTO schema_migrations(version) VALUES (2);
