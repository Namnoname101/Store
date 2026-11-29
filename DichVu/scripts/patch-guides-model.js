const fs = require('fs');
const file = 'src/lib/product-guides.ts';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  'note: "Hạn mức 5.000.000 quota points bảo lưu vĩnh viễn, sử dụng chung được cho Claude 3.5 Sonnet, Claude Opus 4.7, GPT-6 Astra, Gemini 4 Argon."',
  'note: "Hạn mức 5.000.000 quota points bảo lưu vĩnh viễn, tối ưu cho lập trình và ứng dụng ChatGPT qua các mô hình OpenAI GPT (GPT-4o, o1, gpt-6.1-sol)."'
);

content = content.replace(
  'note: "Gói 25.000.000 quota points tối ưu cho lập trình viên làm việc chuyên nghiệp hàng ngày với Cursor & Claude Code."',
  'note: "Gói 25.000.000 quota points tối ưu cho lập trình viên làm việc chuyên nghiệp hàng ngày với Cursor & ChatGPT Desktop qua mô hình GPT."'
);

fs.writeFileSync(file, content, 'utf8');
console.log('Updated product-guides.ts');
