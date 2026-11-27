import { IconButton, Stack, Typography } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";

export default function RowActionsCell({
  isAdmin,
  editTestId,
  deleteTestId,
  onEdit,
  onDelete,
}) {
  return (
    <Stack direction="row" spacing={1} justifyContent="flex-end">
      {isAdmin ? (
        <>
          <IconButton
            color="primary"
            size="small"
            data-testid={editTestId}
            onClick={onEdit}
            sx={{
              "&:hover": {
                backgroundColor: "rgba(102, 126, 234, 0.1)",
              },
            }}
          >
            <EditIcon />
          </IconButton>
          <IconButton
            color="error"
            size="small"
            data-testid={deleteTestId}
            onClick={onDelete}
            sx={{
              "&:hover": {
                backgroundColor: "rgba(211, 47, 47, 0.1)",
              },
            }}
          >
            <DeleteIcon />
          </IconButton>
        </>
      ) : (
        <Typography variant="body2" color="text.secondary">
          Solo lectura
        </Typography>
      )}
    </Stack>
  );
}
