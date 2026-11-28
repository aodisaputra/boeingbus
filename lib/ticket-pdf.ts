import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { prisma } from "@/prisma/prisma";
import { TicketPaymentStatus } from "@/lib/generated/prisma/client";

function fmtCurrency(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(n)
}

function formatDate(date: Date | string | null | undefined) {
  if (!date) return "-";
  return new Date(date).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Makassar",
  });
}

function formatDay(date: Date | string) {
  return new Date(date).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Makassar",
  });
}

function formatTime(date: Date | string) {
  return new Date(date).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Makassar",
  });
}

function safe(value: unknown) {
  return String(value ?? "-").replace(/[^\x20-\x7E\n]/g, " ");
}

function fitText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const value = safe(text);
  if (font.widthOfTextAtSize(value, size) <= maxWidth) return value;
  let result = value;
  while (result.length > 1 && font.widthOfTextAtSize(`${result}...`, size) > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}...`;
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines = 2
) {
  const words = safe(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    if (lines.length === maxLines - 1) break;
  }

  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === 0) return ["-"];

  if (lines.length === maxLines) {
    const used = lines.join(" ");
    if (used.length < safe(text).length) {
      lines[maxLines - 1] = fitText(`${lines[maxLines - 1]}...`, font, size, maxWidth);
    }
  }

  return lines.slice(0, maxLines);
}


export async function generateBookingTicketsPdf(
  bookingId: string,
  ticketId?: string | null
): Promise<{ bytes: Uint8Array; filename: string } | null> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      schedule: {
        include: {
          bus: true,
          departureCity: true,
          arrivalCity: true,
        },
      },
      tickets: {
        include: { passenger: true },
        orderBy: { passengerIndex: "asc" },
      },
    },
  });

  if (!booking) return null;

  const tickets = booking.tickets.filter(
    (ticket) =>
      ticket.paymentStatus === TicketPaymentStatus.PAID &&
      (!ticketId || ticket.id === ticketId)
  );

  if (tickets.length === 0) return null;

  const pdf = await PDFDocument.create();

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // ==========================================
  // BRAND COLORS - BOEINGBUS
  // ==========================================

  const black = rgb(0.07, 0.07, 0.07);
  const charcoal = rgb(0.18, 0.18, 0.18);

  // BoeingBus brand green (#00843D)
  const brandGreen = rgb(0, 0.52, 0.24);
  const darkGreen = rgb(0, 0.38, 0.17);
  const lightGreen = rgb(0.92, 0.96, 0.93);

  const gray = rgb(0.46, 0.48, 0.47);
  const lightGray = rgb(0.95, 0.96, 0.95);
  const border = rgb(0.88, 0.89, 0.88);
  const white = rgb(1, 1, 1);

  // ==========================================
  // PAGE CONFIGURATION
  // ==========================================

  const width = 595;
  const height = 842;
  const margin = 34;
  const contentWidth = width - margin * 2;

  const createdAt = tickets[0]?.createdAt || booking.createdAt;

  let page!: PDFPage;
  let y = 0;
  let rowNumber = 0;

  // ==========================================
  // DRAW TEXT
  // ==========================================

  const drawText = (
    target: PDFPage,
    text: string,
    x: number,
    yPos: number,
    size = 8,
    useBold = false,
    color = charcoal
  ) => {
    target.drawText(safe(String(text)), {
      x,
      y: yPos,
      size,
      font: useBold ? bold : font,
      color,
    });
  };

  // ==========================================
  // DRAW LINE
  // ==========================================

  const drawLine = (
    target: PDFPage,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color = border,
    thickness = 0.5
  ) => {
    target.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      thickness,
      color,
    });
  };

  // ==========================================
  // DRAW BOEINGBUS LOGO
  // ==========================================

  const drawLogo = (
    target: PDFPage,
    x: number,
    yPos: number,
    size = 20
  ) => {
    const boeingWidth = bold.widthOfTextAtSize(
      "Boeing",
      size
    );

    drawText(
      target,
      "Boeing",
      x,
      yPos,
      size,
      true,
      black
    );

    drawText(
      target,
      "Bus",
      x + boeingWidth,
      yPos,
      size,
      true,
      brandGreen
    );
  };

  // ==========================================
  // DRAW FOOTER
  // ==========================================

  const drawFooter = () => {
    drawLine(
      page,
      margin,
      48,
      width - margin,
      48,
      border,
      0.7
    );

    drawText(
      page,
      `Dibuat ${formatDate(createdAt)} WITA`,
      margin,
      34,
      6.5,
      false,
      gray
    );

    drawText(
      page,
      "Simpan dan tunjukkan tiket ini saat verifikasi.",
      width - margin - 150,
      34,
      6.5,
      false,
      gray
    );
  };

  // ==========================================
  // PAGE HEADER
  // ==========================================

  const drawPageHeader = (firstPage: boolean) => {
    // Brand logo
    drawLogo(
      page,
      margin,
      height - 46,
      20
    );

    drawText(
      page,
      "E-TICKET",
      margin,
      height - 63,
      7,
      false,
      gray
    );

    // Kode Booking
    drawText(
      page,
      "KODE BOOKING",
      width - margin - 150,
      height - 42,
      6,
      true,
      gray
    );

    drawText(
      page,
      booking.bookingCode,
      width - margin - 150,
      height - 56,
      10,
      true,
      black
    );

    y = height - 108;

    // ==========================================
    // TRIP SUMMARY
    // ==========================================

    if (firstPage) {
      drawText(
        page,
        "INFORMASI TIKET & PENUMPANG",
        margin,
        y,
        9,
        true,
        black
      );

      // Small green accent
      drawLine(
        page,
        margin,
        y - 5,
        margin + 32,
        y - 5,
        brandGreen,
        1.5
      );

      y -= 14;

      const summaryRows = [
        [
          "RUTE PERJALANAN",
          `${booking.schedule.departureCity.name} -> ${booking.schedule.arrivalCity.name}`,
        ],
        [
          "KEBERANGKATAN",
          `${formatDay(booking.schedule.departureTime)}, ${formatTime(booking.schedule.departureTime)} WITA`,
        ],
        [
          "KEDATANGAN",
          `${formatDay(booking.schedule.arrivalTime)}, ${formatTime(booking.schedule.arrivalTime)} WITA`,
        ],
        [
          "ARMADA",
          booking.schedule.bus.name,
        ],
        [
          "HARGA TIKET",
          `${fmtCurrency(booking.schedule.price)}`,
        ],
        [
          "JUMLAH PENUMPANG",
          `${booking.totalPeople} orang`,
        ],
        [
          "TOTAL PEMBAYARAN",
          `${fmtCurrency(booking.totalPrice)}`,
        ],
      ];

      const labelWidth = 118;
      const rowHeight = 23;

      for (const [label, value] of summaryRows) {
        drawLine(
          page,
          margin,
          y,
          width - margin,
          y,
          border
        );

        drawText(
          page,
          label,
          margin + 9,
          y - 15,
          6.3,
          true,
          gray
        );

        drawText(
          page,
          fitText(
            value,
            font,
            8.5,
            contentWidth - labelWidth - 20
          ),
          margin + labelWidth,
          y - 15,
          8.5,
          false,
          black
        );

        y -= rowHeight;
      }

      // Summary bottom border
      drawLine(
        page,
        margin,
        y,
        width - margin,
        y,
        border
      );

      // Summary left border
      drawLine(
        page,
        margin,
        y + summaryRows.length * rowHeight,
        margin,
        y,
        border
      );

      // Summary right border
      drawLine(
        page,
        width - margin,
        y + summaryRows.length * rowHeight,
        width - margin,
        y,
        border
      );

      y -= 16;
    }
  };

  // ==========================================
  // TABLE COLUMNS
  // ==========================================

  const columns = [
    { label: "NO", x: margin, width: 24 },
    { label: "NAMA PENUMPANG", x: margin + 24, width: 160 },
    { label: "KURSI", x: margin + 184, width: 45 },
    { label: "KODE TIKET", x: margin + 229, width: 120 },
    { label: "STATUS TIKET", x: margin + 349, width: 55 },
    { label: "STATUS PEMBAYARAN", x: margin + 404, width: 50 },
  ];

  // ==========================================
  // TABLE HEADER
  // ==========================================

  const drawTableHeader = () => {
    page.drawRectangle({
      x: margin,
      y: y - 22,
      width: contentWidth,
      height: 22,
      color: lightGray,
    });

    for (const column of columns) {
      drawText(
        page,
        column.label,
        column.x + 5,
        y - 14,
        6,
        true,
        charcoal
      );
    }

    drawLine(
      page,
      margin,
      y - 22,
      width - margin,
      y - 22,
      lightGray,
      0.8
    );

    y -= 22;
  };

  // ==========================================
  // START NEW PAGE
  // ==========================================

  const startPage = (firstPage: boolean) => {
    page = pdf.addPage([width, height]);

    // White page background
    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height,
      color: white,
    });

    drawPageHeader(firstPage);
    drawTableHeader();
  };

  // ==========================================
  // GENERATE TICKET PAGES
  // ==========================================

  startPage(true);

  for (const ticket of tickets) {
    const name =
      ticket.passenger?.name ||
      ticket.passengerName ||
      booking.name;

    const nameLines = wrapText(
      name,
      bold,
      7.8,
      148,
      2
    );

    const rowHeight = Math.max(
      25,
      nameLines.length * 10 + 7
    );

    // Check page space
    if (y - rowHeight < 118) {
      drawFooter();
      startPage(false);
    }

    rowNumber += 1;

    // ------------------------------------------
    // NUMBER
    // ------------------------------------------

    drawText(
      page,
      String(rowNumber),
      margin + 8,
      y - 14,
      7.5,
      false,
      gray
    );

    // ------------------------------------------
    // PASSENGER NAME
    // ------------------------------------------

    nameLines.forEach((line, index) => {
      drawText(
        page,
        line,
        margin + 29,
        y - 13 - index * 9,
        7.8,
        true,
        black
      );
    });

    // ------------------------------------------
    // SEAT
    // ------------------------------------------

    drawText(
      page,
      ticket.seatName || `#${ticket.passengerIndex}`,
      margin + 190,
      y - 14,
      8,
      true,
      brandGreen
    );

    // ------------------------------------------
    // TICKET CODE
    // ------------------------------------------

    drawText(
      page,
      fitText(
        ticket.ticketCode,
        font,
        7,
        108
      ),
      margin + 235,
      y - 14,
      7,
      false,
      charcoal
    );

    // ------------------------------------------
    // TICKET STATUS
    // ------------------------------------------

    drawText(
      page,
      ticket.status,
      margin + 355,
      y - 14,
      7,
      true,
      black
    );

    // ------------------------------------------
    // PAYMENT STATUS
    // ------------------------------------------

    drawText(
      page,
      ticket.paymentStatus,
      margin + 410,
      y - 14,
      6.5,
      true,
      ticket.paymentStatus === TicketPaymentStatus.PAID
        ? brandGreen
        : gray
    );

    // ------------------------------------------
    // ROW BOTTOM BORDER
    // ------------------------------------------

    drawLine(
      page,
      margin,
      y - rowHeight,
      width - margin,
      y - rowHeight,
      border
    );

    // ------------------------------------------
    // VERTICAL COLUMN BORDERS
    // ------------------------------------------

    for (
      let index = 1;
      index < columns.length;
      index += 1
    ) {
      const x = columns[index].x;

      drawLine(
        page,
        x,
        y,
        x,
        y - rowHeight,
        border
      );
    }

    // Left border
    drawLine(
      page,
      margin,
      y,
      margin,
      y - rowHeight,
      border
    );

    // Right border
    drawLine(
      page,
      width - margin,
      y,
      width - margin,
      y - rowHeight,
      border
    );

    y -= rowHeight;
  }

  // ==========================================
  // TRAVEL RULES PAGE SPACE
  // ==========================================

  // Reserve enough room for rules, guide and footer.
  // Start another page if the ticket table takes too much space.

  if (y < 210) {
    drawFooter();
    startPage(false);
  }

  // ==========================================
  // TRAVEL RULES
  // ==========================================

  y -= 32;

  drawText(
    page,
    "ATURAN PERJALANAN",
    margin,
    y,
    9,
    true,
    black
  );

  // Small green accent
  drawLine(
    page,
    margin,
    y - 5,
    margin + 32,
    y - 5,
    brandGreen,
    1.5
  );

  y -= 19;

  const rules = [
    "Tiket hanya berlaku untuk rute, jadwal, armada, dan kursi yang tertera.",
    "Tunjukkan tiket kepada Kernet saat proses verifikasi.",
    "Datang lebih awal dan simpan tiket selama perjalanan.",
    "Perubahan jadwal atau refund wajib koordinasikan kepada operator.",
  ];

  for (const rule of rules) {
    drawText(
      page,
      `- ${rule}`,
      margin,
      y,
      7.5,
      false,
      gray
    );

    y -= 13;
  }

  // ==========================================
  // USER GUIDE
  // ==========================================

  y -= 10;

  drawText(
    page,
    "PANDUAN PENGGUNAAN",
    margin,
    y,
    9,
    true,
    black
  );

  drawLine(
    page,
    margin,
    y - 5,
    margin + 32,
    y - 5,
    brandGreen,
    1.5
  );

  y -= 19;

  const guides = [
    "1. Simpan dokumen ini di perangkat Anda.",
    "2. Datang ke titik keberangkatan sesuai jadwal.",
    "3. Tunjukkan kode tiket atau dokumen ini kepada Kernet.",
    "4. Ikuti arahan Kernet sebelum naik ke armada.",
  ];

  for (const guide of guides) {
    drawText(
      page,
      guide,
      margin,
      y,
      7.5,
      false,
      gray
    );

    y -= 13;
  }

  // ==========================================
  // FINAL FOOTER
  // ==========================================

  drawFooter();

  // ==========================================
  // SAVE PDF
  // ==========================================

  const bytes = await pdf.save();

  return {
    bytes,
    filename: ticketId
      ? `tiket-${tickets[0].ticketCode}.pdf`
      : `tiket-${booking.bookingCode}.pdf`,
  };
}

