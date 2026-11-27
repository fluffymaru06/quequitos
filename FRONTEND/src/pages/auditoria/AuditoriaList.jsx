import { useEffect, useState, useMemo, useCallback } from "react";
import { api } from "../../lib/api";
import {
  Card,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import StyledDataTable from "../../components/StyledDataTable";
import HistoryIcon from "@mui/icons-material/History";
import EventIcon from "@mui/icons-material/Event";

export default function AuditoriaList() {
  const [items, setItems] = useState([]);

  const load = useCallback(async () => {
    const { data } = await api.get("/auditoria");
    setItems(data || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString("es-ES", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Definir las columnas de la tabla
  const columns = useMemo(
    () => [
      {
        accessorKey: "id",
        header: "ID",
        size: 80,
        Cell: ({ row }) => `#${row.original.id}`,
      },
      {
        accessorKey: "accion",
        header: "Acción",
        size: 400,
      },
      {
        accessorKey: "usuario_id",
        header: "Usuario",
        size: 200,
      },
      {
        accessorKey: "fecha_hora",
        header: "Fecha y Hora",
        size: 250,
        Cell: ({ row }) => (
          <Stack direction="row" spacing={1} alignItems="center">
            <EventIcon fontSize="small" color="action" />
            <Typography variant="body2" color="text.secondary">
              {formatDate(row.original.fecha_hora || row.original.fecha)}
            </Typography>
          </Stack>
        ),
      },
    ],
    []
  );

  return (
    <Stack spacing={3}>
      <div className="flex flex-row gap-4">
        <HistoryIcon className="text-primary" sx={{ fontSize: 40 }} />
        <div className="flex flex-col pt-1">
          <Typography variant="h5" color="primary">
            Auditoría
          </Typography>
          <Typography variant="body" className="!pt-1 !mt-0 text-gray-800">
            Historial completo de todas las acciones realizadas en el sistema.
            Rastrea cambios, creaciones y eliminaciones.
          </Typography>
        </div>
      </div>

      {/* Tabla de auditoría */}
      <Card
        sx={{
          boxShadow: "0 4px 20px rgba(0,0,0,0.1)",
          borderRadius: 2,
        }}
      >
        <CardContent className="!p-0">
          <StyledDataTable columns={columns} data={items} />
        </CardContent>
      </Card>
    </Stack>
  );
}
