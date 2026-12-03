export function RevenueChart({
  data,
  currency,
}: {
  data: { label: string; value: number }[];
  currency: string;
}) {
  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <div className="flex h-44 items-end gap-2">
      {data.map((item) => {
        const height = item.value > 0 ? Math.max(6, (item.value / max) * 100) : 3;
        return (
          <div
            key={item.label}
            className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
          >
            <div className="relative flex w-full flex-1 items-end">
              <div
                className="w-full rounded-t-md bg-primary/75 transition-colors group-hover:bg-primary"
                style={{ height: `${height}%` }}
                title={`${item.label}: ${new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency,
                  maximumFractionDigits: 0,
                }).format(item.value)}`}
              />
            </div>
            <span className="text-[10px] font-medium text-muted-foreground">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
