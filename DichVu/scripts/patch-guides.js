const fs = require('fs');
const file = 'src/lib/product-guides.ts';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  '    note: "Hạn mức 5.000.000 quota points bảo lưu vĩnh viễn, sử dụng chung được cho Claude 3.5 Sonnet, Claude Opus 4.7, GPT-6 Astra, Gemini 4 Argon.",\r\n    docsUrl: "/huong-dan/api-claude"',
  '    note: "Hạn mức 5.000.000 quota points bảo lưu vĩnh viễn, sử dụng chung được cho Claude 3.5 Sonnet, Claude Opus 4.7, GPT-6 Astra, Gemini 4 Argon.",\r\n    docsUrl: "/huong-dan/codex"'
);

content = content.replace(
  '    note: "Gói 25.000.000 quota points tối ưu cho lập trình viên làm việc chuyên nghiệp hàng ngày với Cursor & Claude Code.",\r\n    docsUrl: "/huong-dan/api-claude"',
  '    note: "Gói 25.000.000 quota points tối ưu cho lập trình viên làm việc chuyên nghiệp hàng ngày với Cursor & Claude Code.",\r\n    docsUrl: "/huong-dan/codex"'
);

fs.writeFileSync(file, content, 'utf8');
console.log('Patched product-guides.ts successfully');
