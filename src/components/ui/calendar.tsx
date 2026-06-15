"use client";

import * as React from "react";
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";

import { cn } from "@/lib/utils";

export type CalendarMarker = {
  date: Date | string;
  label?: string;
};

export type CalendarProps = {
  month?: Date;
  view?: "month" | "week";
  events?: CalendarMarker[];
  onSelectDate?: (date: Date) => void;
  className?: string;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function dayKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function groupEvents(events: CalendarMarker[]) {
  const grouped = new Map<string, CalendarMarker[]>();
  for (const event of events) {
    const date = toDate(event.date);
    if (Number.isNaN(date.getTime())) continue;
    const key = dayKey(date);
    const items = grouped.get(key) ?? [];
    items.push(event);
    grouped.set(key, items);
  }
  return grouped;
}

function DayCell({
  date,
  inCurrentMonth,
  events,
  onSelectDate,
}: {
  date: Date;
  inCurrentMonth: boolean;
  events: CalendarMarker[];
  onSelectDate?: (date: Date) => void;
}) {
  const dots = events.slice(0, 3);

  return (
    <button
      type="button"
      onClick={() => onSelectDate?.(date)}
      className={cn(
        "min-h-24 rounded-lg border p-2 text-left transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        !inCurrentMonth && "opacity-40"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn("text-sm font-medium", isToday(date) && "rounded-full bg-primary px-2 py-0.5 text-primary-foreground")}>{format(date, "d")}</span>
        {events.length > 0 ? <span className="text-[10px] text-muted-foreground">{events.length}</span> : null}
      </div>
      {dots.length > 0 ? (
        <div className="mt-2 flex items-center gap-1">
          {dots.map((event, index) => (
            <span key={`${dayKey(date)}-${index}-${event.label ?? "event"}`} className="h-2 w-2 rounded-full bg-primary" />
          ))}
          {events.length > 3 ? <span className="text-[10px] text-muted-foreground">+{events.length - 3}</span> : null}
        </div>
      ) : null}
    </button>
  );
}

export function Calendar({ month = new Date(), view = "month", events = [], onSelectDate, className }: CalendarProps) {
  const groupedEvents = React.useMemo(() => groupEvents(events), [events]);
  const visibleDays = React.useMemo(() => {
    if (view === "week") {
      const start = startOfWeek(month, { weekStartsOn: 1 });
      return eachDayOfInterval({ start, end: endOfWeek(month, { weekStartsOn: 1 }) });
    }

    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [month, view]);

  return (
    <div className={cn("rounded-xl border bg-card p-4 text-card-foreground shadow-sm", className)}>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">{format(month, "MMMM yyyy")}</div>
          <div className="text-xs text-muted-foreground">{view === "month" ? "Month view" : "Week view"}</div>
        </div>
        <div className="text-xs text-muted-foreground">{events.length} events</div>
      </div>

      <div className="grid grid-cols-7 gap-2 text-center text-xs text-muted-foreground">
        {WEEKDAYS.map((weekday) => (
          <div key={weekday} className="py-1 font-medium">
            {weekday}
          </div>
        ))}

        {visibleDays.map((date) => {
          const key = dayKey(date);
          const dayEvents = groupedEvents.get(key) ?? [];
          return (
            <DayCell
              key={key}
              date={date}
              inCurrentMonth={view === "week" ? true : isSameMonth(date, month)}
              events={dayEvents}
              onSelectDate={onSelectDate}
            />
          );
        })}
      </div>
    </div>
  );
}
