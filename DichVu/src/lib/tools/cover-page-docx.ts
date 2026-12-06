export type UniversityPreset = { id:string; shortName:string; ministry:string; university:string; defaultLocation:string };
const ministry = 'BỘ GIÁO DỤC VÀ ĐÀO TẠO';
export const VN_UNIVERSITIES: UniversityPreset[] = [
  {id:'hust',shortName:'HUST',ministry,university:'ĐẠI HỌC BÁCH KHOA HÀ NỘI',defaultLocation:'Hà Nội'},
  {id:'neu',shortName:'NEU',ministry,university:'TRƯỜNG ĐẠI HỌC KINH TẾ QUỐC DÂN',defaultLocation:'Hà Nội'},
  {id:'ueh',shortName:'UEH',ministry,university:'ĐẠI HỌC KINH TẾ THÀNH PHỐ HỒ CHÍ MINH',defaultLocation:'TP. Hồ Chí Minh'},
  {id:'ftu',shortName:'FTU',ministry,university:'TRƯỜNG ĐẠI HỌC NGOẠI THƯƠNG',defaultLocation:'Hà Nội'},
  {id:'uit',shortName:'UIT',ministry:'ĐẠI HỌC QUỐC GIA THÀNH PHỐ HỒ CHÍ MINH',university:'TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN',defaultLocation:'TP. Hồ Chí Minh'},
  {id:'vnu-hn',shortName:'VNU-HN',ministry,university:'ĐẠI HỌC QUỐC GIA HÀ NỘI',defaultLocation:'Hà Nội'},
  {id:'vnu-hcm',shortName:'VNU-HCM',ministry,university:'ĐẠI HỌC QUỐC GIA THÀNH PHỐ HỒ CHÍ MINH',defaultLocation:'TP. Hồ Chí Minh'},
  {id:'fpt',shortName:'FPT',ministry,university:'TRƯỜNG ĐẠI HỌC FPT',defaultLocation:'Hà Nội'},
  {id:'tdtu',shortName:'TDTU',ministry:'TỔNG LIÊN ĐOÀN LAO ĐỘNG VIỆT NAM',university:'TRƯỜNG ĐẠI HỌC TÔN ĐỨC THẮNG',defaultLocation:'TP. Hồ Chí Minh'},
  {id:'ptit',shortName:'PTIT',ministry:'BỘ KHOA HỌC VÀ CÔNG NGHỆ',university:'HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG',defaultLocation:'Hà Nội'},
  {id:'custom',shortName:'Tự nhập',ministry:'',university:'',defaultLocation:''},
];
export type CoverPageConfig = { ministry:string; university:string; faculty:string; docType:string; topicTitle:string; courseName:string; instructorName:string; students:Array<{name:string;studentId:string}>; className:string; location:string; dateText:string; borderStyle:'double'|'single'|'classic' };
export async function generateCoverPageDocxBlob(config: CoverPageConfig): Promise<Blob> {
  const docx = await import('docx');
  const mm = docx.convertMillimetersToTwip;
  const line = (text:string, size=26, bold=false, after=100, before=0) => new docx.Paragraph({alignment:docx.AlignmentType.CENTER,spacing:{before,after},children:[new docx.TextRun({text,font:'Times New Roman',size,bold})]});
  const border = {style: config.borderStyle === 'single' ? docx.BorderStyle.SINGLE : docx.BorderStyle.DOUBLE, size:config.borderStyle === 'classic' ? 20 : 12, color:'000000',space:18};
  const students = config.students.map((student,index) => new docx.TableRow({children:[new docx.TableCell({children:[new docx.Paragraph({children:[new docx.TextRun({text:index === 0 ? 'Sinh viên thực hiện:' : '',font:'Times New Roman',size:26,bold:true})]})]}),new docx.TableCell({children:[new docx.Paragraph({children:[new docx.TextRun({text:`${student.name}${student.studentId ? ` — ${student.studentId}` : ''}`,font:'Times New Roman',size:26})]})]})]}));
  const none = {style:docx.BorderStyle.NONE,size:0,color:'FFFFFF'};
  const children: (import('docx').Paragraph | import('docx').Table)[] = [line(config.ministry.toUpperCase(),26,false),line(config.university.toUpperCase(),28,true),line(config.faculty.toUpperCase(),26,true,100),line('──────────',24,false,0),line(config.docType.toUpperCase(),32,true,180,1000),line('ĐỀ TÀI:',26,true),line(config.topicTitle.toUpperCase(),32,true,200,100),line(config.courseName ? `HỌC PHẦN: ${config.courseName.toUpperCase()}` : '',26,true,0,150),line(config.instructorName ? `Giảng viên hướng dẫn: ${config.instructorName}` : '',26,false,150,550)];
  if (students.length) children.push(new docx.Table({width:{size:85,type:docx.WidthType.PERCENTAGE},alignment:docx.AlignmentType.CENTER,borders:{top:none,bottom:none,left:none,right:none,insideHorizontal:none,insideVertical:none},rows:students}));
  if (config.className) children.push(line(`Lớp: ${config.className}`,26,false,0,150));
  children.push(line([config.location,config.dateText].filter(Boolean).join(' — '),26,false,0,1200));
  const document = new docx.Document({styles:{default:{document:{run:{font:'Times New Roman',size:26}}}},sections:[{properties:{page:{size:{width:mm(210),height:mm(297)},margin:{top:mm(20),bottom:mm(20),left:mm(30),right:mm(20)},borders:{pageBorders:{offsetFrom:docx.PageBorderOffsetFrom.PAGE},pageBorderTop:border,pageBorderBottom:border,pageBorderLeft:border,pageBorderRight:border}}},children}]});
  return docx.Packer.toBlob(document);
}
