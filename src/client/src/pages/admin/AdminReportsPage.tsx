import { useState, useMemo } from "react"
import { Link } from "react-router-dom"
import {
  ArrowLeft,
  FileBarChart,
  Download,
  FileText,
  Filter,
  Search,
  Film,
  Tv,
  CalendarClock,
  Plus,
  Edit2,
  Trash2,
  Calendar,
  User,
  CreditCard,
  UserPlus,
  Key,
  Shield,
  XCircle,
  RotateCcw,
} from "lucide-react"
import { useAdmin } from "@/contexts/AdminContext"
import type { AuditAction, AuditEntry, AuthAuditAction, AuthAuditEntryMapped, SubscriptionAuditAction, SubscriptionAuditEntryMapped } from "@/contexts/AdminContext"
import { jsPDF } from "jspdf"

// ─── Tab types ────────────────────────────────────────────────────────────────

type ReportTab = "catalogo" | "auth" | "suscripciones"

// ─── Action metadata ──────────────────────────────────────────────────────────

const ACTION_META: Record<
  AuditAction,
  { label: string; icon: React.ElementType; color: string }
> = {
  CREAR_PELICULA:   { label: "Crear pelicula",   icon: Plus,         color: "text-green-600 bg-green-500/10" },
  EDITAR_PELICULA:  { label: "Editar pelicula",   icon: Edit2,        color: "text-primary bg-primary/10" },
  ELIMINAR_PELICULA:{ label: "Eliminar pelicula", icon: Trash2,       color: "text-destructive bg-destructive/10" },
  CREAR_SERIE:      { label: "Crear serie",       icon: Plus,         color: "text-green-600 bg-green-500/10" },
  EDITAR_SERIE:     { label: "Editar serie",      icon: Edit2,        color: "text-primary bg-primary/10" },
  ELIMINAR_SERIE:   { label: "Eliminar serie",    icon: Trash2,       color: "text-destructive bg-destructive/10" },
  PROGRAMAR_ESTRENO:{ label: "Programar estreno", icon: CalendarClock,color: "text-chart-3 bg-chart-3/10" },
  EDITAR_ESTRENO:   { label: "Editar estreno",    icon: Edit2,        color: "text-primary bg-primary/10" },
  ELIMINAR_ESTRENO: { label: "Eliminar estreno",  icon: Trash2,       color: "text-destructive bg-destructive/10" },
}

const AUTH_ACTION_META: Record<
  AuthAuditAction,
  { label: string; icon: React.ElementType; color: string }
> = {
  REGISTRO_USUARIO:     { label: "Registro usuario",     icon: UserPlus,  color: "text-green-600 bg-green-500/10" },
  CAMBIO_CREDENCIALES:  { label: "Cambio credenciales",  icon: Key,       color: "text-primary bg-primary/10" },
  CAMBIO_ROL:           { label: "Cambio de rol",        icon: Shield,    color: "text-chart-3 bg-chart-3/10" },
  SESION:               { label: "Sesion",               icon: User,      color: "text-muted-foreground bg-muted" },
  PERFIL:               { label: "Perfil",               icon: User,      color: "text-muted-foreground bg-muted" },
}

const SUBSCRIPTION_ACTION_META: Record<
  SubscriptionAuditAction,
  { label: string; icon: React.ElementType; color: string }
