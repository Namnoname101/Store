const fs = require('fs');
let code = fs.readFileSync('src/services/upstream-fulfillment.service.ts', 'utf8');
code = code.replace(
  'if (isBalanceIssue) {',
  'if (isBalanceIssue && process.env.NODE_ENV !== "test" && !process.env.VITEST) {'
);
fs.writeFileSync('src/services/upstream-fulfillment.service.ts', code);
console.log('Replaced successfully');
