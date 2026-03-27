
-- Normalize all existing phone numbers to E.164 (+prefix)
-- Customers table
UPDATE customers
SET phone = '+' || phone
WHERE phone IS NOT NULL AND phone != '' AND phone NOT LIKE '+%';

-- Subscriptions table 
UPDATE subscriptions
SET phone = '+' || phone
WHERE phone IS NOT NULL AND phone != '' AND phone NOT LIKE '+%';

-- Orders table (customer_phone)
UPDATE orders
SET customer_phone = '+' || customer_phone
WHERE customer_phone IS NOT NULL AND customer_phone != '' AND customer_phone NOT LIKE '+%';

-- OTP codes table
UPDATE otp_codes
SET phone = '+' || phone
WHERE phone IS NOT NULL AND phone != '' AND phone NOT LIKE '+%';

-- Refresh tokens table
UPDATE refresh_tokens
SET phone = '+' || phone
WHERE phone IS NOT NULL AND phone != '' AND phone NOT LIKE '+%';

-- Add unique constraint on customers.phone (prevent duplicates)
ALTER TABLE customers ADD CONSTRAINT customers_phone_unique UNIQUE (phone);

-- Add index for fast phone lookup
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_subscriptions_phone ON subscriptions(phone);
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON orders(customer_phone);