> = {
  CREATE:      { label: "Crear suscripcion",  icon: Plus,      color: "text-green-600 bg-green-500/10" },
  CHANGE_PLAN: { label: "Cambio de plan",     icon: Edit2,     color: "text-primary bg-primary/10" },
  CANCEL:      { label: "Cancelar",           icon: XCircle,   color: "text-destructive bg-destructive/10" },
  EXPIRE:      { label: "Expirar",            icon: XCircle,   color: "text-orange-600 bg-orange-500/10" },
  REACTIVATE:  { label: "Reactivar",          icon: RotateCcw, color: "text-green-600 bg-green-500/10" },
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString("es-GT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
}

function formatDateShort(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

// ─── CSV export ──────────────────────────────────────────────────────────────

function exportCSV(entries: AuditEntry[]) {
  const headers = [
    "ID",
    "Fecha/Hora",
    "Accion",
    "Tabla afectada",
    "Entidad ID",
    "Titulo",
    "Usuario",
    "Estado anterior",
    "Estado nuevo",
    "Detalles",
  ]
  const rows = entries.map((e) => [
    e.id,
    formatDate(e.timestamp),
    ACTION_META[e.action].label,
    e.tableAffected,
    e.entityId,
    e.entityTitle,
    e.user,
    e.previousState ?? "",
    e.newState ?? "",
    e.details ?? "",
  ])

  const csvContent = [headers, ...rows]
    .map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
    )
    .join("\n")

  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `reporte-auditoria-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

// ─── PDF export ──────────────────────────────────────────────────────────────

interface PdfColumn<T> {
  header: string
  width: number
  isAction?: boolean
  monospace?: boolean
  cell: (entry: T) => string
}

interface PdfExportConfig<T> {
  entries: T[]
  columns: PdfColumn<T>[]
  getActionLabel: (entry: T) => string
  summaryCards: { value: number; label: string }[]
  filenamePrefix: string
}

function renderAuditPdf<T>(config: PdfExportConfig<T>) {
  const { entries, columns, getActionLabel, summaryCards, filenamePrefix } = config

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  })

  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()

  const margin = 12
  const contentW = pageW - margin * 2
  const bottomLimit = pageH - 18

  const headers = columns.map((c) => c.header)
  const colWidths = columns.map((c) => c.width)

  const colors = {
    bg: [19, 16, 29] as [number, number, number],
    panel: [31, 27, 44] as [number, number, number],
    panel2: [38, 33, 54] as [number, number, number],
    row1: [34, 30, 48] as [number, number, number],
    row2: [29, 25, 42] as [number, number, number],
    border: [58, 50, 78] as [number, number, number],
    accent: [185, 161, 224] as [number, number, number],
    text: [238, 236, 247] as [number, number, number],
    muted: [165, 156, 180] as [number, number, number],
    green: [22, 120, 74] as [number, number, number],
    red: [138, 54, 61] as [number, number, number],
    purple: [91, 72, 124] as [number, number, number],
    cyan: [49, 115, 117] as [number, number, number],
  }

  const setFill = (rgb: [number, number, number]) => {
    doc.setFillColor(rgb[0], rgb[1], rgb[2])
  }

  const setText = (rgb: [number, number, number]) => {
    doc.setTextColor(rgb[0], rgb[1], rgb[2])
  }

const cleanText = (value: unknown) => {
  return String(value ?? "")
    .replace(/[–—]/g, "-")
    .replace(/→/g, "->")
    .replace(/\s+/g, " ")
    .trim()
}

  const getActionStyle = (action: string) => {
    const a = action.toLowerCase()

    if (a.includes("create") || a.includes("crear") || a.includes("registro") || a.includes("reactiv")) {
      return {
        bg: colors.green,
        fg: [180, 255, 210] as [number, number, number],
      }
    }

    if (a.includes("delete") || a.includes("eliminar") || a.includes("cancel") || a.includes("expirar")) {
      return {
        bg: colors.red,
        fg: [255, 190, 190] as [number, number, number],
      }
    }

    if (a.includes("schedule") || a.includes("programar") || a.includes("estreno")) {
      return {
        bg: colors.cyan,
        fg: [185, 245, 245] as [number, number, number],
      }
    }

    return {
      bg: colors.purple,
      fg: [225, 210, 255] as [number, number, number],
    }
  }

  const truncateToWidth = (text: string, maxWidth: number) => {
    let output = cleanText(text)

    if (doc.getTextWidth(output) <= maxWidth) return output

    while (output.length > 0 && doc.getTextWidth(output + "...") > maxWidth) {
      output = output.slice(0, -1)
    }

    return output + "..."
  }

  const drawBase = () => {
    setFill(colors.bg)
    doc.rect(0, 0, pageW, pageH, "F")

    setFill(colors.panel)
    doc.roundedRect(margin, 10, contentW, pageH - 22, 4, 4, "F")
  }

  const drawMainHeader = () => {
    const x = margin + 7
    const y = 17
    const w = contentW - 14
    const h = 25

    setFill(colors.panel2)
    doc.roundedRect(x, y, w, h, 3, 3, "F")

    setFill(colors.accent)
    doc.roundedRect(x, y, 2.5, h, 1, 1, "F")

    doc.setFont("helvetica", "bold")
    doc.setFontSize(15)
    setText(colors.text)
    doc.text("Reportes y Auditoria", x + 7, y + 10)

    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    setText(colors.muted)
    doc.text("Log transaccional de todas las acciones administrativas", x + 7, y + 16)

    doc.setFontSize(8)
    doc.text(
      `Generado: ${formatDate(new Date().toISOString())}`,
      x + w - 6,
      y + 10,
      { align: "right" }
    )

    doc.text(
      `Total registros: ${entries.length}`,
      x + w - 6,
      y + 16,
      { align: "right" }
    )

    return y + h + 7
  }

  const drawSummaryCards = (startY: number) => {
    const gap = 5
    const cardW = (contentW - 14 - gap * 2) / 3
    const cardH = 18
    const x0 = margin + 7

    summaryCards.forEach((card, i) => {
      const x = x0 + i * (cardW + gap)

      setFill(colors.panel2)
      doc.roundedRect(x, startY, cardW, cardH, 3, 3, "F")

      doc.setDrawColor(colors.border[0], colors.border[1], colors.border[2])
      doc.roundedRect(x, startY, cardW, cardH, 3, 3, "S")

      doc.setFont("helvetica", "bold")
      doc.setFontSize(13)
      setText(colors.text)
      doc.text(String(card.value), x + 5, startY + 8)

      doc.setFont("helvetica", "normal")
      doc.setFontSize(7.5)
      setText(colors.muted)
      doc.text(card.label, x + 5, startY + 14)
    })

    return startY + cardH + 9
  }

  const drawCompactHeader = () => {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(10)
    setText(colors.text)
    doc.text("QuetxalTV Admin - Reporte de Auditoria", margin + 7, 22)

    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    setText(colors.muted)
    doc.text(`Continuacion del reporte - ${entries.length} registros`, margin + 7, 27)

    return 34
  }

  const drawTableHeader = (startY: number) => {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    setText(colors.muted)
    doc.text(`${entries.length} registros exportados`, margin + 7, startY)

    const tableY = startY + 4
    const headerH = 9

    setFill(colors.panel2)
    doc.roundedRect(margin + 7, tableY, contentW - 14, headerH, 2, 2, "F")

    doc.setDrawColor(colors.border[0], colors.border[1], colors.border[2])
    doc.roundedRect(margin + 7, tableY, contentW - 14, headerH, 2, 2, "S")

    let x = margin + 7

    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.2)
    setText(colors.muted)

    headers.forEach((header, i) => {
      doc.text(header.toUpperCase(), x + 2, tableY + 5.8)
      x += colWidths[i]
    })

    return tableY + headerH
  }

  const drawFooter = () => {
    const totalPages = (doc.internal as unknown as {
      getNumberOfPages: () => number
    }).getNumberOfPages()

    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i)

      doc.setFont("helvetica", "normal")
      doc.setFontSize(7)
      setText(colors.muted)

      doc.text("QuetxalTV Admin - Confidencial", margin + 7, pageH - 8)

      doc.text(`Pagina ${i} de ${totalPages}`, pageW - margin - 7, pageH - 8, {
        align: "right",
      })
    }
  }

  const drawRow = (
    entry: T,
    rowIndex: number,
    startY: number,
    rowH: number,
    wrapped: string[][]
  ) => {
    const rowX = margin + 7
    const rowW = contentW - 14

    setFill(rowIndex % 2 === 0 ? colors.row1 : colors.row2)
    doc.rect(rowX, startY, rowW, rowH, "F")

    doc.setDrawColor(colors.border[0], colors.border[1], colors.border[2])
    doc.line(rowX, startY + rowH, rowX + rowW, startY + rowH)

    let x = rowX

    wrapped.forEach((lines, i) => {
      const column = columns[i]
      const cellW = colWidths[i]

      if (column.isAction) {
        const label = getActionLabel(entry)
        const style = getActionStyle(label)
        const pillText = truncateToWidth(label, cellW - 10)

        doc.setFont("helvetica", "bold")
        doc.setFontSize(6.5)

        const pillW = Math.min(cellW - 5, doc.getTextWidth(pillText) + 8)
        const pillH = 5.5

        setFill(style.bg)
        doc.roundedRect(x + 2, startY + 3, pillW, pillH, 2.7, 2.7, "F")

        setText(style.fg)
        doc.text(pillText, x + 6, startY + 7)

        x += cellW
        return
      }

      doc.setFont(column.monospace ? "courier" : "helvetica", "normal")
      doc.setFontSize(column.monospace ? 6.8 : 7.2)
      setText(column.monospace ? colors.muted : colors.text)

      const maxLines = Math.floor((rowH - 4) / 3.7)

      lines.slice(0, maxLines).forEach((line, lineIndex) => {
        doc.text(line, x + 2, startY + 6 + lineIndex * 3.7)
      })

      x += cellW
    })
  }

  const prepareWrappedRow = (entry: T) => {
    return columns.map((column, i) => {
      if (column.isAction) return [getActionLabel(entry)]

      return doc.splitTextToSize(cleanText(column.cell(entry)) || "-", colWidths[i] - 4)
    })
  }

  // Primera pagina
  drawBase()

  let y = drawMainHeader()
  y = drawSummaryCards(y)
  y = drawTableHeader(y)

  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.2)

  entries.forEach((entry, index) => {
    const wrapped = prepareWrappedRow(entry)

    const maxLines = Math.max(...wrapped.map((lines) => lines.length))
    const rowH = Math.max(9, maxLines * 3.7 + 5)

    if (y + rowH > bottomLimit) {
      doc.addPage()
      drawBase()
      y = drawCompactHeader()
      y = drawTableHeader(y)
    }

    drawRow(entry, index, y, rowH, wrapped)
    y += rowH
  })

  if (entries.length === 0) {
    setFill(colors.row1)
    doc.rect(margin + 7, y, contentW - 14, 16, "F")

    doc.setFont("helvetica", "normal")
    doc.setFontSize(8)
    setText(colors.muted)
    doc.text("No hay registros para exportar.", margin + 12, y + 9)
  }

  drawFooter()

  doc.save(`${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.pdf`)
}

function exportPDF(entries: AuditEntry[]) {
  const totalTitles = new Set(entries.map((e) => e.entityTitle).filter(Boolean)).size
  const totalPremieres = entries.filter((e) => (ACTION_META[e.action]?.label ?? "").toLowerCase().includes("estreno")).length

  renderAuditPdf<AuditEntry>({
    entries,
    getActionLabel: (e) => ACTION_META?.[e.action]?.label ?? e.action,
    summaryCards: [
      { value: totalTitles, label: "Titulos relacionados" },
      { value: totalPremieres, label: "Estrenos programados" },
      { value: entries.length, label: "Acciones registradas" },
    ],
    filenamePrefix: "reporte-auditoria",
    columns: [
      { header: "ID", width: 18, monospace: true, cell: (e) => e.id.slice(-8) },
      { header: "Fecha / Hora", width: 38, monospace: true, cell: (e) => formatDateShort(e.timestamp) },
      { header: "Accion", width: 36, isAction: true, cell: (e) => ACTION_META?.[e.action]?.label ?? e.action },
      { header: "Tabla", width: 28, cell: (e) => e.tableAffected },
      { header: "Titulo", width: 48, cell: (e) => e.entityTitle },
      { header: "Usuario", width: 40, cell: (e) => e.user },
      { header: "Anterior", width: 30, cell: (e) => e.previousState ?? "-" },
      { header: "Nuevo", width: 35, cell: (e) => e.newState ?? "-" },
    ],
  })
}

function exportAuthPDF(entries: AuthAuditEntryMapped[]) {
  const totalUsuarios = new Set(entries.map((e) => e.usuarioId).filter(Boolean)).size
  const totalRegistros = entries.filter((e) => e.action === "REGISTRO_USUARIO").length

  renderAuditPdf<AuthAuditEntryMapped>({
    entries,
    getActionLabel: (e) => AUTH_ACTION_META[e.action]?.label ?? e.action,
    summaryCards: [
      { value: totalUsuarios, label: "Usuarios unicos" },
      { value: totalRegistros, label: "Registros nuevos" },
      { value: entries.length, label: "Acciones registradas" },
    ],
    filenamePrefix: "reporte-auditoria-auth",
    columns: [
      { header: "ID", width: 18, monospace: true, cell: (e) => e.id.slice(-8) },
      { header: "Fecha / Hora", width: 38, monospace: true, cell: (e) => formatDateShort(e.timestamp) },
      { header: "Accion", width: 36, isAction: true, cell: (e) => AUTH_ACTION_META[e.action]?.label ?? e.action },
      { header: "Usuario ID", width: 40, monospace: true, cell: (e) => e.usuarioId },
      { header: "Usuario", width: 45, cell: (e) => e.usuarioNombre },
      { header: "Detalle", width: 96, cell: (e) => e.detalle },
    ],
  })
}

function exportSubscriptionPDF(entries: SubscriptionAuditEntryMapped[]) {
  const totalUsuarios = new Set(entries.map((e) => e.usuarioId).filter(Boolean)).size
  const totalCambiosPlan = entries.filter((e) => e.action === "CHANGE_PLAN").length

  renderAuditPdf<SubscriptionAuditEntryMapped>({
    entries,
    getActionLabel: (e) => SUBSCRIPTION_ACTION_META[e.action]?.label ?? e.action,
    summaryCards: [
      { value: totalUsuarios, label: "Usuarios unicos" },
      { value: totalCambiosPlan, label: "Cambios de plan" },
      { value: entries.length, label: "Acciones registradas" },
    ],
    filenamePrefix: "reporte-auditoria-suscripciones",
    columns: [
      { header: "ID", width: 18, monospace: true, cell: (e) => e.id.slice(-8) },
      { header: "Fecha / Hora", width: 36, monospace: true, cell: (e) => formatDateShort(e.timestamp) },
      { header: "Accion", width: 34, isAction: true, cell: (e) => SUBSCRIPTION_ACTION_META[e.action]?.label ?? e.action },
      { header: "Suscripcion ID", width: 30, monospace: true, cell: (e) => e.subscriptionId.slice(-8) },
      { header: "Usuario", width: 40, cell: (e) => e.usuarioNombre },
      { header: "Anterior", width: 30, cell: (e) => e.estadoAnterior || "-" },
      { header: "Nuevo", width: 30, cell: (e) => e.estadoNuevo || "-" },
      { header: "Detalle", width: 55, cell: (e) => e.detalle },
    ],
  })
}

// ─── Filter sidebar types ────────────────────────────────────────────────────

const ACTION_GROUPS = [
  { label: "Peliculas", icon: Film, actions: ["CREAR_PELICULA", "EDITAR_PELICULA", "ELIMINAR_PELICULA"] },
  { label: "Series",    icon: Tv,   actions: ["CREAR_SERIE",    "EDITAR_SERIE",    "ELIMINAR_SERIE"] },
  { label: "Estrenos",  icon: CalendarClock, actions: ["PROGRAMAR_ESTRENO", "EDITAR_ESTRENO", "ELIMINAR_ESTRENO"] },
] as const

const AUTH_ACTION_GROUPS = [
  { label: "Usuarios", icon: User, actions: ["REGISTRO_USUARIO", "CAMBIO_CREDENCIALES", "CAMBIO_ROL"] as AuthAuditAction[] },
] as const

const SUBSCRIPTION_ACTION_GROUPS = [
  { label: "Suscripciones", icon: CreditCard, actions: ["CREATE", "CHANGE_PLAN", "CANCEL", "EXPIRE", "REACTIVATE"] as SubscriptionAuditAction[] },
] as const

// ─── Auth CSV export ──────────────────────────────────────────────────────────

function exportAuthCSV(entries: AuthAuditEntryMapped[]) {
  const headers = ["ID", "Fecha/Hora", "Accion", "Usuario ID", "Usuario", "Detalle"]
  const rows = entries.map((e) => [
    e.id, formatDate(e.timestamp), AUTH_ACTION_META[e.action]?.label ?? e.action,
    e.usuarioId, e.usuarioNombre, e.detalle,
  ])
  const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n")
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `reporte-auditoria-auth-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

// ─── Subscription CSV export ──────────────────────────────────────────────────

function exportSubscriptionCSV(entries: SubscriptionAuditEntryMapped[]) {
  const headers = ["ID", "Fecha/Hora", "Accion", "Suscripcion ID", "Usuario", "Estado anterior", "Estado nuevo", "Detalle"]
  const rows = entries.map((e) => [
    e.id, formatDate(e.timestamp), SUBSCRIPTION_ACTION_META[e.action]?.label ?? e.action,
    e.subscriptionId, e.usuarioNombre, e.estadoAnterior, e.estadoNuevo, e.detalle,
  ])
  const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n")
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `reporte-auditoria-suscripciones-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function AdminReportsPage() {
  const { auditLog, authAuditLog, subscriptionAuditLog, movies, scheduledPremieres } = useAdmin()

  const [activeTab, setActiveTab] = useState<ReportTab>("catalogo")
  const [search, setSearch] = useState("")
  const [actionFilter, setActionFilter] = useState<string>("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const filtered = useMemo(() => {
    if (activeTab !== "catalogo") return []
    return auditLog.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false
      if (search) {
        const q = search.toLowerCase()
        if (
          !e.entityTitle.toLowerCase().includes(q) &&
          !e.user.toLowerCase().includes(q) &&
          !e.tableAffected.toLowerCase().includes(q) &&
          !(e.previousState ?? "").toLowerCase().includes(q) &&
          !(e.newState ?? "").toLowerCase().includes(q) &&
          !ACTION_META[e.action].label.toLowerCase().includes(q)
        )
          return false
      }
      if (dateFrom && new Date(e.timestamp) < new Date(dateFrom)) return false
      if (dateTo) {
        const end = new Date(dateTo); end.setHours(23, 59, 59, 999)
        if (new Date(e.timestamp) > end) return false
      }
      return true
    })
  }, [auditLog, actionFilter, search, dateFrom, dateTo, activeTab])

  const filteredAuth = useMemo(() => {
    if (activeTab !== "auth") return []
    return authAuditLog.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false
      if (search) {
        const q = search.toLowerCase()
        if (!e.usuarioNombre.toLowerCase().includes(q) && !e.detalle.toLowerCase().includes(q) && !e.usuarioId.toLowerCase().includes(q) && !(AUTH_ACTION_META[e.action]?.label ?? "").toLowerCase().includes(q))
          return false
      }
      if (dateFrom && new Date(e.timestamp) < new Date(dateFrom)) return false
      if (dateTo) { const end = new Date(dateTo); end.setHours(23, 59, 59, 999); if (new Date(e.timestamp) > end) return false }
      return true
    })
  }, [authAuditLog, actionFilter, search, dateFrom, dateTo, activeTab])

  const filteredSubscription = useMemo(() => {
    if (activeTab !== "suscripciones") return []
    return subscriptionAuditLog.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false
      if (search) {
        const q = search.toLowerCase()
        if (!e.usuarioNombre.toLowerCase().includes(q) && !e.estadoAnterior.toLowerCase().includes(q) && !e.estadoNuevo.toLowerCase().includes(q) && !e.detalle.toLowerCase().includes(q) && !(SUBSCRIPTION_ACTION_META[e.action]?.label ?? "").toLowerCase().includes(q))
          return false
      }
      if (dateFrom && new Date(e.timestamp) < new Date(dateFrom)) return false
      if (dateTo) { const end = new Date(dateTo); end.setHours(23, 59, 59, 999); if (new Date(e.timestamp) > end) return false }
      return true
    })
  }, [subscriptionAuditLog, actionFilter, search, dateFrom, dateTo, activeTab])

  const totalContent = movies.length
  const totalScheduled = scheduledPremieres.filter((p) => p.status === "scheduled").length
  const totalActions = auditLog.length

  const handleTabChange = (tab: ReportTab) => {
    setActiveTab(tab)
    setSearch("")
    setActionFilter("all")
    setDateFrom("")
    setDateTo("")
  }

  const handleExportCSV = () => {
    if (activeTab === "catalogo") exportCSV(filtered)
    else if (activeTab === "auth") exportAuthCSV(filteredAuth)
    else exportSubscriptionCSV(filteredSubscription)
  }

  const handleExportPDF = () => {
    if (activeTab === "catalogo") exportPDF(filtered)
    else if (activeTab === "auth") exportAuthPDF(filteredAuth)
    else exportSubscriptionPDF(filteredSubscription)
  }

  const currentFilterGroups = activeTab === "auth" ? AUTH_ACTION_GROUPS : activeTab === "suscripciones" ? SUBSCRIPTION_ACTION_GROUPS : ACTION_GROUPS
  const currentActionMeta = activeTab === "auth" ? AUTH_ACTION_META : activeTab === "suscripciones" ? SUBSCRIPTION_ACTION_META : ACTION_META
  const currentFiltered = activeTab === "auth" ? filteredAuth : activeTab === "suscripciones" ? filteredSubscription : filtered

  const TABS: { key: ReportTab; label: string; icon: React.ElementType; count: number }[] = [
    { key: "catalogo", label: "Catalogo", icon: Film, count: auditLog.length },
    { key: "auth", label: "Auth", icon: User, count: authAuditLog.length },
    { key: "suscripciones", label: "Suscripciones", icon: CreditCard, count: subscriptionAuditLog.length },
  ]

  return (
    <div className="space-y-6">
      <Link to="/admin" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        Volver al panel
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <FileBarChart className="h-5 w-5 text-primary" />
            Reportes y Auditoria
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Log transaccional de todas las acciones administrativas</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={handleExportCSV} className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted">
            <Download className="h-4 w-4 text-muted-foreground" />
            Descargar CSV
          </button>
          <button onClick={handleExportPDF} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90">
            <FileText className="h-4 w-4" />
            Descargar PDF
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-xl border border-border bg-card p-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
              activeTab === tab.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
            <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${activeTab === tab.key ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Summary KPIs */}
      {activeTab === "catalogo" && (
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-2xl font-bold text-foreground">{totalContent}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Titulos en catalogo</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-2xl font-bold text-foreground">{totalScheduled}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Estrenos programados</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-2xl font-bold text-foreground">{totalActions}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Acciones registradas</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">

        {/* Filter panel */}
        <aside className="shrink-0 w-full lg:w-56 space-y-4 rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            Filtros
          </div>

          {/* Date range */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-foreground">Rango de fechas</p>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Action type filter */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-foreground">Tipo de accion</p>
            <button
              onClick={() => setActionFilter("all")}
              className={`w-full rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                actionFilter === "all"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              Todas las acciones
            </button>
              {currentFilterGroups.map((group) => (
                <div key={group.label} className="pt-1">
                  <p className="mb-1 flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    <group.icon className="h-3 w-3" />
                    {group.label}
                  </p>
                  {group.actions.map((action) => {
                    const meta = currentActionMeta[action as keyof typeof currentActionMeta] as { label: string; icon: React.ElementType; color: string }
                    if (!meta) return null
                    return (
                      <button
                        key={action}
                        onClick={() => setActionFilter(action)}
                        className={`w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                          actionFilter === action
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {meta.label}
                      </button>
                    )
                  })}
                </div>
              ))}
          </div>

          {(actionFilter !== "all" || dateFrom || dateTo) && (
            <button
              onClick={() => { setActionFilter("all"); setDateFrom(""); setDateTo("") }}
              className="w-full rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted"
            >
              Limpiar filtros
            </button>
          )}
        </aside>

        {/* Log table */}
        <div className="flex-1 min-w-0 space-y-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por titulo, usuario, tabla, estado o accion..."
              className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <p className="text-xs text-muted-foreground">
            {currentFiltered.length} registro{currentFiltered.length !== 1 ? "s" : ""} encontrado{currentFiltered.length !== 1 ? "s" : ""}
          </p>

          {/* Table */}
          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            {/* Desktop headers */}
            <div className={`hidden gap-4 border-b border-border bg-muted/40 px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground md:grid ${
              activeTab === "catalogo"
                ? "min-w-[1120px] grid-cols-[130px_170px_120px_minmax(0,1.15fr)_minmax(0,0.9fr)_120px_120px]"
                : activeTab === "auth"
                  ? "min-w-[800px] grid-cols-[130px_170px_minmax(0,1.2fr)_minmax(0,2fr)]"
                  : "min-w-[1000px] grid-cols-[130px_150px_minmax(0,1fr)_100px_100px_minmax(0,1.5fr)]"
            }`}>
              <div>Fecha / Hora</div>
              <div>Accion</div>
              {activeTab === "catalogo" && <div>Tabla afectada</div>}
              <div>{activeTab === "catalogo" ? "Titulo" : "Usuario"}</div>
              {activeTab !== "auth" && activeTab !== "catalogo" && <></>}
              {activeTab === "catalogo" && <div>Usuario</div>}
              {activeTab === "suscripciones" && <div>Estado anterior</div>}
              <div>{activeTab === "catalogo" ? "Estado anterior" : activeTab === "suscripciones" ? "Estado nuevo" : "Detalle"}</div>
              {activeTab === "catalogo" && <div>Estado nuevo</div>}
            </div>

            {currentFiltered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <FileBarChart className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-foreground">Sin registros</p>
                <p className="text-xs text-muted-foreground">
                  No hay entradas que coincidan con los filtros aplicados
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {activeTab === "catalogo" && filtered.map((entry) => {
                  const meta = ACTION_META[entry.action]
                  const Icon = meta.icon
                  return (
                    <div key={entry.id} className="flex min-w-[1120px] flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-muted/20 md:grid md:grid-cols-[130px_170px_120px_minmax(0,1.15fr)_minmax(0,0.9fr)_120px_120px] md:items-center md:gap-4">
                      <div className="flex items-center gap-2 md:block">
                        <p className="text-xs font-mono text-foreground">{new Date(entry.timestamp).toLocaleDateString("es-GT", { day: "2-digit", month: "2-digit", year: "numeric" })}</p>
                        <p className="text-xs font-mono text-muted-foreground">{new Date(entry.timestamp).toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</p>
                      </div>
                      <div>
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta.color}`}>
                          <Icon className="h-3 w-3" />{meta.label}
                        </span>
                      </div>
                      <p className="min-w-0 truncate text-xs font-medium text-muted-foreground">{entry.tableAffected}</p>
                      <p className="min-w-0 truncate text-sm font-medium text-foreground">{entry.entityTitle}</p>
                      <p className="min-w-0 truncate text-xs text-muted-foreground">{entry.user}</p>
                      <p className="min-w-0 truncate text-xs text-muted-foreground">{entry.previousState}</p>
                      <p className="min-w-0 truncate text-xs text-muted-foreground">{entry.newState}</p>
                    </div>
                  )
                })}
                {activeTab === "auth" && filteredAuth.map((entry) => {
                  const meta = AUTH_ACTION_META[entry.action]
                  const Icon = meta?.icon ?? User
                  return (
                    <div key={entry.id} className="flex min-w-[800px] flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-muted/20 md:grid md:grid-cols-[130px_170px_minmax(0,1.2fr)_minmax(0,2fr)] md:items-center md:gap-4">
                      <div className="flex items-center gap-2 md:block">
                        <p className="text-xs font-mono text-foreground">{new Date(entry.timestamp).toLocaleDateString("es-GT", { day: "2-digit", month: "2-digit", year: "numeric" })}</p>
                        <p className="text-xs font-mono text-muted-foreground">{new Date(entry.timestamp).toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</p>
                      </div>
                      <div>
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta?.color ?? "text-muted-foreground bg-muted"}`}>
                          <Icon className="h-3 w-3" />{meta?.label ?? entry.action}
                        </span>
                      </div>
                      <p className="min-w-0 truncate text-sm font-medium text-foreground">{entry.usuarioNombre}</p>
                      <p className="min-w-0 truncate text-xs text-muted-foreground">{entry.detalle}</p>
                    </div>
                  )
                })}
                {activeTab === "suscripciones" && filteredSubscription.map((entry) => {
                  const meta = SUBSCRIPTION_ACTION_META[entry.action]
                  const Icon = meta?.icon ?? CreditCard
                  return (
                    <div key={entry.id} className="flex min-w-[1000px] flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-muted/20 md:grid md:grid-cols-[130px_150px_minmax(0,1fr)_100px_100px_minmax(0,1.5fr)] md:items-center md:gap-4">
                      <div className="flex items-center gap-2 md:block">
                        <p className="text-xs font-mono text-foreground">{new Date(entry.timestamp).toLocaleDateString("es-GT", { day: "2-digit", month: "2-digit", year: "numeric" })}</p>
                        <p className="text-xs font-mono text-muted-foreground">{new Date(entry.timestamp).toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</p>
                      </div>
                      <div>
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta?.color ?? "text-muted-foreground bg-muted"}`}>
                          <Icon className="h-3 w-3" />{meta?.label ?? entry.action}
                        </span>
                      </div>
                      <p className="min-w-0 truncate text-sm font-medium text-foreground">{entry.usuarioNombre}</p>
                      <p className="min-w-0 truncate text-xs text-muted-foreground">{entry.estadoAnterior}</p>
                      <p className="min-w-0 truncate text-xs text-muted-foreground">{entry.estadoNuevo}</p>
                      <p className="min-w-0 truncate text-xs text-muted-foreground">{entry.detalle}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
