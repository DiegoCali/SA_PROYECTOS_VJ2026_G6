import { motion, AnimatePresence } from "framer-motion"
import { Trash2, AlertTriangle } from "lucide-react"
import { useState } from "react"

interface DeleteConfirmModalProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title: string
}

export default function DeleteConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  const handleConfirm = async () => {
    if (deleting) return
    setDeleting(true)
    setError("")
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el contenido")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative z-10 w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <h3 className="text-base font-semibold text-foreground">
              Eliminar contenido
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Estas seguro de que deseas eliminar{" "}
              <span className="font-semibold text-foreground">
                &ldquo;{title}&rdquo;
              </span>
              ? Esta accion no se puede deshacer.
            </p>
            <div className="mt-5 flex gap-3">
              <button
                onClick={onClose}
                disabled={deleting}
                className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
              >
                Cancelar
              </button>
              <button
                onClick={() => void handleConfirm()}
                disabled={deleting}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-2.5 text-sm font-semibold text-destructive-foreground transition-colors hover:bg-destructive/90"
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "Eliminando..." : "Eliminar"}
              </button>
            </div>
            {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
