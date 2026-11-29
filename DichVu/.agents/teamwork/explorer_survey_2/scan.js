const fs = require('fs');
const path = require('path');

function getAllFiles(dir, exts) {
  let results = [];
  const list = fs.readdirSync(dir, { withFileTypes: true });
  for (const item of list) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      results = results.concat(getAllFiles(fullPath, exts));
    } else if (exts.includes(path.extname(item.name))) {
      results.push(fullPath);
    }
  }
  return results;
}

const srcDir = path.resolve('src');
const files = getAllFiles(srcDir, ['.tsx', '.ts', '.css']);

console.log(`Total frontend files: ${files.length}`);

// Patterns of concern:
// 1. text-white without dark: prefix, where background is NOT explicitly dark
// 2. text-slate-100, text-slate-200, text-slate-300, text-zinc-100, text-zinc-200, text-zinc-300, text-gray-100, text-gray-200, text-gray-300 without dark:
// 3. text-slate-400 / text-zinc-400 on white backgrounds
// 4. placeholder-white or placeholder-slate-300
// 5. input elements with text-white without dark:text-white

const issues = [];

files.forEach(file => {
  const content = fs.readFileSync(file, 'utf-8');
  const lines = content.split('\n');
  const relPath = path.relative(srcDir, file).replace(/\\/g, '/');

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    
    // Look for text-white that isn't preceded by dark:
    // and isn't on a button with bg-blue-*, bg-emerald-*, bg-rose-*, bg-red-*, bg-indigo-*, bg-purple-*, bg-black, bg-zinc-900, bg-slate-900, bg-zinc-800
    const matchesLightText = line.match(/(?<!dark:)text-(white|slate-[123]00|zinc-[123]00|gray-[123]00|neutral-[123]00)/g);
    
    if (matchesLightText) {
      // Check if this line itself has a dark background class
      const hasDarkBg = /(bg-(black|zinc-9[05]0|slate-9[05]0|blue-[5678]00|emerald-[5678]00|rose-[5678]00|red-[5678]00|indigo-[5678]00|purple-[5678]00|violet-[5678]00|amber-[5678]00|green-[5678]00)|from-blue-[567]00|gradient-to)/.test(line);
      
      // If it doesn't have a dark background class on the same line, flag it
      if (!hasDarkBg) {
        issues.push({
          file: relPath,
          lineNum,
          type: 'Potential light text without dark background',
          matches: matchesLightText.join(', '),
          snippet: line.trim().slice(0, 160)
        });
      }
    }
  });
});

console.log(`Found ${issues.length} potential issues.`);
// Group by file
const byFile = {};
issues.forEach(iss => {
  if (!byFile[iss.file]) byFile[iss.file] = [];
  byFile[iss.file].push(iss);
});

for (const [file, list] of Object.entries(byFile)) {
  console.log(`\n=== ${file} (${list.length} matches) ===`);
  list.slice(0, 10).forEach(i => {
    console.log(`  Line ${i.lineNum} [${i.matches}]: ${i.snippet}`);
  });
  if (list.length > 10) {
    console.log(`  ... and ${list.length - 10} more`);
  }
}
