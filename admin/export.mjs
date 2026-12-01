function download(content, type, extension) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([content], {type}));
  link.href = url;
  link.download = "audiciones-2027." + extension;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadCsv(rows) {
  const cell = value => {
    let text = String(value ?? "");
    if (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  download("\uFEFF" + rows.map(row => row.map(cell).join(";")).join("\r\n"), "text/csv;charset=utf-8", "csv");
}
export function downloadExcel(rows) {
  const escape = value => String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const entries = rows.map(row => "<Row>" + row.map(value =>
    '<Cell><Data ss:Type="' + (typeof value === "number" ? "Number" : "String") + '">' + escape(value) + "</Data></Cell>").join("") + "</Row>").join("");
  download('<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    '<Worksheet ss:Name="Audiciones 2027"><Table>' + entries + '</Table></Worksheet></Workbook>', "application/xml;charset=utf-8", "xml");
}