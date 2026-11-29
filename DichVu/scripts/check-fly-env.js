console.log('ENV on Fly:');
console.log({
  PORT: process.env.PORT,
  DATABASE_URL: process.env.DATABASE_URL,
  BANK_ID: process.env.BANK_ID,
  BANK_ACCOUNT_NO: process.env.BANK_ACCOUNT_NO,
  PAYMENT_WEBHOOK_SECRET: process.env.PAYMENT_WEBHOOK_SECRET ? 'SET (' + process.env.PAYMENT_WEBHOOK_SECRET.length + ' chars)' : 'NOT SET',
  NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
});
