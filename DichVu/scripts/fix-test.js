const fs = require('fs');
const file = 'tests/ui/claude-api-guide.test.ts';
let content = fs.readFileSync(file, 'utf8');
content = content.replace(
  'expect(guide.title).toContain("API Claude");\r\n    expect(guide.docsUrl).toBe("/huong-dan/codex");',
  'expect(guide.title).toContain("API Claude");\r\n    expect(guide.docsUrl).toBe("/huong-dan/api-claude");'
);
if (!content.includes('/huong-dan/api-claude')) {
  // try LF
  content = content.replace(
    'expect(guide.title).toContain("API Claude");\n    expect(guide.docsUrl).toBe("/huong-dan/codex");',
    'expect(guide.title).toContain("API Claude");\n    expect(guide.docsUrl).toBe("/huong-dan/api-claude");'
  );
}
fs.writeFileSync(file, content, 'utf8');
console.log('Fixed tests/ui/claude-api-guide.test.ts');
