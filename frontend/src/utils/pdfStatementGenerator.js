import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const FONT_NAME = 'GoOnStayArial';
let cachedFonts = null;
let cachedLogoDataUrl = null;

/**
 * Convert an ArrayBuffer to a base64 string for jsPDF VFS registration.
 */
const arrayBufferToBase64 = (buffer) => {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
};

/**
 * Lazy-load and cache Arial TTF fonts (contains U+20B9 Rupee glyph)
 * and GoOnStay logo so the initial app bundle stays lightweight.
 */
const loadPdfAssets = async () => {
  if (!cachedFonts) {
    try {
      const [regularRes, boldRes] = await Promise.all([
        fetch('/fonts/arial.ttf'),
        fetch('/fonts/arialbd.ttf'),
      ]);
      if (regularRes.ok && boldRes.ok) {
        const [regBuf, boldBuf] = await Promise.all([
          regularRes.arrayBuffer(),
          boldRes.arrayBuffer(),
        ]);
        cachedFonts = {
          regular: arrayBufferToBase64(regBuf),
          bold: arrayBufferToBase64(boldBuf),
        };
      }
    } catch (err) {
      console.warn('PDF custom font load fallback:', err);
    }
  }

  if (cachedLogoDataUrl === null) {
    try {
      const logoRes = await fetch('/logo.png');
      if (logoRes.ok) {
        const blob = await logoRes.blob();
        cachedLogoDataUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(blob);
        });
      } else {
        cachedLogoDataUrl = '';
      }
    } catch {
      cachedLogoDataUrl = '';
    }
  }

  return { fonts: cachedFonts, logoDataUrl: cachedLogoDataUrl };
};

const registerFont = (doc, fonts) => {
  if (fonts?.regular && fonts?.bold) {
    doc.addFileToVFS('arial.ttf', fonts.regular);
    doc.addFont('arial.ttf', FONT_NAME, 'normal');
    doc.addFont('arial.ttf', FONT_NAME, 'italic');
    doc.addFileToVFS('arialbd.ttf', fonts.bold);
    doc.addFont('arialbd.ttf', FONT_NAME, 'bold');
    doc.setFont(FONT_NAME, 'normal');
    return FONT_NAME;
  }
  doc.setFont('helvetica', 'normal');
  return 'helvetica';
};

const formatCurrency = (amount, hasRupeeGlyph = true) => {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  const formatted = safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return hasRupeeGlyph ? `₹${formatted}` : `Rs. ${formatted}`;
};

const formatDateShort = (value) => {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatDateTime = (value) => {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toLocaleString('en-IN');
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const drawReportHeader = (doc, fontFamily, logoDataUrl, { reportTitle, referenceLabel, generatedAt }) => {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Top header band
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 26, 'F');

  // Sky-blue accent stripe
  doc.setFillColor(2, 132, 199); // sky-600
  doc.rect(0, 26, pageWidth, 1.5, 'F');

  // Logo + Brand Name
  let textStartX = 12;
  if (logoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(10, 4.5, 17, 17, 2.5, 2.5, 'F');
      doc.addImage(logoDataUrl, 'PNG', 11.5, 6, 14, 14);
      textStartX = 31;
    } catch {
      textStartX = 12;
    }
  }

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('GoOnStay', textStartX, 12.5);

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(186, 230, 253); // sky-200
  doc.text('Hotel Partner Portal • Official Financial & Operations Statement', textStartX, 18.5);

  // Right-aligned report title and timestamp
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text(reportTitle, pageWidth - 12, 11.5, { align: 'right' });

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`${referenceLabel}  |  Generated: ${formatDateTime(generatedAt)}`, pageWidth - 12, 18.5, { align: 'right' });

  return 34;
};

const drawMetadataBoxes = (doc, fontFamily, startY, leftTitle, leftLines, rightTitle, rightLines) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const gap = 6;
  const boxWidth = (pageWidth - 20 - gap) / 2;
  const lineHeight = 5;
  const maxLines = Math.max(leftLines.length, rightLines.length);
  const boxHeight = 11 + maxLines * lineHeight + 3;

  // Left card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(10, startY, boxWidth, boxHeight, 2, 2, 'FD');

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(2, 132, 199);
  doc.text(leftTitle, 14, startY + 6.5);

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  leftLines.forEach((line, idx) => {
    doc.text(String(line), 14, startY + 12 + idx * lineHeight, { maxWidth: boxWidth - 8 });
  });

  // Right card
  const rightX = 10 + boxWidth + gap;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(rightX, startY, boxWidth, boxHeight, 2, 2, 'FD');

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(2, 132, 199);
  doc.text(rightTitle, rightX + 4, startY + 6.5);

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  rightLines.forEach((line, idx) => {
    doc.text(String(line), rightX + 4, startY + 12 + idx * lineHeight, { maxWidth: boxWidth - 8 });
  });

  return startY + boxHeight + 5;
};

