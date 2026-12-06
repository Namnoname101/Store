export type InlineSegment = { type: "text" | "bold" | "italic" | "boldItalic" | "code" | "inlineMath"; content: string };
export type DocxBlock =
  | { type: "heading"; level: 1 | 2 | 3; segments: InlineSegment[] }
  | { type: "paragraph"; segments: InlineSegment[] }
  | { type: "bullet" | "ordered"; items: InlineSegment[][] }
  | { type: "table"; headers: InlineSegment[][]; rows: InlineSegment[][][] }
  | { type: "code"; language?: string; content: string }
  | { type: "mathBlock"; latex: string }
  | { type: "hr" };
export type MathNode =
  | { type: "run"; text: string }
  | { type: "frac"; num: MathNode[]; den: MathNode[] }
  | { type: "sqrt"; body: MathNode[]; degree?: MathNode[] }
  | { type: "sup"; base: MathNode[]; sup: MathNode[] }
  | { type: "sub"; base: MathNode[]; sub: MathNode[] }
  | { type: "subsup"; base: MathNode[]; sub: MathNode[]; sup: MathNode[] }
  | { type: "sum" | "int"; sub?: MathNode[]; sup?: MathNode[]; body: MathNode[] };
export type WordExportOptions = { fontFamily?: string; fontSizePt?: number; lineSpacing?: number; justify?: boolean; standardVnMargins?: boolean; title?: string };

function inline(text: string): InlineSegment[] {
  const out: InlineSegment[] = [];
  const add = (type: InlineSegment['type'], content: string) => {
    if (!content) return;
    if (type === 'text' && out.at(-1)?.type === 'text') out[out.length - 1].content += content;
    else out.push({ type, content });
  };
  for (let i = 0; i < text.length;) {
    let matched = false;
    for (const [open, close, type] of [['***','***','boldItalic'],['**','**','bold'],['*','*','italic'],['`','`','code'],['\\(','\\)','inlineMath'],['$','$','inlineMath']] as const) {
      if (!text.startsWith(open, i)) continue;
      const end = text.indexOf(close, i + open.length);
      if (end < 0) continue;
      const content = text.slice(i + open.length, end);
      if (!content || (open === '$' && (/^\s|\s$/.test(content) || /^\d[\d,.]*(?:\s|$)/u.test(content) || /[\p{L}]/u.test(content) && /\b(?:và|mỗi|tháng)\b/iu.test(content)))) continue;
      add(type, content); i = end + close.length; matched = true; break;
    }
    if (!matched) { add('text', text[i]); i++; }
  }
  return out;
}
const cells = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(s => inline(s.trim()));
const tableSeparator = (line: string) => /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
const special = (line: string) => /^\s*(?:#{1,3}\s|```|\$\$|\\\[|(?:[-*•]\s)|(?:\d+[.)]\s)|(?:---+\s*$))/.test(line);
export function parseMarkdownAst(markdown: string): DocxBlock[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n'); const blocks: DocxBlock[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i]; if (!line.trim()) { i++; continue; }
    const fence = line.match(/^\s*```\s*([^\s`]*)/);
    if (fence) { const content: string[] = []; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) content.push(lines[i++]); if (i < lines.length) i++; blocks.push({type:'code', ...(fence[1] ? {language:fence[1]} : {}), content:content.join('\n')}); continue; }
    const math = line.trim().startsWith('$$') ? ['$$','$$'] : line.trim().startsWith('\\[') ? ['\\[','\\]'] : null;
    if (math) { let value = line.trim().slice(math[0].length); i++; while (!value.includes(math[1]) && i < lines.length) value += '\n' + lines[i++]; const end = value.indexOf(math[1]); blocks.push({type:'mathBlock', latex:(end < 0 ? value : value.slice(0,end)).trim()}); continue; }
    const heading = line.match(/^\s*(#{1,3})\s+(.+)$/); if (heading) { blocks.push({type:'heading', level:heading[1].length as 1|2|3, segments:inline(heading[2])}); i++; continue; }
    if (/^\s*(?:-{3,}|\*{3,})\s*$/.test(line)) { blocks.push({type:'hr'}); i++; continue; }
    if (i+1 < lines.length && line.includes('|') && tableSeparator(lines[i+1])) { const headers = cells(line); const rows: InlineSegment[][][] = []; i += 2; while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(cells(lines[i++])); blocks.push({type:'table', headers, rows}); continue; }
    const list = line.match(/^\s*([-*•]|\d+[.)])\s+(.+)$/); if (list) { const ordered = /^\d/.test(list[1]); const items: InlineSegment[][] = []; while (i < lines.length) { const m = lines[i].match(/^\s*([-*•]|\d+[.)])\s+(.+)$/); if (!m || /^\d/.test(m[1]) !== ordered) break; items.push(inline(m[2])); i++; } blocks.push({type:ordered?'ordered':'bullet',items}); continue; }
    const para = [line.trim()]; i++; while (i < lines.length && lines[i].trim() && !special(lines[i]) && !(i+1 < lines.length && lines[i].includes('|') && tableSeparator(lines[i+1]))) para.push(lines[i++].trim()); blocks.push({type:'paragraph',segments:inline(para.join(' '))});
  }
  return blocks;
}

