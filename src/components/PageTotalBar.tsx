import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { formatRupee } from "../types/expense";

type PageTotalBarProps = {
  label?: string;
  amount: number;
  loading?: boolean;
};

export function PageTotalBar({
  label = "Total",
  amount,
  loading = false,
}: PageTotalBarProps) {
  return (
    <Stack
      direction="row"
      justifyContent="flex-end"
      alignItems="center"
      sx={{ mt: 1.5 }}
    >
      <Typography variant="subtitle1" fontWeight={700}>
        {label}: {loading ? "…" : formatRupee(amount)}
      </Typography>
    </Stack>
  );
}