const drawKpiCardsRow = (doc, fontFamily, startY, cards) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const gap = 3.5;
  const totalWidth = pageWidth - 20;
  const cardWidth = (totalWidth - gap * (cards.length - 1)) / cards.length;
  const cardHeight = 18;

  cards.forEach((card, idx) => {
    const x = 10 + idx * (cardWidth + gap);
    doc.setFillColor(...(card.bg || [240, 249, 255]));
    doc.setDrawColor(...(card.border || [186, 230, 253]));
    doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, 'FD');

    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(card.label.toUpperCase(), x + 3, startY + 5.8, { maxWidth: cardWidth - 6 });

    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...(card.valueColor || [15, 23, 42]));
    doc.text(String(card.value), x + 3, startY + 13.5, { maxWidth: cardWidth - 6 });
  });

  return startY + cardHeight + 6;
};

const addPageFooters = (doc, fontFamily, generatedAt) => {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const stamp = formatDateTime(generatedAt);

  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(10, pageHeight - 12, pageWidth - 10, pageHeight - 12);

    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `GoOnStay Hotel Partner Portal  •  Authorized Financial Statement  •  Generated ${stamp}`,
      10,
      pageHeight - 7
    );
    doc.setFont(fontFamily, 'bold');
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 10, pageHeight - 7, { align: 'right' });
  }
};

/**
 * Trigger a browser file download from a jsPDF instance or raw Blob.
 */
export const triggerPdfBlobDownload = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};

/**
 * Generate GoOnStay_Settlement_Statement.pdf from live backend settlement & payout records.
 */
