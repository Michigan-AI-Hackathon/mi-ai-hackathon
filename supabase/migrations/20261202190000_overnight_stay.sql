-- Where students plan to sleep during the event, so organizers can size the hotel room block.
-- stay_plan: hotel, hack overnight at the venue, go home each night, or not sure yet.
-- hotel_interest: would they take a spot in the Courtyard Marriott block (4 people per queen room with 2 beds).
alter table public.profiles
  add column stay_plan text check (stay_plan in ('hotel', 'overnight', 'home', 'unsure')),
  add column hotel_interest text check (hotel_interest in ('yes', 'maybe', 'no'));
