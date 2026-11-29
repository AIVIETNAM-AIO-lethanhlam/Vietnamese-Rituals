-- 008: sự kiện lặp theo tuần / tháng; nhắc "đúng ngày" (0)
alter table public.events drop constraint if exists events_recurrence_check;
alter table public.events add constraint events_recurrence_check check (recurrence in ('yearly', 'monthly', 'weekly', 'once'));
alter table public.events alter column remind_days set default '{3,1}';
alter table public.events add constraint events_remind_days_check check (remind_days <@ array[0, 1, 3, 5, 7, 14, 30]);
