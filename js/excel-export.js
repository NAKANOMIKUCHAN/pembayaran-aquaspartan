/**
 * Aqua Spartan Swimming Club - Zero-Dependency Excel (.xlsx) Generator
 * Builds valid ECMA-376 OpenXML (.xlsx) workbooks with styled headers,
 * IDR currency formatting, auto-width columns, freeze panes, auto-filters,
 * and strict inline string encoding (preventing CSV delimiter & formula injection issues).
 */

(function (globalScope) {
  const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function encodeUtf8(str) {
    const text = String(str == null ? '' : str);
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(text);
    }
    const utf8 = unescape(encodeURIComponent(text));
    const arr = new Uint8Array(utf8.length);
    for (let i = 0; i < utf8.length; i++) {
      arr[i] = utf8.charCodeAt(i);
    }
    return arr;
  }

  function sanitizeXmlText(val) {
    return String(val == null ? '' : val)
      // Remove invalid XML 1.0 control chars while keeping \t, \n, \r
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colIndexToLetter(colIdx) {
    let n = colIdx + 1;
    let res = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      res = String.fromCharCode(65 + rem) + res;
      n = Math.floor((n - 1) / 26);
    }
    return res;
  }

  function sanitizeSheetName(name, usedNames) {
    let clean = String(name || 'Sheet')
      .replace(/[:\\/?*\[\]]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^'+|'+$/g, '');
    if (!clean) clean = 'Sheet';
    if (clean.length > 31) clean = clean.slice(0, 31).trim();

    let candidate = clean;
    let counter = 2;
    while (usedNames.has(candidate.toLowerCase())) {
      const suffix = ` (${counter++})`;
      candidate = clean.slice(0, Math.max(1, 31 - suffix.length)).trim() + suffix;
    }
    usedNames.add(candidate.toLowerCase());
    return candidate;
  }

  function getDosDateTime(dateObj = new Date()) {
    const yr = Math.max(1980, dateObj.getFullYear());
    const mo = dateObj.getMonth() + 1;
    const dy = dateObj.getDate();
    const hr = dateObj.getHours();
    const mn = dateObj.getMinutes();
    const sc = Math.floor(dateObj.getSeconds() / 2);
    const dosTime = ((hr & 0x1F) << 11) | ((mn & 0x3F) << 5) | (sc & 0x1F);
    const dosDate = (((yr - 1980) & 0x7F) << 9) | ((mo & 0x0F) << 5) | (dy & 0x1F);
    return { dosTime, dosDate };
  }

  function buildZipBytes(entries) {
    const nowDt = getDosDateTime(new Date());
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    entries.forEach(entry => {
      const nameBytes = encodeUtf8(entry.name);
      const dataBytes = entry.data instanceof Uint8Array ? entry.data : encodeUtf8(entry.data);
      const sumCrc = crc32(dataBytes);
      const size = dataBytes.length;

      // Local file header (30 bytes + name)
      const lh = new ArrayBuffer(30);
      const lhv = new DataView(lh);
      lhv.setUint32(0, 0x04034B50, true);
      lhv.setUint16(4, 20, true);        // version needed 2.0
      lhv.setUint16(6, 0x0800, true);    // UTF-8 filename flag
      lhv.setUint16(8, 0, true);         // STORE
      lhv.setUint16(10, nowDt.dosTime, true);
      lhv.setUint16(12, nowDt.dosDate, true);
      lhv.setUint32(14, sumCrc, true);
      lhv.setUint32(18, size, true);
      lhv.setUint32(22, size, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);

      localParts.push(new Uint8Array(lh), nameBytes, dataBytes);

      // Central directory header (46 bytes + name)
      const cd = new ArrayBuffer(46);
      const cdv = new DataView(cd);
      cdv.setUint32(0, 0x02014B50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);    // UTF-8 filename flag
      cdv.setUint16(10, 0, true);        // STORE
      cdv.setUint16(12, nowDt.dosTime, true);
      cdv.setUint16(14, nowDt.dosDate, true);
      cdv.setUint32(16, sumCrc, true);
      cdv.setUint32(20, size, true);
      cdv.setUint32(24, size, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint16(30, 0, true);
      cdv.setUint16(32, 0, true);
      cdv.setUint16(34, 0, true);
      cdv.setUint16(36, 0, true);
      cdv.setUint32(38, 0, true);
      cdv.setUint32(42, offset, true);

      centralParts.push(new Uint8Array(cd), nameBytes);
      offset += 30 + nameBytes.length + size;
    });

    let centralSize = 0;
    centralParts.forEach(p => { centralSize += p.length; });

    // End of central directory (22 bytes)
    const eocd = new ArrayBuffer(22);
    const eocdv = new DataView(eocd);
    eocdv.setUint32(0, 0x06054B50, true);
    eocdv.setUint16(4, 0, true);
    eocdv.setUint16(6, 0, true);
    eocdv.setUint16(8, entries.length, true);
    eocdv.setUint16(10, entries.length, true);
    eocdv.setUint32(12, centralSize, true);
    eocdv.setUint32(16, offset, true);
    eocdv.setUint16(20, 0, true);

    const totalLen = offset + centralSize + 22;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    localParts.forEach(p => { out.set(p, pos); pos += p.length; });
    centralParts.forEach(p => { out.set(p, pos); pos += p.length; });
    out.set(new Uint8Array(eocd), pos);
    return out;
  }

  function buildStylesXml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0"/>
  </numFmts>
  <fonts count="7">
    <font><sz val="11"/><color rgb="FF1E293B"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF06152D"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF475569"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF06152D"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF065F46"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF991B1B"/><name val="Calibri"/></font>
  </fonts>
  <fills count="7">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0D2850"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE0F2FE"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD1FAE5"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="thin"><color rgb="FF0D2850"/></top>
      <bottom style="double"><color rgb="FF0D2850"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="17">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="4" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="1" fontId="4" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="1" fontId="0" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
  <dxfs count="0"/>
  <tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>
</styleSheet>`;
  }

  // Style IDs matching cellXfs above
  const STYLES = {
    DEFAULT: 0,
    TITLE: 1,
    SUBTITLE: 2,
    HEADER: 3,
    TEXT_LEFT: 4,
    TEXT_CENTER: 5,
    CURRENCY: 6,
    INT: 7,
    STATUS_GOOD: 8,
    STATUS_BAD: 9,
    TOTAL_LABEL: 10,
    TOTAL_CURRENCY: 11,
    TOTAL_INT: 12,
    TEXT_LEFT_ZEBRA: 13,
    TEXT_CENTER_ZEBRA: 14,
    CURRENCY_ZEBRA: 15,
    INT_ZEBRA: 16
  };

  function resolveBodyCellStyle(colDef, val, isZebra) {
    const type = (colDef && colDef.type) || 'text';
    if (type === 'status') {
      const upper = String(val || '').trim().toUpperCase();
      if (upper === 'LUNAS' || upper === 'AKTIF' || upper === 'HADIR') {
        return STYLES.STATUS_GOOD;
      }
      if (upper === 'BELUM BAYAR' || upper === 'NONAKTIF' || upper === 'TIDAK HADIR' || upper === 'ALPA') {
        return STYLES.STATUS_BAD;
      }
      return isZebra ? STYLES.TEXT_CENTER_ZEBRA : STYLES.TEXT_CENTER;
    }
    if (type === 'currency') {
      return isZebra ? STYLES.CURRENCY_ZEBRA : STYLES.CURRENCY;
    }
    if (type === 'int') {
      return isZebra ? STYLES.INT_ZEBRA : STYLES.INT;
    }
    if (colDef && colDef.align === 'center') {
      return isZebra ? STYLES.TEXT_CENTER_ZEBRA : STYLES.TEXT_CENTER;
    }
    return isZebra ? STYLES.TEXT_LEFT_ZEBRA : STYLES.TEXT_LEFT;
  }

  function renderCellXml(cellRef, val, styleId, isNumeric, formula) {
    if (formula) {
      const cached = (typeof val === 'number' && Number.isFinite(val)) ? `<v>${val}</v>` : '';
      return `<c r="${cellRef}" s="${styleId}"><f>${sanitizeXmlText(formula)}</f>${cached}</c>`;
    }
    if (isNumeric) {
      const num = Number(val);
      if (Number.isFinite(num)) {
        return `<c r="${cellRef}" s="${styleId}"><v>${num}</v></c>`;
      }
    }
    const str = String(val == null ? '' : val);
    return `<c r="${cellRef}" t="inlineStr" s="${styleId}"><is><t xml:space="preserve">${sanitizeXmlText(str)}</t></is></c>`;
  }

  /**
   * Build worksheet XML for a table sheet.
   * sheetSpec: {
   *   name: string,
   *   title: string,
   *   subtitle?: string,
   *   columns: Array<{ header: string, type?: 'text'|'currency'|'int'|'status', align?: 'left'|'center', width?: number, sumTotal?: boolean }>,
   *   rows: Array<Array<string|number>>,
   *   totalLabelCol?: number
   * }
   */
  function buildWorksheetXml(sheetSpec, options = {}) {
    const cols = Array.isArray(sheetSpec.columns) ? sheetSpec.columns : [];
    const dataRows = Array.isArray(sheetSpec.rows) ? sheetSpec.rows : [];
    const colCount = Math.max(1, cols.length);
    const lastColLetter = colIndexToLetter(colCount - 1);
    const tabSelectedAttr = options.tabSelected ? ' tabSelected="1"' : '';

    const colWidths = cols.map(c => Math.max(8, String((c && c.header) || '').length + 4));
    const xmlRows = [];
    let rowIdx = 1;

    // Row 1: Title Banner
    const titleRowNum = rowIdx++;
    xmlRows.push(
      `<row r="${titleRowNum}" ht="26" customHeight="1">${renderCellXml(`A${titleRowNum}`, sheetSpec.title || sheetSpec.name || 'Laporan Aqua Spartan', STYLES.TITLE, false)}</row>`
    );

    // Row 2: Subtitle / timestamp
    const subRowNum = rowIdx++;
    const subText = sheetSpec.subtitle || `Dicetak pada ${new Date().toLocaleString('id-ID')}`;
    xmlRows.push(
      `<row r="${subRowNum}" ht="19" customHeight="1">${renderCellXml(`A${subRowNum}`, subText, STYLES.SUBTITLE, false)}</row>`
    );

    // Row 3: Header Row
    const headerRowNum = rowIdx++;
    const headerCells = cols.map((c, ci) => {
      const ref = `${colIndexToLetter(ci)}${headerRowNum}`;
      return renderCellXml(ref, (c && c.header) || `Kolom ${ci + 1}`, STYLES.HEADER, false);
    }).join('');
    xmlRows.push(`<row r="${headerRowNum}" ht="24" customHeight="1">${headerCells}</row>`);

    const firstDataRowNum = rowIdx;
    const colSums = cols.map(() => 0);

    // Data Rows
    dataRows.forEach((rVals, rIdx) => {
      const rNum = rowIdx++;
      const isZebra = rIdx % 2 === 1;
      const cells = cols.map((cDef, ci) => {
        const rawVal = Array.isArray(rVals) ? rVals[ci] : undefined;
        const type = (cDef && cDef.type) || 'text';
        const isNum = (type === 'currency' || type === 'int') && rawVal !== '' && rawVal !== null && rawVal !== undefined && Number.isFinite(Number(rawVal));
        if (isNum) {
          colSums[ci] += Number(rawVal);
        }
        const dispText = isNum
          ? (type === 'currency' ? `Rp ${Number(rawVal).toLocaleString('id-ID')}` : String(rawVal))
          : String(rawVal == null ? '' : rawVal);
        colWidths[ci] = Math.min(48, Math.max(colWidths[ci], dispText.length + 3));

        const ref = `${colIndexToLetter(ci)}${rNum}`;
        const styleId = resolveBodyCellStyle(cDef, rawVal, isZebra);
        return renderCellXml(ref, isNum ? Number(rawVal) : rawVal, styleId, isNum);
      }).join('');
      xmlRows.push(`<row r="${rNum}" ht="20" customHeight="1">${cells}</row>`);
    });

    const lastDataRowNum = rowIdx - 1;
    let totalRowNum = 0;

    // Optional Total / Summary Row if any column has sumTotal: true and dataRows.length > 0
    const hasTotals = dataRows.length > 0 && cols.some(c => c && c.sumTotal);
    if (hasTotals) {
      totalRowNum = rowIdx++;
      const labelCol = Number.isInteger(sheetSpec.totalLabelCol) ? sheetSpec.totalLabelCol : 0;
      const totalCells = cols.map((cDef, ci) => {
        const ref = `${colIndexToLetter(ci)}${totalRowNum}`;
        const colLetter = colIndexToLetter(ci);
        if (cDef && cDef.sumTotal) {
          const formula = `SUM(${colLetter}${firstDataRowNum}:${colLetter}${lastDataRowNum})`;
          const styleId = cDef.type === 'currency' ? STYLES.TOTAL_CURRENCY : STYLES.TOTAL_INT;
          const sumText = cDef.type === 'currency' ? `Rp ${colSums[ci].toLocaleString('id-ID')}` : String(colSums[ci]);
          colWidths[ci] = Math.min(48, Math.max(colWidths[ci], sumText.length + 4));
          return renderCellXml(ref, colSums[ci], styleId, true, formula);
        }
        if (ci === labelCol) {
          return renderCellXml(ref, `TOTAL (${dataRows.length} Baris)`, STYLES.TOTAL_LABEL, false);
        }
        return renderCellXml(ref, '', STYLES.TOTAL_LABEL, false);
      }).join('');
      xmlRows.push(`<row r="${totalRowNum}" ht="22" customHeight="1">${totalCells}</row>`);
    }

    const lastSheetRow = totalRowNum || Math.max(headerRowNum, lastDataRowNum);
    const colsXml = cols.map((cDef, ci) => {
      const w = (cDef && Number(cDef.width)) ? Number(cDef.width) : colWidths[ci];
      return `<col min="${ci + 1}" max="${ci + 1}" width="${Math.max(8, Math.min(50, w))}" customWidth="1"/>`;
    }).join('');

    const autoFilterRange = `A${headerRowNum}:${lastColLetter}${Math.max(headerRowNum, lastDataRowNum)}`;
    const mergesXml = colCount > 1
      ? `<mergeCells count="2"><mergeCell ref="A${titleRowNum}:${lastColLetter}${titleRowNum}"/><mergeCell ref="A${subRowNum}:${lastColLetter}${subRowNum}"/></mergeCells>`
      : '';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:${lastColLetter}${lastSheetRow}"/>
  <sheetViews>
    <sheetView${tabSelectedAttr} workbookViewId="0">
      <pane ySplit="${headerRowNum}" topLeftCell="A${headerRowNum + 1}" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${xmlRows.join('')}</sheetData>
  <autoFilter ref="${autoFilterRange}"/>
  ${mergesXml}
  <pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
</worksheet>`;
  }

  function buildXlsxBytes(sheets) {
    const sheetList = Array.isArray(sheets) && sheets.length > 0 ? sheets : [];
    if (sheetList.length === 0) {
      throw new Error('Minimal harus ada 1 sheet untuk membuat file Excel.');
    }

    const usedNames = new Set();
    const prepared = sheetList.map((s, idx) => ({
      id: idx + 1,
      name: sanitizeSheetName(s.name || `Sheet ${idx + 1}`, usedNames),
      xml: buildWorksheetXml(s, { tabSelected: idx === 0 })
    }));

    const sheetOverrides = prepared.map(s =>
      `  <Override PartName="/xl/worksheets/sheet${s.id}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    ).join('\n');

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheetOverrides}
</Types>`;

    const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const wbSheetTags = prepared.map(s =>
      `    <sheet name="${sanitizeXmlText(s.name)}" sheetId="${s.id}" r:id="rId${s.id}"/>`
    ).join('\n');

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <bookViews>
    <workbookView xWindow="0" yWindow="0" windowWidth="22000" windowHeight="14000"/>
  </bookViews>
  <sheets>
${wbSheetTags}
  </sheets>
  <calcPr calcId="191029" fullCalcOnLoad="1"/>
</workbook>`;

    const wbRelsTags = prepared.map(s =>
      `  <Relationship Id="rId${s.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${s.id}.xml"/>`
    ).join('\n');

    const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${wbRelsTags}
  <Relationship Id="rId${prepared.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    const zipEntries = [
      { name: '[Content_Types].xml', data: contentTypesXml },
      { name: '_rels/.rels', data: rootRelsXml },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
      { name: 'xl/styles.xml', data: buildStylesXml() }
    ];

    prepared.forEach(s => {
      zipEntries.push({
        name: `xl/worksheets/sheet${s.id}.xml`,
        data: s.xml
      });
    });

    return buildZipBytes(zipEntries);
  }

  function downloadWorkbookXlsx(sheets, filename) {
    const cleanName = String(filename || 'Laporan_Aqua_Spartan.xlsx').replace(/\.csv$/i, '.xlsx');
    const finalName = cleanName.toLowerCase().endsWith('.xlsx') ? cleanName : `${cleanName}.xlsx`;
    const xlsxBytes = buildXlsxBytes(sheets);

    if (typeof Blob !== 'undefined' && typeof document !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([xlsxBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', finalName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => {
        try { URL.revokeObjectURL(url); } catch (e) {}
      }, 2000);
    }
    return xlsxBytes;
  }

  globalScope.buildWorkbookXlsxBytes = buildXlsxBytes;
  globalScope.downloadWorkbookXlsx = downloadWorkbookXlsx;
  globalScope._excelExportInternals = {
    crc32,
    colIndexToLetter,
    sanitizeSheetName,
    sanitizeXmlText,
    buildStylesXml,
    buildWorksheetXml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      buildWorkbookXlsxBytes: buildXlsxBytes,
      downloadWorkbookXlsx,
      crc32,
      colIndexToLetter,
      sanitizeSheetName,
      sanitizeXmlText,
      buildStylesXml,
      buildWorksheetXml
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
