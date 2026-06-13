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
} from "lucide-react"
import { useAdmin } from "@/contexts/AdminContext"
import type { AuditAction, AuditEntry } from "@/contexts/AdminContext"
import { jsPDF } from "jspdf"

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
  const headers = ["ID", "Fecha/Hora", "Accion", "Entidad ID", "Titulo", "Usuario", "Detalles"]
  const rows = entries.map((e) => [
    e.id,
    formatDate(e.timestamp),
    ACTION_META[e.action].label,
    e.entityId,
    e.entityTitle,
    e.user,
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

function exportPDF(entries: AuditEntry[]) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" })

  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 14
  const colWidths = [18, 42, 40, 60, 50, 52]
  const headers = ["ID", "Fecha/Hora", "Accion", "Titulo", "Usuario", "Detalles"]
  const rowH = 8

  // Title block
  doc.setFillColor(220, 38, 38)
  doc.rect(0, 0, pageW, 16, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(13)
  doc.setTextColor(255, 255, 255)
  doc.text("QuetxalTV — Log de Auditoria", margin, 10.5)
  doc.setFontSize(8)
  doc.setFont("helvetica", "normal")
  doc.text(`Generado: ${formatDate(new Date().toISOString())}  |  Total registros: ${entries.length}`, margin, 14.5)

  // Column headers
  let y = 24
  doc.setFillColor(245, 245, 245)
  doc.rect(margin, y - 5.5, pageW - margin * 2, rowH, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(8)
  doc.setTextColor(80, 80, 80)

  let x = margin
  headers.forEach((h, i) => {
    doc.text(h, x + 2, y)
    x += colWidths[i]
  })

  // Rows
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)

  entries.forEach((entry, idx) => {
    y += rowH
    if (y > pageH - 12) {
      doc.addPage()
      y = 20
      doc.setFillColor(245, 245, 245)
      doc.rect(margin, y - 5.5, pageW - margin * 2, rowH, "F")
      doc.setFont("helvetica", "bold")
      doc.setFontSize(8)
      doc.setTextColor(80, 80, 80)
      x = margin
      headers.forEach((h, i) => {
        doc.text(h, x + 2, y)
        x += colWidths[i]
      })
      doc.setFont("helvetica", "normal")
      doc.setFontSize(7.5)
      y += rowH
    }

    // Alternating row background
    if (idx % 2 === 0) {
      doc.setFillColor(252, 252, 252)
      doc.rect(margin, y - 5.5, pageW - margin * 2, rowH, "F")
    }

    doc.setTextColor(30, 30, 30)
    const cells = [
      entry.id.slice(-6),
      formatDateShort(entry.timestamp),
      ACTION_META[entry.action].label,
      entry.entityTitle,
      entry.user,
      entry.details ?? "",
    ]
    x = margin
    cells.forEach((cell, i) => {
      doc.text(String(cell).slice(0, 30), x + 2, y)
      x += colWidths[i]
    })

    // Row bottom border
    doc.setDrawColor(230, 230, 230)
    doc.line(margin, y + 2, pageW - margin, y + 2)
  })

  // Footer
  const totalPages = (doc.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFontSize(7)
    doc.setTextColor(160, 160, 160)
    doc.text(`Pagina ${i} de ${totalPages}`, pageW - margin, pageH - 6, { align: "right" })
    doc.text("QuetxalTV Admin — Confidencial", margin, pageH - 6)
  }

  doc.save(`reporte-auditoria-${new Date().toISOString().slice(0, 10)}.pdf`)
}

// ─── Filter sidebar types ────────────────────────────────────────────────────

const ACTION_GROUPS = [
  { label: "Peliculas", icon: Film, actions: ["CREAR_PELICULA", "EDITAR_PELICULA", "ELIMINAR_PELICULA"] },
  { label: "Series",    icon: Tv,   actions: ["CREAR_SERIE",    "EDITAR_SERIE",    "ELIMINAR_SERIE"] },
  { label: "Estrenos",  icon: CalendarClock, actions: ["PROGRAMAR_ESTRENO", "EDITAR_ESTRENO", "ELIMINAR_ESTRENO"] },
] as const

// ─── Main component ───────────────────────────────────────────────────────────

export default function AdminReportsPage() {
  const { auditLog, movies, scheduledPremieres } = useAdmin()

  const [search, setSearch] = useState("")
  const [actionFilter, setActionFilter] = useState<AuditAction | "all">("all")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const filtered = useMemo(() => {
    return auditLog.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false
      if (search) {
        const q = search.toLowerCase()
        if (
          !e.entityTitle.toLowerCase().includes(q) &&
          !e.user.toLowerCase().includes(q) &&
          !ACTION_META[e.action].label.toLowerCase().includes(q)
        )
          return false
      }
      if (dateFrom) {
        if (new Date(e.timestamp) < new Date(dateFrom)) return false
      }
      if (dateTo) {
        const end = new Date(dateTo)
        end.setHours(23, 59, 59, 999)
        if (new Date(e.timestamp) > end) return false
      }
      return true
    })
  }, [auditLog, actionFilter, search, dateFrom, dateTo])

  // KPIs
  const totalContent = movies.length
  const totalScheduled = scheduledPremieres.filter((p) => p.status === "scheduled").length
  const totalActions = auditLog.length

  return (
    <div className="space-y-6">
      {/* Back */}
      <Link
        to="/admin"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al panel
      </Link>

      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <FileBarChart className="h-5 w-5 text-primary" />
            Reportes y Auditoria
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Log transaccional de todas las acciones administrativas
          </p>
        </div>
        {/* Export buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => exportCSV(filtered)}
            className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Download className="h-4 w-4 text-muted-foreground" />
            Descargar CSV
          </button>
          <button
            onClick={() => exportPDF(filtered)}
            className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <FileText className="h-4 w-4" />
            Descargar PDF
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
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
            {ACTION_GROUPS.map((group) => (
              <div key={group.label} className="pt-1">
                <p className="mb-1 flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  <group.icon className="h-3 w-3" />
                  {group.label}
                </p>
                {group.actions.map((action) => (
                  <button
                    key={action}
                    onClick={() => setActionFilter(action as AuditAction)}
                    className={`w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                      actionFilter === action
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {ACTION_META[action as AuditAction].label}
                  </button>
                ))}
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
              placeholder="Buscar por titulo, usuario o accion..."
              className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <p className="text-xs text-muted-foreground">
            {filtered.length} registro{filtered.length !== 1 ? "s" : ""} encontrado{filtered.length !== 1 ? "s" : ""}
          </p>

          {/* Table */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {/* Desktop headers */}
            <div className="hidden grid-cols-[140px_180px_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.4fr)] gap-4 border-b border-border bg-muted/40 px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground md:grid">
              <div>Fecha / Hora</div>
              <div>Accion</div>
              <div>Titulo</div>
              <div>Usuario</div>
              <div>Detalles</div>
            </div>

            {filtered.length === 0 ? (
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
                {filtered.map((entry) => {
                  const meta = ACTION_META[entry.action]
                  const Icon = meta.icon
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-muted/20 md:grid md:grid-cols-[140px_180px_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.4fr)] md:items-center md:gap-4"
                    >
                      {/* Timestamp */}
                      <div className="flex items-center gap-2 md:block">
                        <p className="text-xs font-mono text-foreground">
                          {new Date(entry.timestamp).toLocaleDateString("es-GT", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                          })}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground">
                          {new Date(entry.timestamp).toLocaleTimeString("es-GT", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                            hour12: false,
                          })}
                        </p>
                      </div>

                      {/* Action badge */}
                      <div>
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta.color}`}
                        >
                          <Icon className="h-3 w-3" />
                          {meta.label}
                        </span>
                      </div>

                      {/* Title */}
                      <p className="min-w-0 truncate text-sm font-medium text-foreground">
                        {entry.entityTitle}
                      </p>

                      {/* User */}
                      <p className="min-w-0 truncate text-xs text-muted-foreground">{entry.user}</p>

                      {/* Details */}
                      <p className="min-w-0 truncate text-xs text-muted-foreground">
                        {entry.details}
                      </p>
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