export const generateSettlementStatementPdf = async ({
  statementData = {},
  settlements = [],
  summary = {},
  hotels = [],
  owner = {},
  payoutAccount = null,
  filterLabel = 'All Settlements',
  fromDate = '',
  toDate = '',
  settlementId = null,
  filename = 'GoOnStay_Settlement_Statement.pdf',
}) => {
  const { fonts, logoDataUrl } = await loadPdfAssets();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const fontFamily = registerFont(doc, fonts);
  const hasRupee = fontFamily === FONT_NAME;
  const generatedAt = statementData?.generated_at || new Date().toISOString();

  const isFilteredSubset = Boolean(settlementId || fromDate || toDate || (filterLabel && filterLabel !== 'All Settlements'));

  // Combine transactions cleanly: prefer settlements ledger list (includes PAID + all statuses),
  // fallback to statement endpoint arrays only when an unfiltered ledger wasn't already supplied.
  let txList = Array.isArray(settlements) && (settlements.length > 0 || (isFilteredSubset && !settlementId))
    ? settlements
    : [
        ...(statementData?.eligible_earnings || []),
        ...(statementData?.on_hold_earnings || []),
        ...(statementData?.disputed_earnings || []),
      ];

  if (settlementId) {
    txList = txList.filter((item) => String(item.id) === String(settlementId));
  }

  // Apply optional date range filter if supplied
  if (fromDate || toDate) {
    const startTs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const endTs = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;
    txList = txList.filter((item) => {
      const refDate = item.created_at || item.settled_at || item.check_in;
      if (!refDate) return false;
      const ts = new Date(refDate).getTime();
      if (Number.isNaN(ts)) return false;
      if (startTs !== null && ts < startTs) return false;
      if (endTs !== null && ts > endTs) return false;
      return true;
    });
  }

  // Determine owner & hotel display info
  const hostInfo = statementData?.host || {};
  const ownerName =
    hostInfo.name ||
    `${owner?.first_name || ''} ${owner?.last_name || ''}`.trim() ||
    owner?.username ||
    'Hotel Partner';
  const ownerEmail = hostInfo.email || owner?.email || 'N/A';
  const ownerPhone = owner?.phone_number || owner?.phone || 'N/A';
  const payoutDest =
    payoutAccount?.destination_summary ||
    hostInfo.payout_destination ||
    'Not Registered';
  const hotelNames =
    hotels.length > 0
      ? hotels.map((h) => h.name).filter(Boolean).join(', ')
      : [...new Set(txList.map((t) => t.hotel_name).filter(Boolean))].join(', ') || 'All Owner Properties';

  // Compute period string from selected dates or earliest/latest transaction dates
  let periodStr = 'All Recorded Transactions';
  if (fromDate || toDate) {
    periodStr = `${fromDate ? formatDateShort(fromDate) : 'Start'} to ${toDate ? formatDateShort(toDate) : 'Present'}`;
  } else if (txList.length > 0) {
    const timestamps = txList
      .map((t) => new Date(t.created_at || t.check_in).getTime())
      .filter((ts) => !Number.isNaN(ts));
    if (timestamps.length > 0) {
      periodStr = `${formatDateShort(Math.min(...timestamps))} to ${formatDateShort(Math.max(...timestamps))}`;
    }
  }

  // Authoritative backend financial totals (when unfiltered & full statement, use exact backend summary)
  const stmtSummary = statementData?.financial_summary || {};

  const calcFromRows = (rows) => {
    return rows.reduce(
      (acc, r) => {
        const gross = parseFloat(r.gross_amount || 0) || 0;
        const fee = parseFloat(r.platform_fee || 0) || 0;
        const refund = parseFloat(r.refund_amount || 0) || 0;
        const net = parseFloat(r.net_amount || 0) || 0;
        const st = (r.status || '').toUpperCase();
        const isCancelled = st === 'REVERSED' || (r.booking_status || '').toUpperCase() === 'CANCELLED';

        acc.gross += isCancelled ? Math.max(0, gross - refund) : gross;
        acc.fee += isCancelled ? 0 : fee;
        acc.refund += refund;
        if (!isCancelled) {
          acc.net += net;
          if (st === 'ON_HOLD') acc.onHold += net;
          else if (st === 'ELIGIBLE') acc.eligible += net;
          else if (st === 'PAID') acc.paid += net;
          else if (st === 'DISPUTED' || r.is_disputed) acc.disputed += net;
        }
        return acc;
      },
      { gross: 0, fee: 0, refund: 0, net: 0, onHold: 0, eligible: 0, paid: 0, disputed: 0 }
    );
  };

  const rowTotals = calcFromRows(txList);

  const totalGross = !isFilteredSubset
    ? parseFloat(summary?.total_gross ?? stmtSummary?.gross_revenue ?? rowTotals.gross) || 0
    : rowTotals.gross;
  const totalFee = !isFilteredSubset
    ? parseFloat(summary?.total_platform_commission ?? stmtSummary?.platform_commission ?? rowTotals.fee) || 0
    : rowTotals.fee;
  const totalNet = !isFilteredSubset
    ? parseFloat(summary?.total_net ?? stmtSummary?.net_payable ?? rowTotals.net) || 0
    : rowTotals.net;
  const fundsOnHold = !isFilteredSubset
    ? parseFloat(summary?.total_on_hold ?? stmtSummary?.funds_on_hold ?? rowTotals.onHold) || 0
    : rowTotals.onHold;
  const fundsEligible = !isFilteredSubset
    ? parseFloat(summary?.total_eligible ?? stmtSummary?.funds_eligible ?? rowTotals.eligible) || 0
    : rowTotals.eligible;
  const fundsPaid = !isFilteredSubset
    ? parseFloat(summary?.total_paid ?? stmtSummary?.funds_paid ?? rowTotals.paid) || 0
    : rowTotals.paid;
  const fundsDisputed = !isFilteredSubset
    ? parseFloat(summary?.total_disputed ?? stmtSummary?.funds_disputed ?? rowTotals.disputed) || 0
    : rowTotals.disputed;

  const pendingSettlements = fundsEligible + fundsOnHold;
  const escrowBalance = fundsOnHold + fundsEligible + fundsDisputed;

  const statementRef = settlementId
    ? `Settlement #${settlementId}`
    : statementData?.statement_id || `STMT-${owner?.id || 'HOST'}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;

  let y = drawReportHeader(doc, fontFamily, logoDataUrl, {
    reportTitle: 'SETTLEMENT & ESCROW STATEMENT',
    referenceLabel: `Statement ID: ${statementRef}`,
    generatedAt,
  });

  y = drawMetadataBoxes(
    doc,
    fontFamily,
    y,
    'HOTEL OWNER & PAYOUT DETAILS',
    [
      `Owner: ${ownerName}  (${ownerEmail})`,
      `Phone: ${ownerPhone}`,
      `Properties: ${hotelNames}`,
      `Payout Account: ${payoutDest}`,
    ],
    'STATEMENT PERIOD & FILTER SCOPE',
    [
      `Statement Period: ${periodStr}`,
      `Filter Applied: ${settlementId ? `Single Settlement #${settlementId}` : filterLabel}`,
      `Transactions Included: ${txList.length}`,
      `Escrow Hold Window: ${summary?.payout_hold_days || 7} Days Post Check-out`,
    ]
  );

  y = drawKpiCardsRow(doc, fontFamily, y, [
    { label: 'Total Booking Amount', value: formatCurrency(totalGross, hasRupee) },
    { label: 'Platform Commission', value: `- ${formatCurrency(totalFee, hasRupee)}`, valueColor: [180, 83, 9], bg: [255, 251, 235], border: [253, 230, 138] },
    { label: 'Net Host Earnings', value: formatCurrency(totalNet, hasRupee), valueColor: [15, 23, 42] },
    { label: 'Pending Settlements', value: formatCurrency(pendingSettlements, hasRupee), valueColor: [2, 132, 199] },
    { label: 'Completed Payouts', value: formatCurrency(fundsPaid, hasRupee), valueColor: [5, 150, 105], bg: [236, 253, 245], border: [167, 243, 208] },
    { label: 'Escrow Balance', value: formatCurrency(escrowBalance, hasRupee), valueColor: [67, 56, 202], bg: [238, 242, 255], border: [199, 210, 254] },
  ]);

  // Section 1: Settlement Transactions Table
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Settlement & Escrow Transaction Details', 10, y + 1);

  const txBody = txList.length > 0
    ? txList.map((item, index) => {
        const settleDate = item.settled_at
          ? formatDateShort(item.settled_at)
          : item.hold_until
            ? `Hold til ${formatDateShort(item.hold_until)}`
            : formatDateShort(item.created_at);
        const stayRange = item.check_in
          ? `${formatDateShort(item.check_in)}\nto ${formatDateShort(item.check_out)}`
          : 'N/A';
        const statusText = item.is_disputed ? 'DISPUTED' : (item.status || 'ON_HOLD');
        return [
          index + 1,
          item.booking_id ? `#${String(item.booking_id).replace(/^#/, '')}` : `#${item.id}`,
          item.hotel_name || 'Hotel Property',
          item.guest_name || 'Guest',
          stayRange,
          formatCurrency(item.gross_amount || 0, hasRupee),
          formatCurrency(item.platform_fee || 0, hasRupee),
          formatCurrency(item.refund_amount || 0, hasRupee),
          formatCurrency(item.net_amount || 0, hasRupee),
          settleDate,
          statusText,
        ];
      })
    : [
        [
          {
            content: 'No settlement transactions found for the selected statement criteria.',
            colSpan: 11,
            styles: { halign: 'center', fontStyle: 'italic', textColor: [100, 116, 139], cellPadding: 8 },
          },
        ],
      ];

  const txFoot = txList.length > 0
    ? [[
        '',
        'TOTAL',
        `${txList.length} Record(s)`,
        '',
        '',
        formatCurrency(rowTotals.gross, hasRupee),
        formatCurrency(rowTotals.fee, hasRupee),
        formatCurrency(rowTotals.refund, hasRupee),
        formatCurrency(rowTotals.net, hasRupee),
        '',
        '',
      ]]
    : undefined;

  autoTable(doc, {
    startY: y + 4,
    margin: { top: 18, bottom: 16, left: 10, right: 10 },
    rowPageBreak: 'avoid',
    showHead: 'everyPage',
    showFoot: 'lastPage',
    head: [[
      '#',
      'Booking ID',
      'Hotel Property',
      'Guest Name',
      'Stay Dates',
      'Gross (INR)',
      'Fee (INR)',
      'Refund (INR)',
      'Net (INR)',
      'Settlement Date',
      'Status',
    ]],
    body: txBody,
    foot: txFoot,
    styles: {
      font: fontFamily,
      fontSize: 7.5,
      cellPadding: 2.3,
      overflow: 'linebreak',
      valign: 'middle',
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 27 },
      2: { cellWidth: 38 },
      3: { cellWidth: 28 },
      4: { cellWidth: 34 },
      5: { cellWidth: 24, halign: 'right' },
      6: { cellWidth: 22, halign: 'right' },
      7: { cellWidth: 22, halign: 'right' },
      8: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
      9: { cellWidth: 28 },
      10: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
    },
  });

  // Section 2: Payout Disbursement History (when present and not single-settlement modal)
  const payoutHistory = Array.isArray(statementData?.payout_history) ? statementData.payout_history : [];
  if (!settlementId && payoutHistory.length > 0) {
    let nextY = (doc.lastAutoTable?.finalY || y + 30) + 8;
    if (nextY > 170) {
      doc.addPage();
      nextY = 18;
    }
    doc.setFont(fontFamily, 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Completed & Scheduled Payout Disbursements', 10, nextY);

    autoTable(doc, {
      startY: nextY + 3,
      margin: { top: 18, bottom: 16, left: 10, right: 10 },
      rowPageBreak: 'avoid',
      showHead: 'everyPage',
      head: [['Payout ID', 'Destination Account', 'Bookings', 'Amount (INR)', 'Bank / Gateway Ref', 'Payout Date', 'Status']],
      body: payoutHistory.map((p) => [
        p.payout_id || `#${p.id}`,
        p.destination_summary || payoutDest,
        p.earnings_count ?? '-',
        formatCurrency(p.amount || 0, hasRupee),
        p.bank_reference || p.provider_payout_id || '-',
        formatDateShort(p.processed_at || p.created_at),
        p.status || 'PROCESSED',
      ]),
      styles: {
        font: fontFamily,
        fontSize: 7.8,
        cellPadding: 2.5,
        overflow: 'linebreak',
        textColor: [30, 41, 59],
      },
      headStyles: {
        fillColor: [2, 132, 199],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: {
        3: { halign: 'right', fontStyle: 'bold' },
        6: { halign: 'center', fontStyle: 'bold' },
      },
    });
  }

  addPageFooters(doc, fontFamily, generatedAt);
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    doc.save(filename);
  }
  return doc;
};

