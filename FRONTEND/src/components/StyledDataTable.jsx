import { MaterialReactTable } from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";

const FONT_FAMILY = '"Poppins", "Arial", sans-serif';

export default function StyledDataTable({ columns, data, ...rest }) {
  return (
    <MaterialReactTable
      columns={columns}
      data={data}
      enableColumnResizing={false}
      enablePagination
      enableBottomToolbar
      enableTopToolbar={false}
      enableDensityToggle={false}
      enableFullScreenToggle={false}
      enableGlobalFilter={false}
      enableColumnFilters={false}
      enableHiding={false}
      layoutMode="grid"
      initialState={{
        pagination: {
          pageSize: 10,
          pageIndex: 0,
        },
        density: "comfortable",
      }}
      localization={MRT_Localization_ES}
      muiTablePaperProps={{
        sx: {
          width: "100%",
          maxWidth: "100%",
          boxShadow: "none",
          overflow: "hidden",
          fontFamily: FONT_FAMILY,
          backgroundColor: "#ffffff",
        },
      }}
      muiTableProps={{
        sx: {
          width: "100%",
          minWidth: "100%",
          tableLayout: "auto",
          fontFamily: FONT_FAMILY,
        },
      }}
      muiTableContainerProps={{
        sx: {
          maxHeight: "600px",
          width: "100%",
          overflowX: "auto",
          fontFamily: FONT_FAMILY,
        },
      }}
      muiTableHeadCellProps={{
        sx: {
          backgroundColor: "#CBE3E4",
          fontWeight: 600,
          fontSize: "1rem",
          fontFamily: FONT_FAMILY,
        },
      }}
      muiTableHeadProps={{
        sx: {
          width: "100%",
          fontFamily: FONT_FAMILY,
        },
      }}
      muiTableBodyCellProps={{
        sx: {
          fontFamily: FONT_FAMILY,
        },
      }}
      muiTableBodyProps={{
        sx: {
          fontFamily: FONT_FAMILY,
        },
      }}
      displayColumnDefOptions={{
        "mrt-row-actions": {
          size: 120,
        },
      }}
      muiTableBodyRowProps={{
        sx: {
          "&:nth-of-type(even)": {
            backgroundColor: "rgba(0, 0, 0, 0.02)",
          },
          "&:hover": {
            backgroundColor: "rgba(27, 117, 118, 0.08)",
          },
          transition: "background-color 0.2s ease",
          fontFamily: FONT_FAMILY,
        },
      }}
      {...rest}
    />
  );
}