const symbols: Record<string,string> = {alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',zeta:'ζ',eta:'η',theta:'θ',iota:'ι',kappa:'κ',lambda:'λ',mu:'μ',nu:'ν',xi:'ξ',omicron:'ο',pi:'π',rho:'ρ',sigma:'σ',tau:'τ',upsilon:'υ',phi:'φ',chi:'χ',psi:'ψ',omega:'ω',Delta:'Δ',Sigma:'Σ',infty:'∞',pm:'±',times:'×',cdot:'·',div:'÷',leq:'≤',geq:'≥',neq:'≠',approx:'≈',rightarrow:'→',Rightarrow:'⇒',in:'∈',subset:'⊂',forall:'∀',exists:'∃',partial:'∂',nabla:'∇',sin:'sin',cos:'cos',tan:'tan',ln:'ln',log:'log',lim:'lim'};
export function parseLatexToMathNodes(latex: string): MathNode[] {
  let i = 0;
  const group = (): MathNode[] => { if (latex[i] !== '{') return atom(); i++; const result = sequence('}'); if (latex[i] !== '}') throw new Error('unclosed group'); i++; return result; };
  const atom = (): MathNode[] => {
    if (i >= latex.length) throw new Error('missing expression');
    if (latex[i] === '{') return group();
    if (latex[i] !== '\\') return [{type:'run',text:latex[i++]}];
    i++; const match = latex.slice(i).match(/^[a-zA-Z]+/); if (!match) return [{type:'run',text:latex[i++] ?? '\\'}];
    const command = match[0]; i += command.length;
    if (command === 'frac' || command === 'dfrac') return [{type:'frac',num:group(),den:group()}];
    if (command === 'sqrt') { let degree: MathNode[] | undefined; if (latex[i] === '[') { i++; degree = sequence(']'); if (latex[i] !== ']') throw new Error('unclosed degree'); i++; } return [{type:'sqrt',body:group(),...(degree ? {degree} : {})}]; }
    if (command === 'left' || command === 'right') return [];
    if (command === 'sum' || command === 'int') return [{type:command,body:[]}];
    return [{type:'run',text:symbols[command] ?? '\\'+command}];
  };
  const sequence = (stop?: string): MathNode[] => { const out: MathNode[] = []; while (i < latex.length && latex[i] !== stop) { let base = atom(); if (!base.length) continue; let sub: MathNode[] | undefined, sup: MathNode[] | undefined; while (latex[i] === '_' || latex[i] === '^') { const kind = latex[i++]; const value = group(); if (kind === '_') sub = value; else sup = value; } const first = base[0]; if (base.length === 1 && (first.type === 'sum' || first.type === 'int')) { first.sub = sub; first.sup = sup; } else if (sub && sup) base = [{type:'subsup',base,sub,sup}]; else if (sub) base = [{type:'sub',base,sub}]; else if (sup) base = [{type:'sup',base,sup}]; out.push(...base); } return out; };
  try { return sequence(); } catch { return [{type:'run',text:latex}]; }
}

export async function generateWordBlobFromMarkdown(markdown: string, options: WordExportOptions = {}): Promise<Blob> {
  const docx = await import('docx');
  const font = options.fontFamily ?? 'Times New Roman', size = (options.fontSizePt ?? 13) * 2;
  const components = (nodes: MathNode[]): import('docx').MathComponent[] => nodes.map(node => {
    switch (node.type) {
      case 'run': return new docx.MathRun(node.text);
      case 'frac': return new docx.MathFraction({numerator:components(node.num),denominator:components(node.den)});
      case 'sqrt': return new docx.MathRadical({children:components(node.body),degree:node.degree && components(node.degree)});
      case 'sup': return new docx.MathSuperScript({children:components(node.base),superScript:components(node.sup)});
      case 'sub': return new docx.MathSubScript({children:components(node.base),subScript:components(node.sub)});
      case 'subsup': return new docx.MathSubSuperScript({children:components(node.base),subScript:components(node.sub),superScript:components(node.sup)});
      case 'sum': return new docx.MathSum({children:components(node.body),subScript:node.sub && components(node.sub),superScript:node.sup && components(node.sup)});
      case 'int': return new docx.MathIntegral({children:components(node.body),subScript:node.sub && components(node.sub),superScript:node.sup && components(node.sup)});
    }
  });
  const runs = (segments: InlineSegment[]): import('docx').ParagraphChild[] => segments.map(s => s.type === 'inlineMath' ? new docx.Math({children:components(parseLatexToMathNodes(s.content))}) : new docx.TextRun({text:s.content,font:s.type === 'code'?'Consolas':font,size,bold:s.type === 'bold' || s.type === 'boldItalic',italics:s.type === 'italic' || s.type === 'boldItalic'}));
  const para = (segments: InlineSegment[], extra: import('docx').IParagraphOptions = {}) => new docx.Paragraph({children:runs(segments),alignment:(options.justify ?? true) ? docx.AlignmentType.JUSTIFIED : docx.AlignmentType.LEFT,spacing:{line:Math.round(240*(options.lineSpacing ?? 1.3)),after:120},...extra});
  const children: (import('docx').Paragraph | import('docx').Table)[] = [];
  for (const block of parseMarkdownAst(markdown)) {
    if (block.type === 'paragraph') children.push(para(block.segments));
    else if (block.type === 'heading') children.push(para(block.segments,{heading:[docx.HeadingLevel.HEADING_1,docx.HeadingLevel.HEADING_2,docx.HeadingLevel.HEADING_3][block.level-1]}));
    else if (block.type === 'bullet' || block.type === 'ordered') block.items.forEach((item,index) => children.push(para(block.type === 'ordered' ? [{type:'text',content:`${index+1}. `},...item] : item,block.type === 'bullet' ? {bullet:{level:0}} : {})));
    else if (block.type === 'mathBlock') children.push(new docx.Paragraph({alignment:docx.AlignmentType.CENTER,children:[new docx.Math({children:components(parseLatexToMathNodes(block.latex))})]}));
    else if (block.type === 'code') children.push(para([{type:'code',content:block.content}]));
    else if (block.type === 'hr') children.push(new docx.Paragraph({border:{bottom:{style:docx.BorderStyle.SINGLE,size:6,color:'999999'}}}));
    else if (block.type === 'table') { const border = {style:docx.BorderStyle.SINGLE,size:4,color:'A0A0A0'}; children.push(new docx.Table({width:{size:100,type:docx.WidthType.PERCENTAGE},borders:{top:border,bottom:border,left:border,right:border,insideHorizontal:border,insideVertical:border},rows:[block.headers,...block.rows].map((row,index) => new docx.TableRow({children:row.map(cell => new docx.TableCell({children:[para(cell)],margins:{top:100,bottom:100,left:120,right:120},...(index === 0 ? {shading:{type:docx.ShadingType.CLEAR,fill:'F3F4F6'}} : {})}))}))})); }
  }
  const mm = docx.convertMillimetersToTwip;
  const margin = (options.standardVnMargins ?? true) ? {top:mm(20),bottom:mm(20),left:mm(30),right:mm(20)} : undefined;
  const document = new docx.Document({title:options.title,styles:{default:{document:{run:{font,size}}}},sections:[{properties:{page:{size:{width:mm(210),height:mm(297)},margin}},children}]});
  return docx.Packer.toBlob(document);
}