/**
 * Generate GoOnStay_Reservation_Statement.pdf from all matching backend reservation records.
 */
export const generateReservationStatementPdf = async ({
  reservations = [],
  owner = {},
  hotelFilterLabel = 'All Properties',
  statusFilterLabel = 'All Reservations',
  searchQuery = '',
  fromDate = '',
  toDate = '',
  filename = 'GoOnStay_Reservation_Statement.pdf',
}) => {
  const { fonts, logoDataUrl } = await loadPdfAssets();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const fontFamily = registerFont(doc, fonts);
  const hasRupee = fontFamily === FONT_NAME;
  const generatedAt = new Date().toISOString();

  const ownerName =
    `${owner?.first_name || ''} ${owner?.last_name || ''}`.trim() ||
    owner?.username ||
    'Hotel Partner';
  const ownerEmail = owner?.email || 'N/A';
  const ownerPhone = owner?.phone_number || owner?.phone || 'N/A';

  let periodStr = 'All Dates';
  if (fromDate || toDate) {
    periodStr = `${fromDate ? formatDateShort(fromDate) : 'Start'} to ${toDate ? formatDateShort(toDate) : 'Present'}`;
  } else if (reservations.length > 0) {
    const timestamps = reservations
      .map((b) => new Date(b.created_at || b.check_in).getTime())
      .filter((ts) => !Number.isNaN(ts));
    if (timestamps.length > 0) {
      periodStr = `${formatDateShort(Math.min(...timestamps))} to ${formatDateShort(Math.max(...timestamps))}`;
    }
  }

  const totalBookings = reservations.length;
  let totalGuests = 0;
  let totalAmount = 0;
  let confirmedCount = 0;
  let cancelledCount = 0;

  reservations.forEach((b) => {
    totalGuests += Number(b.number_of_guests || 0) || 0;
    totalAmount += parseFloat(b.total_amount || 0) || 0;
    const st = (b.booking_status || b.status || '').toUpperCase();
    const ps = (b.payment_status || '').toUpperCase();
    if (st === 'CANCELLED' || ps === 'REFUNDED' || ps === 'REFUND_PENDING' || ps === 'REFUND_PROCESSING') {
      cancelledCount += 1;
    } else if (['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'COMPLETED'].includes(st)) {
      confirmedCount += 1;
    }
  });

  const filterSummaryParts = [
    `Status: ${statusFilterLabel}`,
    `Hotel: ${hotelFilterLabel}`,
  ];
  if (searchQuery?.trim()) {
    filterSummaryParts.push(`Search: "${searchQuery.trim()}"`);
  }

  const stmtId = `RES-${owner?.id || 'HOST'}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;

  let y = drawReportHeader(doc, fontFamily, logoDataUrl, {
    reportTitle: 'RESERVATION STATEMENT',
    referenceLabel: `Report ID: ${stmtId}`,
    generatedAt,
  });

  y = drawMetadataBoxes(
    doc,
    fontFamily,
    y,
    'HOTEL OWNER & PROPERTY SCOPE',
    [
      `Owner: ${ownerName}  (${ownerEmail})`,
      `Phone: ${ownerPhone}`,
      `Property Filter: ${hotelFilterLabel}`,
    ],
    'STATEMENT PERIOD & APPLIED FILTERS',
    [
      `Date Range: ${periodStr}`,
      filterSummaryParts.join('  •  '),
      `Total Matching Records: ${totalBookings}`,
    ]
  );

  y = drawKpiCardsRow(doc, fontFamily, y, [
    { label: 'Total Reservations', value: `${totalBookings}` },
    { label: 'Confirmed / Completed', value: `${confirmedCount}`, valueColor: [5, 150, 105], bg: [236, 253, 245], border: [167, 243, 208] },
    { label: 'Cancelled / Refunded', value: `${cancelledCount}`, valueColor: [190, 18, 60], bg: [255, 241, 242], border: [254, 205, 211] },
    { label: 'Total Guests', value: `${totalGuests}` },
    { label: 'Total Booking Amount', value: formatCurrency(totalAmount, hasRupee), valueColor: [2, 132, 199] },
  ]);

  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Reservation Records', 10, y + 1);

  const tableBody = reservations.length > 0
    ? reservations.map((b) => [
        b.booking_id ? `#${String(b.booking_id).replace(/^#/, '')}` : `#${b.id}`,
        b.guest_name || b.customer_name || 'Guest',
        b.hotel_details?.name || b.hotel_name || `Hotel #${b.hotel || ''}`,
        b.room_details?.title || b.room_title || b.room_name || `Room #${b.room || ''}`,
        formatDateShort(b.check_in),
        formatDateShort(b.check_out),
        String(b.number_of_guests ?? 1),
        formatCurrency(b.total_amount || 0, hasRupee),
        b.payment_status || 'PENDING',
        b.booking_status || b.status || 'CONFIRMED',
        formatDateShort(b.created_at),
      ])
    : [
        [
          {
            content: 'No reservations found matching the selected filters and date range.',
            colSpan: 11,
            styles: { halign: 'center', fontStyle: 'italic', textColor: [100, 116, 139], cellPadding: 8 },
          },
        ],
      ];

  const tableFoot = reservations.length > 0
    ? [[
        'TOTAL',
        `${totalBookings} Booking(s)`,
        '',
        '',
        '',
        '',
        String(totalGuests),
        formatCurrency(totalAmount, hasRupee),
        '',
        '',
        '',
      ]]
    : undefined;

  autoTable(doc, {
    startY: y + 4,
    margin: { top: 18, bottom: 16, left: 10, right: 10 },
    rowPageBreak: 'avoid',
    showHead: 'everyPage',
    showFoot: 'lastPage',
    head: [[
      'Booking ID',
      'Customer Name',
      'Hotel Name',
      'Room Category',
      'Check-in',
      'Check-out',
      'Guests',
      'Amount (INR)',
      'Payment Status',
      'Booking Status',
      'Booking Date',
    ]],
    body: tableBody,
    foot: tableFoot,
    styles: {
      font: fontFamily,
      fontSize: 7.4,
      cellPadding: 2.2,
      overflow: 'linebreak',
      valign: 'middle',
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.4,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 27, fontStyle: 'bold' },
      1: { cellWidth: 27 },
      2: { cellWidth: 37 },
      3: { cellWidth: 32 },
      4: { cellWidth: 22 },
      5: { cellWidth: 22 },
      6: { cellWidth: 13, halign: 'center' },
      7: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
      8: { cellWidth: 24, halign: 'center' },
      9: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
      10: { cellWidth: 23 },
    },
  });

  addPageFooters(doc, fontFamily, generatedAt);
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    doc.save(filename);
  }
  return doc;
};
