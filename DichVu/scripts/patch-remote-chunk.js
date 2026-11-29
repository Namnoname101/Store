const fs = require("fs");

const filePath = ".next/server/chunks/8370.js";
if (fs.existsSync(filePath)) {
  let content = fs.readFileSync(filePath, "utf8");
  const target = '!n.includes("meitu")&&!!(';
  const replacement = '!n.includes("meitu")&&!n.includes("capcut")&&!!(';

  if (content.includes(target)) {
    content = content.replace(target, replacement);
    fs.writeFileSync(filePath, content, "utf8");
    console.log("Successfully patched 8370.js on remote Fly machine!");
  } else {
    console.log("Target pattern not found in 8370.js or already patched");
  }
} else {
  console.error("File 8370.js not found!");
}
