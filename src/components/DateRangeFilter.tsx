import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import {
  MAX_DATE_RANGE_DAYS,
  addDays,
  isDateRangeOverMaxDays,
} from "../utils/dateRange";

type DateRangeFilterProps = {
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onApply: () => void;
  applyDisabled?: boolean;
  loading?: boolean;
  maxDays?: number;
};

export function DateRangeFilter({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onApply,
  applyDisabled = false,
  loading = false,
  maxDays = MAX_DATE_RANGE_DAYS,
}: DateRangeFilterProps) {
  const dateRangeInvalid = Boolean(startDate && endDate && startDate > endDate);
  const dateRangeTooLong = Boolean(
    startDate && endDate && isDateRangeOverMaxDays(startDate, endDate, maxDays),
  );
  const dateFilterBlocked = dateRangeInvalid || dateRangeTooLong;
  const maxEndForStart = startDate ? addDays(startDate, maxDays - 1) : undefined;
  const minStartForEnd = endDate ? addDays(endDate, -(maxDays - 1)) : undefined;

  return (
    <Stack direction="row" alignItems="center" gap={1.5} flexWrap="wrap">
      <TextField
        type="date"
        size="small"
        value={startDate}
        onChange={(e) => {
          const next = e.target.value;
          onStartDateChange(next);
          if (!next || !endDate) return;
          if (endDate < next) onEndDateChange(next);
          else if (isDateRangeOverMaxDays(next, endDate, maxDays)) {
            onEndDateChange(addDays(next, maxDays - 1));
          }
        }}
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: {
            max: endDate || undefined,
            min: minStartForEnd,
          },
        }}
        label="From"
        sx={{ minWidth: 150 }}
        error={dateFilterBlocked}
        helperText={dateRangeTooLong ? `Max ${maxDays} days` : undefined}
      />
      <TextField
        type="date"
        size="small"
        value={endDate}
        onChange={(e) => {
          const next = e.target.value;
          onEndDateChange(next);
          if (!next || !startDate) return;
          if (next < startDate) onStartDateChange(next);
          else if (isDateRangeOverMaxDays(startDate, next, maxDays)) {
            onStartDateChange(addDays(next, -(maxDays - 1)));
          }
        }}
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: {
            min: startDate || undefined,
            max: maxEndForStart,
          },
        }}
        label="To"
        sx={{ minWidth: 150 }}
        error={dateFilterBlocked}
      />
      <Button
        variant="outlined"
        onClick={onApply}
        disabled={
          applyDisabled ||
          dateFilterBlocked ||
          loading ||
          !startDate ||
          !endDate
        }
      >
        Apply
      </Button>
    </Stack>
  );
}

export function isDateRangeBlocked(
  startDate: string,
  endDate: string,
  maxDays = MAX_DATE_RANGE_DAYS,
): boolean {
  if (!startDate || !endDate) return true;
  if (startDate > endDate) return true;
  return isDateRangeOverMaxDays(startDate, endDate, maxDays);
}
