const fs = require('fs');
const readline = require('readline');

async function search() {
  const fileStream = fs.createReadStream('C:/Users/lehop/.gemini/antigravity/brain/5ac39427-0f44-44c5-99a2-8902de85648a/.system_generated/logs/transcript.jsonl');
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let lineNum = 0;
  for await (const line of rl) {
    lineNum++;
    if (line.includes('step-2-key.png')) {
      const parsed = JSON.parse(line);
      console.log(`Line ${lineNum}: type=${parsed.type}, source=${parsed.source}`);
      if (parsed.content) {
        console.log(`  Content snippet:`, parsed.content.substring(0, 300));
      }
      if (parsed.tool_calls) {
        console.log(`  Tool calls:`, JSON.stringify(parsed.tool_calls).substring(0, 300));
      }
    }
  }
}
search();
