# Training Style (deployed copy)

Built from the standalone `sfm-training-style` codebase. Edit there, then copy these files here.

- Quiz: `training-style/?k=<member link token>&s=<studio>`
- Daily check-in: `training-style/checkin.html?k=<token>` (the quiz result links to it with the member's profile)
- Data: Supabase project SFM, schema `training_style` (results, checkins, shared_answers, member_links),
  through the edge function `training-style`. One link token per member in `training_style.member_links`.
- Shared answers: the quiz hub's own keys. On this site, answers in the hub fill in here and the reverse.
